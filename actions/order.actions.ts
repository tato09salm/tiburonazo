"use server";

import { prisma } from "@/lib/prisma";
import { generateOrderCode, getEffectiveVariantPrice } from "@/lib/utils";
import { auth } from "@/lib/auth";
import { DeliveryMethod, OrderStatus, PaymentMethod, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { ORDER_RESERVATION_HOURS, SITE_URL } from "@/lib/constants";
import {
  buildWhatsAppOrderUrl,
  CANCELLABLE_BY_CLIENT_STATUSES,
  signProformaToken,
} from "@/lib/order-helpers";
import { ROLE_LABELS } from "@/lib/role-labels";

async function requireStaff() {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user?.id || (role !== "ADMIN" && role !== "VENDEDOR")) {
    throw new Error("Acceso denegado: se requiere cuenta de Administrador o Vendedor");
  }
  return session;
}

/**
 * Obtiene las sedes de recojo disponibles desde la base de datos (tabla Store).
 */
export async function getPickupStores() {
  return prisma.store.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, address: true },
  });
}

/**
 * Libera stock automáticamente de pedidos WhatsApp vencidos que no subieron comprobante.
 * Es seguro frente a concurrencia: solo devuelve stock si el cambio de estado se aplica exactamente una vez.
 */
export async function releaseExpiredWhatsAppOrders() {
  const now = new Date();
  const expiredOrders = await prisma.order.findMany({
    where: {
      status: OrderStatus.PENDIENTE_PAGO,
      receiptUrl: null,
      expiresAt: { lt: now },
    },
    include: { items: true },
  });

  if (expiredOrders.length === 0) return 0;

  let releasedCount = 0;
  for (const order of expiredOrders) {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: {
          id: order.id,
          status: OrderStatus.PENDIENTE_PAGO,
          receiptUrl: null,
        },
        data: {
          status: OrderStatus.CANCELADO,
          cancelledAt: now,
          cancelReason: "Reserva expirada sin comprobante de pago",
        },
      });

      if (updated.count === 1) {
        releasedCount += 1;
        for (const item of order.items) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }
    });
  }

  return releasedCount;
}

interface CreateOrderInput {
  deliveryMethod?: DeliveryMethod;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  reference?: string;
  ubigeo: string; // 6 dígitos (INEI)
  document: string; // DNI o RUC
  pickupStoreId?: string;
  pickupStoreName?: string;
  paymentMethod: PaymentMethod;
  culqiChargeId?: string;
  mercadopagoPaymentId?: string;
  shippingCost: number; // 0 si es recojo en tienda
  total: number; // Suma total de productos + envío
  items: Array<{
    variantId: string;
    quantity: number;
    price: number;
  }>;
}

/**
 * Crea una orden vía pasarela online (Mercado Pago / Culqi — conservada intacta para activación futura).
 */
export async function createOrder(data: CreateOrderInput) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Sesión no válida o expirada");

  const orderCode = generateOrderCode();

  return await prisma.$transaction(async (tx) => {
    if (data.shippingCost > 0) {
      const existingAddress = await tx.address.findFirst({
        where: {
          userId: session.user.id,
          address: data.address,
          ubigeo: data.ubigeo,
        },
      });

      if (!existingAddress) {
        await tx.address.create({
          data: {
            userId: session.user.id!,
            firstName: data.firstName,
            lastName: data.lastName,
            phone: data.phone,
            address: data.address,
            reference: data.reference,
            ubigeo: data.ubigeo,
            isDefault: true,
          },
        });
      }
    }

    const userRole = (session.user as { role?: string }).role;
    const variantIds = data.items.map((item) => item.variantId);
    const dbVariants = await tx.productVariant.findMany({
      where: { id: { in: variantIds } },
      select: { id: true, price: true, oldPrice: true, distributorPrice: true },
    });
    const variantMap = new Map(dbVariants.map((v) => [v.id, v]));

    const resolvedItems = data.items.map((item) => {
      const dbVariant = variantMap.get(item.variantId);
      const unitPrice = dbVariant
        ? getEffectiveVariantPrice(dbVariant, userRole).price
        : item.price;
      return {
        variantId: item.variantId,
        quantity: item.quantity,
        price: unitPrice,
      };
    });

    const itemsSubtotal = resolvedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    const computedTotal = itemsSubtotal + data.shippingCost;

    const order = await tx.order.create({
      data: {
        code: orderCode,
        channel: "GATEWAY",
        deliveryMethod: data.deliveryMethod ?? DeliveryMethod.SHIPPING,
        userId: session.user.id!,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        address: data.address,
        reference: data.reference,
        ubigeo: data.ubigeo,
        document: data.document,
        pickupStoreId: data.pickupStoreId || null,
        pickupStoreName: data.pickupStoreName || null,
        paymentMethod: data.paymentMethod,
        shippingCost: data.shippingCost,
        total: computedTotal,
        culqiChargeId: data.culqiChargeId,
        mercadopagoPaymentId: data.mercadopagoPaymentId,
        status:
          data.culqiChargeId || data.mercadopagoPaymentId
            ? OrderStatus.PAGADO
            : OrderStatus.PENDIENTE,
        items: {
          create: resolvedItems,
        },
      },
    });

    for (const item of data.items) {
      const variant = await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stock: { decrement: item.quantity } },
      });

      if (variant.stock < 0) {
        throw new Error(
          `Lo sentimos, el producto con SKU ${variant.sku} se quedó sin stock suficiente.`
        );
      }
    }

    revalidatePath("/cuenta");
    revalidatePath("/admin/orders");

    return order;
  });
}

