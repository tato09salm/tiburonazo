"use server";

import { prisma } from "@/lib/prisma";
import { PaymentMethod, MoveType, Prisma, Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { LOW_STOCK_THRESHOLD } from "@/lib/constants";
import { userSchema } from "@/lib/validations/user";

// ─── Dashboard ────────────────────────────────────────────────────────────────

export async function getDashboardStats() {
  const [totalProducts, totalOrders, revenue, lowStock, recentSales] = await Promise.all([
    prisma.product.count({ where: { isActive: true } }),
    prisma.order.count(),
    prisma.order.aggregate({ _sum: { total: true }, where: { status: { not: "CANCELADO" } } }),
    prisma.productVariant.count({ where: { stock: { lte: LOW_STOCK_THRESHOLD }, isActive: true } }),
    prisma.sale.findMany({
      take: 10,
      orderBy: [
        { date: "desc" },
        { nroVenta: "desc" }
      ],
      include: { store: true, vendedor: { select: { firstName: true, lastName: true } }, items: { include: { variant: { include: { product: { select: { title: true } } } } } } },
    }),
  ]);

  return {
    totalProducts,
    totalOrders,
    totalRevenue: revenue._sum.total ?? 0,
    lowStockCount: lowStock,
    recentSales,
  };
}

// ─── Inventory ────────────────────────────────────────────────────────────────
export async function createInventoryMove(data: {
  type: MoveType;
  reason: string;
  date?: string;
  note?: string;
  items: { variantId: string; quantity: number }[];
}) {
  // Generamos un prefijo basado en el tiempo
  const timestamp = Date.now();
  const moveDate = data.date ? new Date(`${data.date}T12:00:00`) : new Date();

  const results = await prisma.$transaction(async (tx) => {
    const createdMoves = [];

    // Usamos el índice (i) para garantizar que el código sea único por cada ítem
    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];

      const variant = await tx.productVariant.findUnique({
        where: { id: item.variantId }
      });

      if (!variant) throw new Error(`Producto no encontrado`);

      const newStock = data.type === "ENTRADA"
        ? variant.stock + item.quantity
        : variant.stock - item.quantity;

      if (newStock < 0) {
        throw new Error(`Stock insuficiente para: ${variant.sku || variant.estampado || variant.modelo || variant.id}`);
      }

      const uniqueCode = `INV-${timestamp}-${i}`;

      const move = await tx.inventoryMove.create({
        data: {
          variantId: item.variantId,
          type: data.type,
          quantity: item.quantity,
          reason: data.reason.trim().toUpperCase(),
          note: data.note?.trim() || null,
          date: moveDate,
          code: uniqueCode,
          stockAfter: newStock
        },
      });

      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stock: newStock },
      });

      createdMoves.push(move);
    }

    return createdMoves;
  });

  revalidatePath("/admin/inventory");
  revalidatePath("/admin/products");
  return results;
}

export async function getInventoryMoves(variantId?: string) {
  return prisma.inventoryMove.findMany({
    where: { ...(variantId && { variantId }) },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 500,
    include: {
      variant: {
        include: {
          product: { select: { id: true, title: true, code: true } },
          color: { select: { name: true } },
          size: { select: { label: true } },
        }
      },
    },
  });
}

export async function getInventoryVariants() {
  return prisma.productVariant.findMany({
    where: { isActive: true, product: { isActive: true } },
    include: {
      product: { select: { id: true, title: true, code: true } },
      color: { select: { name: true } },
      size: { select: { label: true } },
    },
    orderBy: [
      { product: { title: "asc" } },
      { sku: "asc" },
    ],
  });
}

export async function getLowStockProducts() {
  return prisma.productVariant.findMany({
    where: { stock: { lte: LOW_STOCK_THRESHOLD }, isActive: true },
    include: { product: { select: { title: true, code: true, category: { select: { name: true } } } } },
    orderBy: { stock: "asc" },
  });
}

export async function searchVariants(query: string) {
  return await prisma.productVariant.findMany({
    where: {
      OR: [
        { sku: { contains: query, mode: "insensitive" } },
        { modelo: { contains: query, mode: "insensitive" } },
        { estampado: { contains: query, mode: "insensitive" } },
        { product: { title: { contains: query, mode: "insensitive" } } },
        { product: { code: { contains: query, mode: "insensitive" } } },
        { color: { name: { contains: query, mode: "insensitive" } } },
        { size: { label: { contains: query, mode: "insensitive" } } },
      ],
      isActive: true,
    },
    include: {
      product: { select: { title: true, code: true } },
      color: { select: { name: true } },
      size: { select: { label: true } },
    },
    take: 15,
  });
}

