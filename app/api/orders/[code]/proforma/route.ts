import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifyProformaToken } from "@/lib/order-helpers";
import { buildOrderProformaPdf } from "@/lib/pdf/proforma-pdf";
import { ROLE_LABELS } from "@/lib/role-labels";

interface Context {
  params: Promise<{ code: string }>;
}

export async function GET(request: NextRequest, context: Context) {
  const { code } = await context.params;
  const token = request.nextUrl.searchParams.get("t");
  const download = request.nextUrl.searchParams.get("download") === "1";

  const order = await prisma.order.findUnique({
    where: { code },
    include: {
      user: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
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
  });

  if (!order) {
    return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
  }

  // Autorización: token HMAC válido (enviado por WhatsApp) O dueño del pedido / ADMIN / VENDEDOR
  const hasValidToken = await verifyProformaToken(token, code);
  if (!hasValidToken) {
    const session = await auth();
    const isStaff =
      session?.user?.role === "ADMIN" || session?.user?.role === "VENDEDOR";
    const isOwner = session?.user?.id === order.userId;

    if (!isStaff && !isOwner) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
  }

  const customerName =
    [order.firstName, order.lastName].filter(Boolean).join(" ") ||
    [order.user.firstName, order.user.lastName].filter(Boolean).join(" ") ||
    order.user.email;

  const deliveryLocation =
    order.deliveryMethod === "PICKUP"
      ? [order.pickupStoreName, order.address].filter(Boolean).join(" - ")
      : order.deliveryMethod === "SHALOM_AGENCY"
      ? [order.shalomAgency, order.address].filter(Boolean).join(" - ")
      : [order.address, order.reference].filter(Boolean).join(" | Ref: ");

  const pdf = buildOrderProformaPdf({
    code: order.code,
    createdAt: order.createdAt,
    customerName,
    customerEmail: order.user.email,
    clientTypeLabel: ROLE_LABELS[order.user.role] || "Cliente",
    document: order.document,
    phone: order.phone,
    deliveryMethod: order.deliveryMethod,
    deliveryLocation,
    shippingCost: order.shippingCost,
    total: order.total,
    items: order.items.map((item) => ({
      sku: item.variant.sku || item.variant.product.code,
      description: item.variant.product.title,
      variantDetail:
        [
          item.variant.size?.label && `T.${item.variant.size.label}`,
          item.variant.color?.name,
          item.variant.estampado,
        ]
          .filter(Boolean)
          .join(" / ") || "Estándar",
      quantity: item.quantity,
      unitPrice: item.price,
    })),
  });

  const arrayBuffer = pdf.output("arraybuffer");
  const disposition = download ? "attachment" : "inline";

  return new NextResponse(Buffer.from(arrayBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="Proforma-${order.code}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