export interface CreateWhatsAppOrderInput {
  deliveryMethod: "SHIPPING" | "PICKUP";
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  reference?: string;
  ubigeo: string;
  document: string;
  pickupStoreId?: string;
  shippingCost: number;
  origin?: string;
  items: Array<{
    variantId: string;
    quantity: number;
  }>;
}

/**
 * Crea un pedido de cierre por WhatsApp:
 * - Recalcula precios autoritativos según rol (Minorista / Mayorista)
 * - Valida y reserva stock temporalmente (2 horas si no sube comprobante)
 * - Genera URL firmada de Proforma PDF y enlace prellenado de WhatsApp
 */
export async function createWhatsAppOrder(data: CreateWhatsAppOrderInput) {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Debes iniciar sesión para realizar un pedido.");
  }
  if (!data.items || data.items.length === 0) {
    throw new Error("Tu carrito está vacío.");
  }

  // Liberamos primero pedidos expirados para no bloquear stock innecesariamente
  await releaseExpiredWhatsAppOrders().catch(() => {});

  let pickupStoreName: string | null = null;
  let resolvedAddress = data.address;
  let resolvedReference = data.reference || null;

  if (data.deliveryMethod === "PICKUP") {
    if (data.pickupStoreId) {
      const store = await prisma.store.findUnique({
        where: { id: data.pickupStoreId },
      });
      if (!store) {
        throw new Error("La sede de recojo seleccionada no existe.");
      }
      pickupStoreName = store.name;
      resolvedAddress = store.address || `Sede ${store.name}`;
      resolvedReference = `Recojo en tienda: ${store.name}`;
    } else {
      pickupStoreName = "Tienda Principal";
      resolvedAddress = resolvedAddress || "Recojo en tienda";
    }
  }

  const orderCode = generateOrderCode();
  const expiresAt = new Date(Date.now() + ORDER_RESERVATION_HOURS * 60 * 60 * 1000);
  const userRole = session.user.role;
  const effectiveShipping = data.deliveryMethod === "PICKUP" ? 0 : Math.max(0, data.shippingCost || 0);

  const created = await prisma.$transaction(async (tx) => {
    if (data.deliveryMethod === "SHIPPING" && resolvedAddress && data.ubigeo) {
      const existingAddress = await tx.address.findFirst({
        where: {
          userId: session.user.id,
          address: resolvedAddress,
          ubigeo: data.ubigeo,
        },
      });
      if (!existingAddress) {
        await tx.address.create({
          data: {
            userId: session.user.id,
            firstName: data.firstName,
            lastName: data.lastName,
            phone: data.phone,
            address: resolvedAddress,
            reference: resolvedReference,
            ubigeo: data.ubigeo,
            isDefault: true,
          },
        });
      }
    }

    const variantIds = data.items.map((i) => i.variantId);
    const dbVariants = await tx.productVariant.findMany({
      where: { id: { in: variantIds } },
      include: {
        product: { select: { title: true, code: true, isActive: true } },
        color: { select: { name: true } },
        size: { select: { label: true } },
      },
    });
    const variantMap = new Map(dbVariants.map((v) => [v.id, v]));

    const resolvedItems = data.items.map((item) => {
      if (item.quantity <= 0) {
        throw new Error("Cantidad inválida en el carrito.");
      }
      const v = variantMap.get(item.variantId);
      if (!v || !v.isActive || !v.product.isActive) {
        throw new Error("Uno de los productos de tu carrito ya no está disponible.");
      }
      if (v.stock < item.quantity) {
        throw new Error(
          `Stock insuficiente para "${v.product.title}" (${v.sku}). Disponible: ${v.stock}.`
        );
      }

      const unitPrice = getEffectiveVariantPrice(v, userRole).price;
      return {
        variantId: v.id,
        sku: v.sku || v.product.code,
        title: v.product.title,
        detail: [v.size?.label && `T.${v.size.label}`, v.color?.name]
          .filter(Boolean)
          .join(" / "),
        quantity: item.quantity,
        price: unitPrice,
      };
    });

    const itemsSubtotal = resolvedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    const computedTotal = itemsSubtotal + effectiveShipping;

    const order = await tx.order.create({
      data: {
        code: orderCode,
        channel: "WHATSAPP",
        status: OrderStatus.PENDIENTE_PAGO,
        deliveryMethod:
          data.deliveryMethod === "PICKUP"
            ? DeliveryMethod.PICKUP
            : DeliveryMethod.SHIPPING,
        userId: session.user.id,
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        phone: data.phone.trim(),
        address: resolvedAddress,
        reference: resolvedReference,
        ubigeo: data.ubigeo || "130101",
        document: data.document.trim(),
        pickupStoreId: data.pickupStoreId || null,
        pickupStoreName,
        shippingCost: effectiveShipping,
        total: computedTotal,
        expiresAt,
        items: {
          create: resolvedItems.map((i) => ({
            variantId: i.variantId,
            quantity: i.quantity,
            price: i.price,
          })),
        },
      },
    });

    // Reserva atómica de stock
    for (const item of resolvedItems) {
      const updatedVariant = await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stock: { decrement: item.quantity } },
      });
      if (updatedVariant.stock < 0) {
        throw new Error(
          `Lo sentimos, "${item.title}" (${item.sku}) se quedó sin stock suficiente.`
        );
      }
    }

    return { order, resolvedItems, itemsSubtotal, computedTotal };
  });

  const baseUrl = (data.origin || SITE_URL).replace(/\/+$/, "");
  const proformaToken = await signProformaToken(created.order.code);
  const proformaUrl = `${baseUrl}/api/orders/${created.order.code}/proforma?t=${encodeURIComponent(proformaToken)}`;

  const customerName = `${data.firstName.trim()} ${data.lastName.trim()}`.trim();
  const addressLabel =
    data.deliveryMethod === "PICKUP"
      ? [pickupStoreName, resolvedAddress].filter(Boolean).join(" - ")
      : [resolvedAddress, resolvedReference].filter(Boolean).join(" | Ref: ");

  const whatsappUrl = buildWhatsAppOrderUrl({
    code: created.order.code,
    customerName,
    document: data.document.trim(),
    phone: data.phone.trim(),
    clientRoleLabel: ROLE_LABELS[userRole] || "Cliente",
    deliveryMethod: data.deliveryMethod,
    addressLabel,
    items: created.resolvedItems.map((i) => ({
      sku: i.sku,
      title: i.title,
      detail: i.detail,
      quantity: i.quantity,
      unitPrice: i.price,
    })),
    subtotal: created.itemsSubtotal,
    shippingCost: effectiveShipping,
    total: created.computedTotal,
    proformaUrl,
  });

  revalidatePath("/cuenta");
  revalidatePath("/admin/orders");

  return {
    code: created.order.code,
    orderId: created.order.id,
    proformaUrl,
    whatsappUrl,
    expiresAt: expiresAt.toISOString(),
  };
}

