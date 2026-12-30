import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMyOrders } from "@/actions/order.actions";
import { getMyAddresses } from "@/actions/address.actions";
import { redirect } from "next/navigation";
import { AccountTabs } from "@/components/store/cuenta/AccountTabs";
import { WelcomeHeader } from "@/components/store/cuenta/WelcomeHeader";

interface Props {
  searchParams: Promise<{ success?: string; tab?: string; subtab?: string }>;
}

export default async function AccountPage({ searchParams }: Props) {
  const session = await auth();
  if (!session) redirect("/login");

  const sp = await searchParams;
  const [orders, initialAddresses, dbUser] = await Promise.all([
    getMyOrders(),
    getMyAddresses(),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { firstName: true, lastName: true, phone: true, document: true },
    }),
  ]);

  const activeTab = sp.tab || "cuenta";
  const activeSubtab = sp.subtab || "datos";

  const initialUserData = {
    firstName: dbUser?.firstName || session.user?.firstName || "",
    lastName: dbUser?.lastName || session.user?.lastName || "",
    email: session.user?.email || "",
    phone: dbUser?.phone || "",
    document: dbUser?.document || "",
  };

  // Serializamos fechas para pasarlas con seguridad a Client Components
  const serializedOrders = orders.map((o) => ({
    id: o.id,
    code: o.code,
    status: o.status,
    deliveryMethod: o.deliveryMethod,
    total: o.total,
    shippingCost: o.shippingCost,
    pickupStoreName: o.pickupStoreName,
    shalomAgency: o.shalomAgency,
    saleId: o.saleId,
    expiresAt: o.expiresAt ? o.expiresAt.toISOString() : null,
    expiredAt: o.expiredAt ? o.expiredAt.toISOString() : null,
    createdAt: o.createdAt.toISOString(),
    whatsappUrl: o.whatsappUrl,
    showShippingLine: o.showShippingLine,
    shippingLabel: o.shippingLabel,
    isQuotePending: o.isQuotePending,
    items: o.items.map((item) => ({
      id: item.id,
      variantId: item.variantId,
      productId: item.variant.product.id,
      title: item.variant.product.title,
      slug: item.variant.product.slug,
      image:
        item.variant.productImage?.url ||
        item.variant.product.images[0]?.url ||
        "/placeholder4.png",
      size: item.variant.size?.label || null,
      color: item.variant.color?.name || null,
      price: item.price,
      quantity: item.quantity,
      stock: item.variant.stock,
    })),
  }));

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 min-h-[70vh]">
      <WelcomeHeader initialUserData={initialUserData} />

      <AccountTabs
        activeTab={activeTab}
        activeSubtab={activeSubtab}
        userData={initialUserData}
        orders={serializedOrders}
        initialAddresses={initialAddresses}
      />
    </div>
  );
}
