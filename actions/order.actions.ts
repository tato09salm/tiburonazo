"use server";

import { prisma } from "@/lib/prisma";
import { generateOrderCode, getEffectiveVariantPrice } from "@/lib/utils";
import { auth } from "@/lib/auth";
import {
  DeliveryMethod,
  OrderStatus,
  PaymentMethod,
  Prisma,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { ORDER_RESERVATION_HOURS } from "@/lib/constants";
import {
  buildWhatsAppOrderUrl,
  CANCELLABLE_BY_CLIENT_STATUSES,
  signProformaToken,
} from "@/lib/order-helpers";
import { calculateShippingBreakdown } from "@/lib/shipping-service";

async function requireStaff() {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user?.id || (role !== "ADMIN" && role !== "VENDEDOR")) {
    throw new Error(
      "Acceso denegado: se requiere cuenta de Administrador o Vendedor"
    );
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
 * Marca automáticamente como EXPIRADO (sin eliminar) los pedidos WhatsApp que superaron
 * las 24 horas sin que el vendedor registre la venta, devolviendo su stock reservado
 * para Inteligencia de Negocios y recuperación comercial.
 */
export async function releaseExpiredWhatsAppOrders() {
  const now = new Date();
  const expiredOrders = await prisma.order.findMany({
    where: {
      status: OrderStatus.PENDIENTE_PAGO,
      saleId: null,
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
          saleId: null,
        },
        data: {
          status: OrderStatus.EXPIRADO,
          expiredAt: now,
          cancelReason: `Plazo de ${ORDER_RESERVATION_HOURS}h vencido sin confirmación de pago`,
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
  ubigeo: string;
  document: string;
  pickupStoreId?: string;
  pickupStoreName?: string;
  shalomAgency?: string;
  paymentMethod: PaymentMethod;
  culqiChargeId?: string;
  mercadopagoPaymentId?: string;
  shippingCost: number;
  total: number;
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
    if (data.deliveryMethod === "SHIPPING" && data.address && data.ubigeo) {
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
        shalomAgency: data.shalomAgency || null,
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
  deliveryMethod: "SHIPPING" | "SHALOM_AGENCY" | "PICKUP";
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  reference?: string;
  ubigeo: string;
  document: string;
  pickupStoreId?: string;
  shalomAgency?: string;
  items: Array<{
    variantId: string;
    quantity: number;
  }>;
}

/**
 * Crea un pedido de cierre por WhatsApp:
 * - Recalcula precios autoritativos según rol (Normal / Mayorista)
 * - Recalcula envío autoritativamente según la matriz (Vista Sistemas vs. Vista Cliente)
 * - Guarda DNI/RUC y datos de contacto faltantes en el perfil del usuario para autocompletar
 * - Reserva stock por 24 horas (si expira sin pago registrado, cambia a EXPIRADO y devuelve stock)
 * - Genera enlace de WhatsApp simple SIN datos personales ni sensibles
 */
export async function createWhatsAppOrder(data: CreateWhatsAppOrderInput) {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Debes iniciar sesión para realizar un pedido.");
  }
  if (!data.items || data.items.length === 0) {
    throw new Error("Tu carrito está vacío.");
  }

  // Expiramos pedidos vencidos primero para liberar stock antes de validar
  await releaseExpiredWhatsAppOrders().catch(() => {});

  let pickupStoreName: string | null = null;
  let resolvedAddress = data.address?.trim() || "";
  let resolvedReference = data.reference?.trim() || null;
  const resolvedShalomAgency =
    data.deliveryMethod === "SHALOM_AGENCY"
      ? data.shalomAgency?.trim() || null
      : null;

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
  } else if (data.deliveryMethod === "SHALOM_AGENCY") {
    resolvedAddress = resolvedShalomAgency
      ? `Agencia Shalom: ${resolvedShalomAgency}`
      : resolvedAddress || "Recojo en Agencia Shalom";
    resolvedReference = "Envío interprovincial Shalom (flete contraentrega)";
  }

  const orderCode = generateOrderCode();
  const expiresAt = new Date(
    Date.now() + ORDER_RESERVATION_HOURS * 60 * 60 * 1000
  );
  const userRole = session.user.role;
  const totalWeight = data.items.reduce(
    (acc, item) => acc + 0.2 * item.quantity,
    0
  );

  // Cálculo autoritativo del envío en servidor según la matriz
  const shippingBreakdown = calculateShippingBreakdown({
    deliveryMethod: data.deliveryMethod,
    userRole,
    destUbigeo: data.ubigeo,
    totalWeight,
  });

  const effectiveShipping = shippingBreakdown.shippingCost;
  const cleanDocument = data.document.replace(/\D/g, "").trim();
  const cleanFirstName = data.firstName.trim();
  const cleanLastName = data.lastName.trim();
  const cleanPhone = data.phone.trim();

  const created = await prisma.$transaction(async (tx) => {
    // Guardar datos faltantes en el perfil del usuario para autocompletar en compras futuras
    const existingUser = await tx.user.findUnique({
      where: { id: session.user.id },
      select: { firstName: true, lastName: true, phone: true, document: true },
    });

    if (existingUser) {
      const userUpdates: Prisma.UserUpdateInput = {};
      if (cleanDocument && existingUser.document !== cleanDocument) {
        userUpdates.document = cleanDocument;
      }
      if (!existingUser.phone && cleanPhone) {
        userUpdates.phone = cleanPhone;
      }
      if (!existingUser.firstName && cleanFirstName) {
        userUpdates.firstName = cleanFirstName;
      }
      if (!existingUser.lastName && cleanLastName) {
        userUpdates.lastName = cleanLastName;
      }
      if (Object.keys(userUpdates).length > 0) {
        await tx.user.update({
          where: { id: session.user.id },
          data: userUpdates,
        });
      }
    }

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
            firstName: cleanFirstName,
            lastName: cleanLastName,
            phone: cleanPhone,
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
        throw new Error(
          "Uno de los productos de tu carrito ya no está disponible."
        );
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

    const deliveryEnum =
      data.deliveryMethod === "PICKUP"
        ? DeliveryMethod.PICKUP
        : data.deliveryMethod === "SHALOM_AGENCY"
        ? DeliveryMethod.SHALOM_AGENCY
        : DeliveryMethod.SHIPPING;

    const order = await tx.order.create({
      data: {
        code: orderCode,
        channel: "WHATSAPP",
        status: OrderStatus.PENDIENTE_PAGO,
        deliveryMethod: deliveryEnum,
        userId: session.user.id,
        firstName: cleanFirstName,
        lastName: cleanLastName,
        phone: cleanPhone,
        address: resolvedAddress,
        reference: resolvedReference,
        ubigeo: data.ubigeo || "130101",
        document: cleanDocument,
        pickupStoreId: data.pickupStoreId || null,
        pickupStoreName,
        shalomAgency: resolvedShalomAgency,
        shippingCost: effectiveShipping,
        localShippingFee: shippingBreakdown.localAgencyFee,
        nationalShippingFee: shippingBreakdown.nationalShippingFee,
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

    // Reserva atómica de stock por 24 horas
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

  // Mensaje de WhatsApp simple y sin datos personales ni sensibles (fiel a Vista Cliente)
  const whatsappUrl = buildWhatsAppOrderUrl({
    code: created.order.code,
    items: created.resolvedItems.map((i) => ({
      title: i.title,
      detail: i.detail,
      quantity: i.quantity,
      unitPrice: i.price,
    })),
    subtotal: created.itemsSubtotal,
    shippingCost: effectiveShipping,
    showShippingLine: shippingBreakdown.showShippingLine,
    shippingLabel: shippingBreakdown.shippingLabel,
    isQuotePending: shippingBreakdown.isQuotePending,
    total: created.computedTotal,
  });

  revalidatePath("/cuenta");
  revalidatePath("/admin/orders");

  return {
    code: created.order.code,
    orderId: created.order.id,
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
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
        },
      },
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

  const isStaff =
    session.user.role === "ADMIN" || session.user.role === "VENDEDOR";
  if (order.userId !== session.user.id && !isStaff) {
    return null;
  }

  const proformaToken = await signProformaToken(order.code);
  const itemsSubtotal = order.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const totalWeight = order.items.reduce(
    (sum, item) => sum + 0.2 * item.quantity,
    0
  );

  const breakdown = calculateShippingBreakdown({
    deliveryMethod: order.deliveryMethod,
    userRole: order.user.role,
    destUbigeo: order.ubigeo,
    totalWeight,
  });

  const isQuotePending =
    order.deliveryMethod === "SHIPPING" &&
    order.shippingCost === 0 &&
    breakdown.isQuotePending;

  const whatsappUrl = buildWhatsAppOrderUrl({
    code: order.code,
    items: order.items.map((item) => ({
      title: item.variant.product.title,
      detail: [
        item.variant.size?.label && `T.${item.variant.size.label}`,
        item.variant.color?.name,
      ]
        .filter(Boolean)
        .join(" / "),
      quantity: item.quantity,
      unitPrice: item.price,
    })),
    subtotal: itemsSubtotal,
    shippingCost: order.shippingCost,
    showShippingLine: breakdown.showShippingLine,
    shippingLabel: breakdown.shippingLabel,
    isQuotePending,
    total: order.total,
  });

  return {
    ...order,
    showShippingLine: breakdown.showShippingLine,
    shippingLabel: breakdown.shippingLabel,
    isQuotePending,
    isAgencyContraentrega: breakdown.isAgencyContraentrega,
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
    throw new Error(
      "Este pedido ya no puede cancelarse porque el pago fue confirmado o ya está finalizado."
    );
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
      throw new Error(
        "No se pudo cancelar el pedido porque su estado cambió."
      );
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
 * Confirma el pago y registra la venta (ADMIN o VENDEDOR):
 * - Funciona para pedidos pendientes (<24h) y también permite reactivar pedidos EXPIRADO (+24h) validando stock
 * - Marca la orden como PAGADO
 * - Crea automáticamente la Venta (Sale + SaleItem) visible en /admin/sales
 * - Registra movimiento SALIDA (VENTAS) en Kardex (InventoryMove) sin descontar stock dos veces
 * - Permite opcionalmente ajustar el costo de envío confirmado por contabilidad cuando estaba "Por confirmar"
 */
export async function confirmOrderPayment(
  orderId: string,
  input: {
    paymentMethod: PaymentMethod;
    storeId?: string;
    operationCode?: string;
    confirmedShippingCost?: number;
  }
) {
  const session = await requireStaff();

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          variant: {
            include: { product: { select: { title: true } } },
          },
        },
      },
    },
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
    const firstStore = await prisma.store.findFirst({
      orderBy: { name: "asc" },
    });
    if (!firstStore) {
      throw new Error(
        "No existe ninguna tienda registrada en la base de datos para asociar la venta."
      );
    }
    targetStoreId = firstStore.id;
  }

  const now = new Date();
  const normalizedDate = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      0,
      0,
      0,
      0
    )
  );
  const dateStr = `${normalizedDate.getUTCFullYear()}${String(
    normalizedDate.getUTCMonth() + 1
  ).padStart(2, "0")}${String(normalizedDate.getUTCDate()).padStart(2, "0")}`;

  const itemsSubtotal = order.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const finalShippingCost =
    typeof input.confirmedShippingCost === "number" &&
    !Number.isNaN(input.confirmedShippingCost) &&
    input.confirmedShippingCost >= 0
      ? input.confirmedShippingCost
      : order.shippingCost;
  const finalTotal = itemsSubtotal + finalShippingCost;

  const destinationLabel =
    order.deliveryMethod === "PICKUP"
      ? `Recojo: ${order.pickupStoreName || order.address}`
      : order.deliveryMethod === "SHALOM_AGENCY"
      ? `Agencia Shalom: ${order.shalomAgency || order.address}`
      : `Envío domicilio: ${order.address}`;

  const notesText = [
    `Pedido Web ${order.code}`,
    `Cliente: ${order.firstName} ${order.lastName} (${order.document})`,
    finalShippingCost > 0 ? `Envío: S/ ${finalShippingCost.toFixed(2)}` : null,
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
          if (
            !fresh ||
            fresh.saleId ||
            fresh.status === OrderStatus.CANCELADO
          ) {
            throw new Error(
              "El estado del pedido cambió. Recarga la página."
            );
          }

          const needsStockRededuct = fresh.status === OrderStatus.EXPIRADO;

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
              total: finalTotal,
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

          // Si el pedido estaba EXPIRADO (stock liberado), validar y volver a descontar stock
          for (let idx = 0; idx < order.items.length; idx++) {
            const item = order.items[idx];
            let stockAfter: number;

            if (needsStockRededuct) {
              const updatedVariant = await tx.productVariant.update({
                where: { id: item.variantId },
                data: { stock: { decrement: item.quantity } },
              });
              if (updatedVariant.stock < 0) {
                throw new Error(
                  `Stock insuficiente para reactivar "${item.variant.product.title}" (${item.variant.sku}).`
                );
              }
              stockAfter = updatedVariant.stock;
            } else {
              const currentVariant = await tx.productVariant.findUnique({
                where: { id: item.variantId },
                select: { stock: true },
              });
              stockAfter = currentVariant?.stock ?? 0;
            }

            // Registrar salida en Kardex para mantener trazabilidad de ventas
            await tx.inventoryMove.create({
              data: {
                variantId: item.variantId,
                type: "SALIDA",
                quantity: item.quantity,
                reason: "VENTAS",
                note: `Venta Web ${saleCode} (${order.code})`,
                date: normalizedDate,
                code: `INV-WEB-${saleCode}-${idx}`,
                stockAfter,
              },
            });
          }

          await tx.order.update({
            where: { id: order.id },
            data: {
              status: OrderStatus.PAGADO,
              paymentMethod: input.paymentMethod,
              paymentOperationCode: input.operationCode?.trim() || null,
              shippingCost: finalShippingCost,
              total: finalTotal,
              confirmedAt: new Date(),
              confirmedById: session.user.id,
              saleId: sale.id,
              expiresAt: null,
              expiredAt: null,
              cancelReason: null,
              receiptRejectionReason: null,
            },
          });

          return { saleCode: sale.code };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );

      revalidatePath("/admin/orders");
      revalidatePath("/admin/sales");
      revalidatePath("/admin/inventory");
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
 * Conservada por compatibilidad con rutas heredadas.
 */
export async function rejectOrderReceipt(orderId: string, reason: string) {
  await requireStaff();
  const cleanReason = reason.trim();
  if (!cleanReason) {
    throw new Error("Indica el motivo de la observación.");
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
 * Cancela un pedido desde el panel Admin/Vendedor y devuelve stock (si aún estaba reservado o pagado).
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

  const stockAlreadyReleased = order.status === OrderStatus.EXPIRADO;

  await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: { not: OrderStatus.CANCELADO } },
      data: {
        status: OrderStatus.CANCELADO,
        cancelledAt: new Date(),
        cancelReason:
          reason?.trim() || "Cancelado por el vendedor/administrador",
        expiresAt: null,
      },
    });

    if (updated.count === 1) {
      if (!stockAlreadyReleased) {
        for (const item of order.items) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        }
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
 * Obtiene las órdenes del usuario autenticado (con enlace WhatsApp simple y metadata de envío).
 */
export async function getMyOrders() {
  const session = await auth();
  if (!session?.user?.id) return [];

  await releaseExpiredWhatsAppOrders().catch(() => {});

  const orders = await prisma.order.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { role: true } },
      items: {
        include: {
          variant: {
            include: {
              size: { select: { label: true } },
              color: { select: { name: true } },
              productImage: { select: { url: true } },
              product: {
                select: {
                  id: true,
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

  return orders.map((order) => {
    const itemsSubtotal = order.items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    const totalWeight = order.items.reduce(
      (sum, item) => sum + 0.2 * item.quantity,
      0
    );
    const breakdown = calculateShippingBreakdown({
      deliveryMethod: order.deliveryMethod,
      userRole: order.user.role,
      destUbigeo: order.ubigeo,
      totalWeight,
    });
    const isQuotePending =
      order.deliveryMethod === "SHIPPING" &&
      order.shippingCost === 0 &&
      breakdown.isQuotePending;

    const whatsappUrl = buildWhatsAppOrderUrl({
      code: order.code,
      items: order.items.map((item) => ({
        title: item.variant.product.title,
        detail: [
          item.variant.size?.label && `T.${item.variant.size.label}`,
          item.variant.color?.name,
        ]
          .filter(Boolean)
          .join(" / "),
        quantity: item.quantity,
        unitPrice: item.price,
      })),
      subtotal: itemsSubtotal,
      shippingCost: order.shippingCost,
      showShippingLine: breakdown.showShippingLine,
      shippingLabel: breakdown.shippingLabel,
      isQuotePending,
      total: order.total,
    });

    return {
      ...order,
      whatsappUrl,
      showShippingLine: breakdown.showShippingLine,
      shippingLabel: breakdown.shippingLabel,
      isQuotePending,
    };
  });
}

/**
 * Obtiene todas las órdenes para el panel de Vendedor / Admin con búsqueda, filtros, conteos y KPIs BI.
 */
export async function getAdminOrders(
  page = 1,
  statusFilter = "PENDIENTE_PAGO",
  search = ""
) {
  await requireStaff();
  await releaseExpiredWhatsAppOrders().catch(() => {});

  const limit = 15;
  const skip = (page - 1) * limit;
  const q = search.trim();

  let statusWhere: Prisma.OrderWhereInput = {};
  if (statusFilter === "PENDIENTE_PAGO") {
    statusWhere = {
      status: {
        in: [
          OrderStatus.PENDIENTE_PAGO,
          OrderStatus.PENDIENTE,
          OrderStatus.POR_CONFIRMAR,
          OrderStatus.COMPROBANTE_RECHAZADO,
        ],
      },
    };
  } else if (statusFilter === "EXPIRADO") {
    statusWhere = { status: OrderStatus.EXPIRADO };
  } else if (statusFilter === "PAGADO") {
    statusWhere = { status: OrderStatus.PAGADO };
  } else if (statusFilter === "DESPACHO") {
    statusWhere = { status: { in: [OrderStatus.ENVIADO, OrderStatus.ENTREGADO] } };
  } else if (statusFilter === "CANCELADO") {
    statusWhere = { status: OrderStatus.CANCELADO };
  }

  const searchWhere: Prisma.OrderWhereInput = q
    ? {
        OR: [
          { code: { contains: q, mode: "insensitive" } },
          { document: { contains: q, mode: "insensitive" } },
          { firstName: { contains: q, mode: "insensitive" } },
          { lastName: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
          { user: { email: { contains: q, mode: "insensitive" } } },
        ],
      }
    : {};

  const where: Prisma.OrderWhereInput = {
    ...statusWhere,
    ...searchWhere,
  };

  const [orders, total, countsRaw, stores, expiredBIOrders] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: { firstName: true, lastName: true, email: true, role: true },
        },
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
    prisma.store.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    // Datos de Inteligencia de Negocios para ventas sin confirmar (+24h)
    prisma.order.findMany({
      where: { status: OrderStatus.EXPIRADO },
      select: {
        id: true,
        total: true,
        userId: true,
        user: { select: { role: true } },
        items: {
          select: {
            quantity: true,
            price: true,
            variant: {
              select: {
                product: { select: { title: true, code: true } },
              },
            },
          },
        },
      },
    }),
  ]);

  const countByStatus = new Map(countsRaw.map((c) => [c.status, c._count._all]));
  const pendientePagoCount =
    (countByStatus.get(OrderStatus.PENDIENTE_PAGO) || 0) +
    (countByStatus.get(OrderStatus.PENDIENTE) || 0) +
    (countByStatus.get(OrderStatus.POR_CONFIRMAR) || 0) +
    (countByStatus.get(OrderStatus.COMPROBANTE_RECHAZADO) || 0);
  const expiradoCount = countByStatus.get(OrderStatus.EXPIRADO) || 0;
  const pagadoCount = countByStatus.get(OrderStatus.PAGADO) || 0;
  const despachoCount =
    (countByStatus.get(OrderStatus.ENVIADO) || 0) +
    (countByStatus.get(OrderStatus.ENTREGADO) || 0);
  const canceladoCount = countByStatus.get(OrderStatus.CANCELADO) || 0;
  const allCount = countsRaw.reduce((sum, c) => sum + c._count._all, 0);

  // Calcular KPIs de BI
  const totalConfirmed = pagadoCount + despachoCount;
  const closedBase = totalConfirmed + expiradoCount;
  const conversionRate =
    closedBase > 0 ? Math.round((totalConfirmed / closedBase) * 100) : 0;

  const potentialRevenue = expiredBIOrders.reduce((s, o) => s + o.total, 0);
  const uniqueLeads = new Set(expiredBIOrders.map((o) => o.userId)).size;
  const wholesaleLeads = expiredBIOrders.filter(
    (o) => o.user.role === "DISTRIBUIDOR"
  ).length;

  const productInterestMap = new Map<
    string,
    { title: string; units: number; revenue: number }
  >();
  for (const o of expiredBIOrders) {
    for (const item of o.items) {
      const key = item.variant.product.code;
      const prev = productInterestMap.get(key) || {
        title: item.variant.product.title,
        units: 0,
        revenue: 0,
      };
      prev.units += item.quantity;
      prev.revenue += item.price * item.quantity;
      productInterestMap.set(key, prev);
    }
  }
  const topUnclosedProducts = Array.from(productInterestMap.values())
    .sort((a, b) => b.units - a.units)
    .slice(0, 4);

  return {
    orders,
    total,
    pages: Math.ceil(total / limit),
    counts: {
      all: allCount,
      pendientePago: pendientePagoCount,
      expirado: expiradoCount,
      pagado: pagadoCount,
      despacho: despachoCount,
      cancelado: canceladoCount,
    },
    biMetrics: {
      unclosedOrders: expiradoCount,
      uniqueLeads,
      wholesaleLeads,
      potentialRevenue,
      conversionRate,
      topUnclosedProducts,
    },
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