/**
 * Obtiene un pedido por código para la vista /pedido/[code] (solo dueño o ADMIN/VENDEDOR).
 */
export async function getOrderByCode(code: string) {
  const session = await auth();
  if (!session?.user?.id) return null;

  await releaseExpiredWhatsAppOrders().catch(() => {});

  const order = await prisma.order.findUnique({
    where: { code },
    include: {
      user: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
      items: {
        include: {
          variant: {
            include: {
              product: {
                select: {
                  id: true,
                  title: true,
                  slug: true,
                  code: true,
                  images: { take: 1, orderBy: { order: "asc" } },
                },
              },
              color: { select: { name: true } },
              size: { select: { label: true } },
              productImage: { select: { url: true } },
            },
          },
        },
      },
    },
  });

  if (!order) return null;

  const isStaff = session.user.role === "ADMIN" || session.user.role === "VENDEDOR";
  if (order.userId !== session.user.id && !isStaff) {
    return null;
  }

  const baseUrl = SITE_URL.replace(/\/+$/, "");
  const proformaToken = await signProformaToken(order.code);
  const proformaUrl = `${baseUrl}/api/orders/${order.code}/proforma?t=${encodeURIComponent(proformaToken)}`;

  const itemsSubtotal = order.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const addressLabel =
    order.deliveryMethod === "PICKUP"
      ? [order.pickupStoreName, order.address].filter(Boolean).join(" - ")
      : [order.address, order.reference].filter(Boolean).join(" | Ref: ");

  const whatsappUrl = buildWhatsAppOrderUrl({
    code: order.code,
    customerName: `${order.firstName} ${order.lastName}`.trim(),
    document: order.document,
    phone: order.phone,
    clientRoleLabel: ROLE_LABELS[order.user.role] || "Cliente",
    deliveryMethod: order.deliveryMethod,
    addressLabel,
    items: order.items.map((item) => ({
      sku: item.variant.sku || item.variant.product.code,
      title: item.variant.product.title,
      detail: [item.variant.size?.label && `T.${item.variant.size.label}`, item.variant.color?.name]
        .filter(Boolean)
        .join(" / "),
      quantity: item.quantity,
      unitPrice: item.price,
    })),
    subtotal: itemsSubtotal,
    shippingCost: order.shippingCost,
    total: order.total,
    proformaUrl,
  });

  return {
    ...order,
    proformaPath: `/api/orders/${order.code}/proforma?t=${encodeURIComponent(proformaToken)}`,
    whatsappUrl,
  };
}

