import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getAdminOrders } from "@/actions/order.actions";
import { formatPrice } from "@/lib/utils";
import { ORDER_STATUS_META } from "@/lib/order-helpers";
import { OrderReviewModal } from "@/components/admin/orders/OrderReviewModal";
import { ShoppingBag, Store, Truck, Paperclip } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Pedidos Online - Admin" };

interface Props {
  searchParams: Promise<{ page?: string; status?: string }>;
}

export default async function AdminOrdersPage({ searchParams }: Props) {
  const session = await auth();
  const role = session?.user?.role;
  if (!session || (role !== "ADMIN" && role !== "VENDEDOR")) {
    redirect("/login");
  }

  const sp = await searchParams;
  const currentPage = Number(sp.page ?? 1);
  const currentStatus = (sp.status || "ALL").toUpperCase();

  const { orders, total, pages, counts, stores } = await getAdminOrders(
    currentPage,
    currentStatus
  );

  const tabs = [
    {
      key: "POR_CONFIRMAR",
      label: "Por confirmar",
      count: counts.porConfirmar,
      highlight: counts.porConfirmar > 0,
    },
    { key: "PENDIENTE_PAGO", label: "Pendientes de pago", count: counts.pendientePago },
    { key: "PAGADO", label: "Pagados", count: counts.pagado },
    { key: "DESPACHO", label: "Enviados / Entregados", count: counts.despacho },
    { key: "CANCELADO", label: "Cancelados", count: counts.cancelado },
    { key: "ALL", label: "Todos", count: counts.all },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-bold text-gray-900 flex items-center gap-2">
          <ShoppingBag size={28} className="text-primary" /> Pedidos Online (WhatsApp)
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          Revisa la proforma PDF, valida los comprobantes subidos por clientes y confirma las ventas.
        </p>
      </div>

      {/* Pestañas de estado */}
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const active = currentStatus === tab.key;
          return (
            <Link
              key={tab.key}
              href={`/admin/orders?status=${tab.key}`}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                active
                  ? "bg-primary text-white shadow-sm"
                  : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                  active
                    ? "bg-white/20 text-white"
                    : tab.highlight
                    ? "bg-red-600 text-white"
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Tabla de pedidos */}
      <div className="card overflow-hidden bg-white rounded-xl border border-gray-100 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500 uppercase font-bold tracking-wider">
              <tr>
                <th className="px-4 py-3.5 text-left">Código</th>
                <th className="px-4 py-3.5 text-left">Cliente</th>
                <th className="px-4 py-3.5 text-left">Entrega</th>
                <th className="px-4 py-3.5 text-center">Recibo</th>
                <th className="px-4 py-3.5 text-right">Total</th>
                <th className="px-4 py-3.5 text-center">Estado</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orders.length > 0 ? (
                orders.map((o) => {
                  const meta =
                    ORDER_STATUS_META[o.status] ?? ORDER_STATUS_META.PENDIENTE;
                  const serialized = {
                    id: o.id,
                    code: o.code,
                    status: o.status,
                    deliveryMethod: o.deliveryMethod,
                    paymentMethod: o.paymentMethod,
                    total: o.total,
                    shippingCost: o.shippingCost,
                    firstName: o.firstName,
                    lastName: o.lastName,
                    phone: o.phone,
                    address: o.address,
                    reference: o.reference,
                    document: o.document,
                    pickupStoreId: o.pickupStoreId,
                    pickupStoreName: o.pickupStoreName,
                    receiptUrl: o.receiptUrl,
                    receiptUploadedAt: o.receiptUploadedAt
                      ? o.receiptUploadedAt.toISOString()
                      : null,
                    receiptRejectionReason: o.receiptRejectionReason,
                    paymentOperationCode: o.paymentOperationCode,
                    saleId: o.saleId,
                    createdAt: o.createdAt.toISOString(),
                    userEmail: o.user.email,
                    items: o.items.map((item) => ({
                      id: item.id,
                      sku: item.variant.sku || item.variant.product.code,
                      title: item.variant.product.title,
                      detail: [
                        item.variant.size?.label && `T.${item.variant.size.label}`,
                        item.variant.color?.name,
                      ]
                        .filter(Boolean)
                        .join(" / "),
                      quantity: item.quantity,
                      price: item.price,
                    })),
                  };

                  return (
                    <tr
                      key={o.id}
                      className="hover:bg-gray-50/70 transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs font-bold text-gray-800">
                          {o.code}
                        </p>
                        <p className="text-[11px] text-gray-400">
                          {new Date(o.createdAt).toLocaleString("es-PE", {
                            day: "2-digit",
                            month: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-gray-800 text-xs">
                          {o.firstName} {o.lastName}
                        </p>
                        <p className="text-[11px] text-gray-400">
                          {o.phone} · Doc: {o.document}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-gray-600">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          {o.deliveryMethod === "PICKUP" ? (
                            <>
                              <Store size={13} className="text-emerald-600" />
                              {o.pickupStoreName || "Recojo"}
                            </>
                          ) : (
                            <>
                              <Truck size={13} className="text-primary" />
                              Domicilio
                            </>
                          )}
                        </span>
                        <p className="text-[11px] text-gray-400 truncate max-w-[160px]">
                          {o.items.length} ítem(s)
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {o.receiptUrl ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 text-[11px] font-bold">
                            <Paperclip size={11} /> Adjunto
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-extrabold text-primary">
                        {formatPrice(o.total)}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <OrderReviewModal order={serialized} stores={stores} />
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center text-gray-400">
                    No hay pedidos en esta categoría.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {pages > 1 && (
          <div className="px-4 py-3 border-t border-gray-100 flex justify-between items-center">
            <span className="text-sm text-gray-500">
              Página {currentPage} de {pages} ({total} pedidos)
            </span>
            <div className="flex gap-2">
              {currentPage > 1 && (
                <Link
                  href={`/admin/orders?status=${currentStatus}&page=${currentPage - 1}`}
                  className="btn-secondary text-sm px-3 py-1.5"
                >
                  Anterior
                </Link>
              )}
              {currentPage < pages && (
                <Link
                  href={`/admin/orders?status=${currentStatus}&page=${currentPage + 1}`}
                  className="btn-primary text-sm px-3 py-1.5"
                >
                  Siguiente
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