// Action para obtener los detalles de los KPIs
export async function getInventoryStats() {
  const [lowStock, outOfStock, noMovement] = await Promise.all([
    prisma.productVariant.findMany({
      where: { stock: { gt: 0, lte: 5 }, isActive: true },
      include: { product: true }
    }),
    prisma.productVariant.findMany({
      where: { stock: 0, isActive: true },
      include: { product: true }
    }),
    // Productos sin movimientos en los últimos 30 días
    prisma.productVariant.findMany({
      where: {
        inventoryMoves: {
          none: { date: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }
        }
      },
      include: { product: true }
    })
  ]);

  return { lowStock, outOfStock, noMovement };
}

// ─── Sales (POS) ──────────────────────────────────────────────────────────────

export async function createSale(data: {
  storeId: string;
  vendedorId?: string;
  date?: string;
  paymentMethod: string;
  destination?: string;
  notes?: string;
  items: { variantId: string; quantity: number; price: number }[]
}) {
  const subtotal = data.items.reduce((s, i) => s + i.price * i.quantity, 0);

  // Lógica de redondeo para Perú (Efectivo a favor del cliente)
  const total = data.paymentMethod === "EFECTIVO"
    ? Math.floor(subtotal * 10) / 10
    : subtotal;

  // 1. Normalización estricta de la fecha a medianoche UTC
  const inputDate = data.date ? new Date(data.date) : new Date();
  const normalizedDate = new Date(Date.UTC(
    inputDate.getUTCFullYear(),
    inputDate.getUTCMonth(),
    inputDate.getUTCDate(),
    0, 0, 0, 0
  ));

  const dateStr = `${normalizedDate.getUTCFullYear()}${String(normalizedDate.getUTCMonth() + 1).padStart(2, '0')}${String(normalizedDate.getUTCDate()).padStart(2, '0')}`;

  let retries = 5;
  while (retries > 0) {
    try {
      const sale = await prisma.$transaction(async (tx) => {
        // Validación previa: stock suficiente, variantes activas y producto activo
        const variantIds = data.items.map(i => i.variantId);
        const variants = await tx.productVariant.findMany({
          where: { id: { in: variantIds } },
          include: { product: { select: { isActive: true, title: true, code: true } } }
        });
        const byId = new Map(variants.map(v => [v.id, v]));

        for (const item of data.items) {
          const v = byId.get(item.variantId);
          const label = v ? (v.product?.title || v.product?.code || v.sku || v.id) : item.variantId;
          if (!v) {
            throw new Error(`Variante no encontrada: ${label}`);
          }
          if (v.isActive === false) {
            throw new Error(`La variante "${label}" está inactiva.`);
          }
          if (v.product?.isActive === false) {
            throw new Error(`El producto "${label}" está inactivo.`);
          }
          if (typeof v.stock !== "number" || v.stock < item.quantity) {
            const available = typeof v.stock === "number" ? v.stock : 0;
            throw new Error(`Stock insuficiente para "${label}". Solicitado: ${item.quantity}, disponible: ${available}.`);
          }
          if (item.price <= 0) {
            throw new Error(`Precio inválido (S/ 0.00) en "${label}".`);
          }
          if (item.quantity <= 0) {
            throw new Error(`Cantidad inválida en "${label}".`);
          }
        }

        // 2. Buscar el máximo nroVenta para esa fecha exacta
        // Usamos aggregate para mayor precisión sobre el campo nroVenta
        const result = await tx.sale.aggregate({
          where: { date: normalizedDate },
          _max: { nroVenta: true }
        });

        const nextNro = (result._max.nroVenta || 0) + 1;
        const code = `${dateStr}-${String(nextNro).padStart(2, '0')}`;

        console.log(`[Ventas] Intentando registrar: ${code} (Nro: ${nextNro})`);

        // 3. Crear la venta
        const s = await tx.sale.create({
          data: {
            code,
            nroVenta: nextNro,
            date: normalizedDate,
            storeId: data.storeId,
            vendedorId: data.vendedorId,
            paymentMethod: data.paymentMethod as PaymentMethod,
            destination: data.destination,
            notes: data.notes,
            total,
            items: {
              create: data.items.map(item => ({
                variantId: item.variantId,
                quantity: item.quantity,
                price: item.price,
              }))
            },
          },
          include: { items: true },
        });

        // 4. Actualizar stock y registrar salida en Kardex (VENTAS)
        for (let idx = 0; idx < data.items.length; idx++) {
          const item = data.items[idx];
          const updatedVariant = await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { decrement: item.quantity } },
          });

          await tx.inventoryMove.create({
            data: {
              variantId: item.variantId,
              type: "SALIDA",
              quantity: item.quantity,
              reason: "VENTAS",
              note: `Venta ${code}`,
              date: normalizedDate,
              code: `INV-VTA-${code}-${idx}`,
              stockAfter: updatedVariant.stock,
            },
          });
        }

        return s;
      }, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });

      revalidatePath("/admin/sales");
      revalidatePath("/admin/inventory");
      return sale;
    } catch (error: any) {
      // Si el error es de duplicidad (P2002), reintentamos con el siguiente número
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        retries--;
        const delay = Math.floor(Math.random() * 100) + 50;
        console.warn(`[Ventas] Colisión detectada para ${dateStr}. Reintentando en ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      console.error("[Ventas] Error al registrar venta:", error);
      throw error;
    }
  }
  throw new Error("No se pudo generar un código de venta único tras varios reintentos. Por favor, intente de nuevo.");
}

export async function getSales(params?: {
  storeId?: string;
  from?: Date;
  to?: Date;
  vendedorId?: string;
  paymentMethod?: string;
  status?: string;
  client?: string;
  minTotal?: number;
  maxTotal?: number;
  page?: number;
  take?: number;
}) {
  const { storeId, from, to, vendedorId, paymentMethod, status, client, minTotal, maxTotal, page = 1, take = 10 } = params || {};
  const skip = (page - 1) * take;

  console.log("[getSales] Filtering with:", { vendedorId, paymentMethod, status, client, minTotal, maxTotal, page, take });

  const where = {
    ...(storeId && { storeId }),
    ...(vendedorId && { vendedorId }),
    ...(paymentMethod && { paymentMethod: paymentMethod as any }),
    ...(status && { status: status as any }),
    ...((from || to) && {
      date: {
        ...(from && { gte: from }),
        ...(to && { lte: to }),
      }
    }),
    ...(client && {
      OR: [
        { notes: { contains: client, mode: 'insensitive' as const } },
        { destination: { contains: client, mode: 'insensitive' as const } },
        {
          items: {
            some: {
              variant: {
                OR: [
                  { sku: { contains: client, mode: 'insensitive' as const } },
                  { product: { title: { contains: client, mode: 'insensitive' as const } } }
                ]
              }
            }
          }
        }
      ]
    }),
    ...((minTotal !== undefined || maxTotal !== undefined) && {
      total: {
        ...(minTotal !== undefined && { gte: minTotal }),
        ...(maxTotal !== undefined && { lte: maxTotal }),
      }
    }),
  };

  const [sales, count] = await Promise.all([
    prisma.sale.findMany({
      where,
      orderBy: [
        { date: "desc" },
        { nroVenta: "desc" }
      ],
      skip,
      take,
      include: {
        store: { select: { name: true } },
        vendedor: { select: { firstName: true, lastName: true } },
        items: {
          include: {
            variant: {
              include: {
                product: {
                  select: {
                    title: true,
                    code: true,
                    images: { take: 1 }
                  }
                },
                color: { select: { name: true } },
                size: { select: { label: true } }
              },
            },
          },
        },
      },
    }),
    prisma.sale.count({ where })
  ]);

  const pages = Math.ceil(count / take);

  return { sales, count, pages };
}

export async function getTodaySalesTotal() {
  try {
    const now = new Date();
    // Normalizar a medianoche UTC para coincidir con cómo se guardan las ventas
    const normalizedDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0));

    const aggregate = await prisma.sale.aggregate({
      where: {
        status: "COMPLETADA",
        date: normalizedDate,
      },
      _sum: {
        total: true,
      },
    });

    return aggregate._sum.total || 0;
  } catch (error) {
    console.error("Error al calcular el total de hoy:", error);
    return 0;
  }
}

export async function cancelSale(saleId: string) {
  try {
    const sale = await prisma.sale.findUnique({
      where: { id: saleId },
      include: { items: true },
    });

    if (!sale) throw new Error("Venta no encontrada");
    if (sale.status === "ANULADA") throw new Error("La venta ya está anulada");

    await prisma.$transaction(async (tx) => {
      // 1. Update sale status
      await tx.sale.update({
        where: { id: saleId },
        data: { status: "ANULADA" },
      });

      // 2. Return stock to variants
      for (const item of sale.items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
      }
    });

    revalidatePath("/admin/sales");
    return { success: true };
  } catch (error: any) {
    console.error("Error al anular venta:", error);
    return { error: error.message || "No se pudo anular la venta" };
  }
}

// ─── Users ────────────────────────────────────────────────────────────────────

export async function createUser(rawContent: unknown) {
  // Validamos los datos recibidos con el nuevo esquema
  const result = userSchema.safeParse(rawContent);

  if (!result.success) {
    throw new Error("Datos de usuario inválidos");
  }

  const { firstName, lastName, email, password, role } = result.data;
  const normalizedEmail = email.toLowerCase().trim();

  const hashed = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      firstName: firstName || null, // Guardará null si viene vacío desde el registro
      lastName: lastName || null,   // Guardará null si viene vacío desde el registro
      email: normalizedEmail,
      password: hashed,
      role
    }
  });

  revalidatePath("/admin/users");
  return user;
}

export async function toggleUserStatus(id: string, currentStatus: boolean) {
  try {
    await prisma.user.update({
      where: { id },
      data: { isActive: !currentStatus },
    });
    revalidatePath("/admin/users");
  } catch (error) {
    throw new Error("No se pudo actualizar el estado del usuario");
  }
}

/**
 * Cambia el rol de un usuario (solo ADMIN).
 */
export async function updateUserRole(id: string, role: Role) {
  const session = await auth();
  if ((session?.user as { role?: string })?.role !== "ADMIN") {
    throw new Error("No autorizado para cambiar roles");
  }

  try {
    await prisma.user.update({
      where: { id },
      data: { role },
    });
    revalidatePath("/admin/users");
  } catch {
    throw new Error("No se pudo actualizar el rol del usuario");
  }
}

export async function getUsers(
  page: number = 1,
  pageSize: number = 5,
  search?: string,
  role?: string,
  status?: string
) {
  const skip = (page - 1) * pageSize;
  const where: any = {};

  // Modificado para que busque tanto en firstName como en lastName en lugar de name
  if (search) {
    where.OR = [
      { firstName: { contains: search, mode: 'insensitive' } },
      { lastName: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (role && role !== "ALL") where.role = role;
  if (status && status !== "ALL") where.isActive = status === "ACTIVE";

  const [users, filteredTotal, globalCount] = await Promise.all([
    prisma.user.findMany({
      where,
      take: pageSize,
      skip: skip,
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.count({ where }),
    prisma.user.count(),
  ]);

  return {
    users,
    totalPages: Math.ceil(filteredTotal / pageSize),
    totalFiltered: filteredTotal,
    globalCount: globalCount
  };
}

// ─── Stores ───────────────────────────────────────────────────────────────────

export async function getStores() {
  return prisma.store.findMany({ orderBy: { name: "asc" } });
}

export async function getVendedores() {
  return prisma.user.findMany({
    where: {
      role: { in: ["ADMIN", "VENDEDOR"] },
      isActive: true,
    },
    select: { id: true, firstName: true, lastName: true },
    orderBy: { firstName: "asc" },
  });
}

export async function searchProductVariants(query: string) {
  if (!query || query.length < 2) return [];

  return prisma.productVariant.findMany({
    where: {
      isActive: true,
      product: { isActive: true },
      OR: [
        { sku: { contains: query, mode: "insensitive" } },
        { estampado: { contains: query, mode: "insensitive" } },
        {
          product: {
            OR: [
              { title: { contains: query, mode: "insensitive" } },
              { code: { contains: query, mode: "insensitive" } },
            ],
          },
        },
      ],
    },
    include: {
      product: {
        select: {
          title: true,
          code: true,
          images: {
            select: {
              url: true,
              colorId: true,
              order: true
            },
            orderBy: { order: "asc" }
          }
        }
      },
      color: { select: { name: true } },
      size: { select: { label: true } },
    },
    take: 10,
  });
}

export async function createStore(data: { name: string; address?: string }) {
  return prisma.store.create({ data });
}