/**
 * Permite al cliente cancelar su pedido antes de que el pago sea confirmado,
 * devolviendo el stock reservado de forma atómica.
 */
export async function cancelMyOrder(orderId: string, reason?: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Debes iniciar sesión");

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });

  if (!order || order.userId !== session.user.id) {
    throw new Error("Pedido no encontrado");
  }

  if (!CANCELLABLE_BY_CLIENT_STATUSES.includes(order.status)) {
    throw new Error("Este pedido ya no puede cancelarse porque el pago fue confirmado o ya está finalizado.");
  }

  await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: {
        id: order.id,
        userId: session.user.id,
        status: { in: CANCELLABLE_BY_CLIENT_STATUSES },
      },
      data: {
        status: OrderStatus.CANCELADO,
        cancelledAt: new Date(),
        cancelReason: reason?.trim() || "Cancelado por el cliente",
        expiresAt: null,
      },
    });

    if (updated.count !== 1) {
      throw new Error("No se pudo cancelar el pedido porque su estado cambió.");
    }

    for (const item of order.items) {
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stock: { increment: item.quantity } },
      });
    }
  });

  revalidatePath(`/pedido/${order.code}`);
  revalidatePath("/cuenta");
  revalidatePath("/admin/orders");

  return { success: true };
}

/**
 * Confirma el comprobante de pago (ADMIN o VENDEDOR):
 * - Marca la orden como PAGADO
 * - Crea automáticamente el registro de Venta (Sale + SaleItem) sin descontar stock dos veces
 */
