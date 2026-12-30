import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getOrderByCode } from "@/actions/order.actions";
import { OrderTrackingClient } from "@/components/store/OrderTrackingClient";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Seguimiento de Pedido - TIBURONAZO",
};

interface Props {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ created?: string }>;
}

export default async function OrderTrackingPage({
  params,
  searchParams,
}: Props) {
  const session = await auth();
  const { code } = await params;

  if (!session) {
    redirect(`/login?redirect=/pedido/${code}`);
  }

  const sp = await searchParams;
  const order = await getOrderByCode(code);

  if (!order) {
    notFound();
  }

  const serializedOrder = {
    id: order.id,
    code: order.code,
    status: order.status,
    deliveryMethod: order.deliveryMethod,
    total: order.total,
    shippingCost: order.shippingCost,
    showShippingLine: order.showShippingLine,
    shippingLabel: order.shippingLabel,
    isQuotePending: order.isQuotePending,
    isAgencyContraentrega: order.isAgencyContraentrega,
    firstName: order.firstName,
    lastName: order.lastName,
    phone: order.phone,
    address: order.address,
    reference: order.reference,
    document: order.document,
    pickupStoreName: order.pickupStoreName,
    shalomAgency: order.shalomAgency,
    expiresAt: order.expiresAt ? order.expiresAt.toISOString() : null,
    expiredAt: order.expiredAt ? order.expiredAt.toISOString() : null,
    cancelReason: order.cancelReason,
    createdAt: order.createdAt.toISOString(),
    whatsappUrl: order.whatsappUrl,
    items: order.items.map((item) => ({
      id: item.id,
      variantId: item.variantId,
      productId: item.variant.product.id,
      title: item.variant.product.title,
      slug: item.variant.product.slug,
      sku: item.variant.sku || item.variant.product.code,
      color: item.variant.color?.name || null,
      size: item.variant.size?.label || null,
      image:
        item.variant.productImage?.url ||
        item.variant.product.images[0]?.url ||
        "/placeholder4.png",
      price: item.price,
      quantity: item.quantity,
      stock: item.variant.stock,
    })),
  };

  return (
    <OrderTrackingClient
      order={serializedOrder}
      justCreated={sp.created === "1"}
    />
  );
}