export async function confirmOrderPayment(
  orderId: string,
  input: {
    paymentMethod: PaymentMethod;
    storeId?: string;
    operationCode?: string;
  }
) {
  const session = await requireStaff();

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });

  if (!order) throw new Error("Pedido no encontrado");
  if (order.status === OrderStatus.CANCELADO) {
    throw new Error("No se puede confirmar un pedido cancelado.");
  }
  if (order.saleId || order.status === OrderStatus.PAGADO) {
    throw new Error("Este pedido ya fue confirmado anteriormente.");
  }

  // Determinar sede para el registro de venta
  let targetStoreId = input.storeId || order.pickupStoreId || null;
  if (!targetStoreId) {
    const firstStore = await prisma.store.findFirst({ orderBy: { name: "asc" } });
    if (!firstStore) {
      throw new Error("No existe ninguna tienda registrada en la base de datos para asociar la venta.");
    }
    targetStoreId = firstStore.id;
  }

  const now = new Date();
  const normalizedDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
  );
  const dateStr = `${normalizedDate.getUTCFullYear()}${String(
    normalizedDate.getUTCMonth() + 1
  ).padStart(2, "0")}${String(normalizedDate.getUTCDate()).padStart(2, "0")}`;

  const destinationLabel =
    order.deliveryMethod === "PICKUP"
      ? `Recojo: ${order.pickupStoreName || order.address}`
      : `Envío: ${order.address}`;
  const notesText = [
    `Pedido Web ${order.code}`,
    `Cliente: ${order.firstName} ${order.lastName} (${order.document})`,
    input.operationCode?.trim() ? `Op: ${input.operationCode.trim()}` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  let retries = 5;
  while (retries > 0) {
    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const fresh = await tx.order.findUnique({ where: { id: order.id } });
          if (!fresh || fresh.saleId || fresh.status === OrderStatus.CANCELADO) {
            throw new Error("El estado del pedido cambió. Recarga la página.");
          }

          const agg = await tx.sale.aggregate({
            where: { date: normalizedDate },
            _max: { nroVenta: true },
          });
          const nextNro = (agg._max.nroVenta || 0) + 1;
          const saleCode = `${dateStr}-${String(nextNro).padStart(2, "0")}`;

          const sale = await tx.sale.create({
            data: {
              code: saleCode,
              nroVenta: nextNro,
              date: normalizedDate,
              storeId: targetStoreId!,
              vendedorId: session.user.id,
              paymentMethod: input.paymentMethod,
              status: "COMPLETADA",
              total: order.total,
              destination: destinationLabel,
              notes: notesText,
              items: {
                create: order.items.map((item) => ({
                  variantId: item.variantId,
                  quantity: item.quantity,
                  price: item.price,
                })),
              },
            },
          });

          await tx.order.update({
            where: { id: order.id },
            data: {
              status: OrderStatus.PAGADO,
              paymentMethod: input.paymentMethod,
              paymentOperationCode: input.operationCode?.trim() || null,
              confirmedAt: new Date(),
              confirmedById: session.user.id,
              saleId: sale.id,
              expiresAt: null,
              receiptRejectionReason: null,
            },
          });

          return { saleCode: sale.code };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );

      revalidatePath("/admin/orders");
      revalidatePath("/admin/sales");
      revalidatePath("/admin/dashboard");
      revalidatePath(`/pedido/${order.code}`);
      revalidatePath("/cuenta");

      return { success: true, saleCode: result.saleCode };
    } catch (error: any) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        retries -= 1;
        await new Promise((r) => setTimeout(r, 80));
        continue;
      }
      throw error;
    }
  }

  throw new Error("No se pudo generar el código de venta. Intenta nuevamente.");
}

/**
 * Rechaza el comprobante subido para que el cliente suba uno nuevo sin cancelar el pedido.
 */
export async function rejectOrderReceipt(orderId: string, reason: string) {
  await requireStaff();
  const cleanReason = reason.trim();
  if (!cleanReason) {
    throw new Error("Indica el motivo por el cual se observa el comprobante.");
  }

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error("Pedido no encontrado");

  await prisma.order.update({
    where: { id: orderId },
    data: {
      status: OrderStatus.COMPROBANTE_RECHAZADO,
      receiptRejectionReason: cleanReason,
    },
  });

  revalidatePath("/admin/orders");
  revalidatePath(`/pedido/${order.code}`);
  revalidatePath("/cuenta");

  return { success: true };
}

/**
 * Cancela un pedido desde el panel Admin/Vendedor y devuelve stock (y anula venta si existía).
 */
export async function cancelAdminOrder(orderId: string, reason?: string) {
  await requireStaff();

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!order) throw new Error("Pedido no encontrado");
  if (order.status === OrderStatus.CANCELADO) {
    return { success: true };
  }

  await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: { not: OrderStatus.CANCELADO } },
      data: {
        status: OrderStatus.CANCELADO,
        cancelledAt: new Date(),
        cancelReason: reason?.trim() || "Cancelado por el vendedor/administrador",
        expiresAt: null,
      },
    });

    if (updated.count === 1) {
      for (const item of order.items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
      }

      if (order.saleId) {
        await tx.sale.update({
          where: { id: order.saleId },
          data: { status: "ANULADA" },
        });
      }
    }
  });

  revalidatePath("/admin/orders");
  revalidatePath("/admin/sales");
  revalidatePath(`/pedido/${order.code}`);
  revalidatePath("/cuenta");

  return { success: true };
}

/**
 * Obtiene las órdenes del usuario autenticado
 */
export async function getMyOrders() {
  const session = await auth();
  if (!session?.user?.id) return [];

  await releaseExpiredWhatsAppOrders().catch(() => {});

  return prisma.order.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        include: {
          variant: {
            include: {
              size: { select: { label: true } },
              color: { select: { name: true } },
              product: {
                select: {
                  title: true,
                  slug: true,
                  images: { take: 1, orderBy: { order: "asc" } },
                },
              },
            },
          },
        },
      },
    },
  });
}

/**
 * Obtiene todas las órdenes para el panel de Vendedor / Admin con filtros y conteos.
 */
export async function getAdminOrders(page = 1, statusFilter = "ALL") {
  await requireStaff();
  await releaseExpiredWhatsAppOrders().catch(() => {});

  const limit = 15;
  const skip = (page - 1) * limit;

  let where: Prisma.OrderWhereInput = {};
  if (statusFilter === "POR_CONFIRMAR") {
    where = { status: OrderStatus.POR_CONFIRMAR };
  } else if (statusFilter === "PENDIENTE_PAGO") {
    where = {
      status: {
        in: [
          OrderStatus.PENDIENTE_PAGO,
          OrderStatus.PENDIENTE,
          OrderStatus.COMPROBANTE_RECHAZADO,
        ],
      },
    };
  } else if (statusFilter === "PAGADO") {
    where = { status: OrderStatus.PAGADO };
  } else if (statusFilter === "DESPACHO") {
    where = { status: { in: [OrderStatus.ENVIADO, OrderStatus.ENTREGADO] } };
  } else if (statusFilter === "CANCELADO") {
    where = { status: OrderStatus.CANCELADO };
  }

  const [orders, total, countsRaw, stores] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { firstName: true, lastName: true, email: true, role: true } },
        items: {
          include: {
            variant: {
              include: {
                product: { select: { title: true, code: true } },
                color: { select: { name: true } },
                size: { select: { label: true } },
              },
            },
          },
        },
      },
    }),
    prisma.order.count({ where }),
    prisma.order.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.store.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const countByStatus = new Map(countsRaw.map((c) => [c.status, c._count._all]));
  const counts = {
    all: countsRaw.reduce((sum, c) => sum + c._count._all, 0),
    porConfirmar: countByStatus.get(OrderStatus.POR_CONFIRMAR) || 0,
    pendientePago:
      (countByStatus.get(OrderStatus.PENDIENTE_PAGO) || 0) +
      (countByStatus.get(OrderStatus.PENDIENTE) || 0) +
      (countByStatus.get(OrderStatus.COMPROBANTE_RECHAZADO) || 0),
    pagado: countByStatus.get(OrderStatus.PAGADO) || 0,
    despacho:
      (countByStatus.get(OrderStatus.ENVIADO) || 0) +
      (countByStatus.get(OrderStatus.ENTREGADO) || 0),
    cancelado: countByStatus.get(OrderStatus.CANCELADO) || 0,
  };

  return {
    orders,
    total,
    pages: Math.ceil(total / limit),
    counts,
    stores,
  };
}

/**
 * Actualiza el estado de despacho de una orden desde el panel (ADMIN o VENDEDOR).
 */
export async function updateOrderStatus(id: string, status: OrderStatus) {
  await requireStaff();

  if (status === OrderStatus.CANCELADO) {
    await cancelAdminOrder(id);
    return;
  }

  const order = await prisma.order.update({
    where: { id },
    data: { status },
  });

  revalidatePath("/admin/orders");
  revalidatePath(`/pedido/${order.code}`);
  revalidatePath("/cuenta");

  return order;
}
