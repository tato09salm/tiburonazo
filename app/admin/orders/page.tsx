import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getAdminOrders } from "@/actions/order.actions";
import { formatPrice } from "@/lib/utils";
import {
  buildSellerFollowUpWhatsAppUrl,
  ORDER_STATUS_META,
} from "@/lib/order-helpers";
import { ROLE_LABELS } from "@/lib/role-labels";
import { OrderReviewModal } from "@/components/admin/orders/OrderReviewModal";
import {
  ShoppingBag,
  Store,
  Truck,
  PackageCheck,
  Search,
  TrendingUp,
  Users,
  DollarSign,
  Flame,
  MessageCircle,
} from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Pedidos Online - Admin" };

interface Props {
  searchParams: Promise<{ page?: string; status?: string; q?: string }>;
}

export default async function AdminOrdersPage({ searchParams }: Props) {
  const session = await auth();
  const role = session?.user?.role;
  if (!session || (role !== "ADMIN" && role !== "VENDEDOR")) {
    redirect("/login");
  }

  const sp = await searchParams;
  const currentPage = Number(sp.page ?? 1);
  const currentStatus = (sp.status || "PENDIENTE_PAGO").toUpperCase();
  const currentQuery = (sp.q || "").trim();

  const { orders, total, pages, counts, biMetrics, stores } =
    await getAdminOrders(currentPage, currentStatus, currentQuery);

  const tabs = [
    {
      key: "PENDIENTE_PAGO",
      label: "Pendientes (< 24h)",
      count: counts.pendientePago,
      highlight: counts.pendientePago > 0,
    },
    {
      key: "EXPIRADO",
      label: "Sin confirmar (+24h · BI)",
      count: counts.expirado,
      bi: true,
    },
    { key: "PAGADO", label: "Confirmados / Pagados", count: counts.pagado },
    { key: "DESPACHO", label: "Enviados / Entregados", count: counts.despacho },
    { key: "CANCELADO", label: "Cancelados", count: counts.cancelado },
    { key: "ALL", label: "Todos", count: counts.all },
  ];

  const buildHref = (params: {
    status?: string;
    page?: number;
    q?: string;
  }) => {
    const qs = new URLSearchParams();
    qs.set("status", params.status ?? currentStatus);
    if (params.page && params.page > 1) qs.set("page", String(params.page));
    const qVal = params.q !== undefined ? params.q : currentQuery;
    if (qVal) qs.set("q", qVal);
    return `/admin/orders?${qs.toString()}`;
  };

  return (
    <div className="space-y-6">
      {/* Encabezado + Buscador por código / DNI / cliente */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold text-gray-900 flex items-center gap-2">
            <ShoppingBag size={28} className="text-primary" /> Pedidos Online
            (WhatsApp)
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Valida pedidos recibidos por WhatsApp, registra ventas automáticamente y haz seguimiento a oportunidades sin confirmar (+24h).
          </p>
        </div>

        <form
          action="/admin/orders"
          method="GET"
          className="flex items-center gap-2 w-full lg:w-auto"
        >
          <input type="hidden" name="status" value={currentStatus} />
          <div className="relative flex-1 lg:w-80">
            <Search
              size={15}
              className="text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            />
            <input
              type="text"
              name="q"
              defaultValue={currentQuery}
              placeholder="Buscar código TIB-, DNI/RUC o cliente..."
              className="input pl-9 pr-3 py-2 text-xs bg-white w-full"
            />
          </div>
          <button
            type="submit"
            className="btn-primary px-4 py-2 text-xs font-bold rounded-xl shrink-0"
          >
            Buscar
          </button>
          {currentQuery && (
            <Link
              href={buildHref({ q: "", page: 1 })}
              className="px-3 py-2 text-xs font-bold text-gray-500 hover:text-gray-800 bg-gray-100 rounded-xl shrink-0"
            >
              Limpiar
            </Link>
          )}
        </form>
      </div>

      {/* Pestañas de estado */}
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const active = currentStatus === tab.key;
          return (
            <Link
              key={tab.key}
              href={buildHref({ status: tab.key, page: 1 })}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                active
                  ? tab.bi
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-primary text-white shadow-sm"
                  : tab.bi
                  ? "bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100/70"
                  : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                  active
                    ? "bg-white/20 text-white"
                    : tab.highlight
                    ? "bg-emerald-600 text-white"
                    : tab.bi
                    ? "bg-amber-200 text-amber-900"
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </div>

      {/* PANEL DE INTELIGENCIA DE NEGOCIOS (BI) EN PESTAÑA "SIN CONFIRMAR (+24h)" */}
      {currentStatus === "EXPIRADO" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Oportunidades sin pagar</span>
                <Users size={16} className="text-amber-600" />
              </div>
              <p className="text-2xl font-black text-slate-900">
                {biMetrics.unclosedOrders}
              </p>
              <p className="text-[11px] text-slate-400">
                {biMetrics.uniqueLeads} cliente(s) únicos ·{" "}
                {biMetrics.wholesaleLeads} mayorista(s)
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Monto potencial recuperable</span>
                <DollarSign size={16} className="text-emerald-600" />
              </div>
              <p className="text-2xl font-black text-primary">
                {formatPrice(biMetrics.potentialRevenue)}
              </p>
              <p className="text-[11px] text-slate-400">
                Intención de compra no cerrada (+24h)
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Tasa de conversión web</span>
                <TrendingUp size={16} className="text-sky-600" />
              </div>
              <p className="text-2xl font-black text-slate-900">
                {biMetrics.conversionRate}%
              </p>
              <p className="text-[11px] text-slate-400">
                Pedidos confirmados vs. expirados
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Más deseados sin pago</span>
                <Flame size={16} className="text-orange-500" />
              </div>
              {biMetrics.topUnclosedProducts.length > 0 ? (
                <ul className="space-y-1">
                  {biMetrics.topUnclosedProducts.map((p) => (
                    <li
                      key={p.title}
                      className="flex items-center justify-between text-[11px] gap-2"
                    >
                      <span className="truncate text-slate-700 font-semibold">
                        {p.title}
                      </span>
                      <span className="shrink-0 font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                        {p.units} und.
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] text-slate-400 pt-1">
                  Sin datos de productos expirados aún.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tabla de pedidos */}
      <div className="card overflow-hidden bg-white rounded-xl border border-gray-100 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500 uppercase font-bold tracking-wider">
              <tr>
                <th className="px-4 py-3.5 text-left">Código / Fecha</th>
                <th className="px-4 py-3.5 text-left">Cliente</th>
                <th className="px-4 py-3.5 text-left">Entrega</th>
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
                  const isWholesale = o.user.role === "DISTRIBUIDOR";
                  const followUpUrl =
                    o.status === "EXPIRADO" && o.phone
                      ? buildSellerFollowUpWhatsAppUrl({
                          clientPhone: o.phone,
                          firstName: o.firstName,
                          code: o.code,
                          productTitles: o.items.map(
                            (i) => i.variant.product.title
                          ),
                        })
                      : null;

                  const serialized = {
                    id: o.id,
                    code: o.code,
                    status: o.status,
                    deliveryMethod: o.deliveryMethod,
                    paymentMethod: o.paymentMethod,
                    total: o.total,
                    shippingCost: o.shippingCost,
                    localShippingFee: o.localShippingFee,
                    nationalShippingFee: o.nationalShippingFee,
                    firstName: o.firstName,
                    lastName: o.lastName,
                    phone: o.phone,
                    address: o.address,
                    reference: o.reference,
                    ubigeo: o.ubigeo,
                    document: o.document,
                    pickupStoreId: o.pickupStoreId,
                    pickupStoreName: o.pickupStoreName,
                    shalomAgency: o.shalomAgency,
                    paymentOperationCode: o.paymentOperationCode,
                    saleId: o.saleId,
                    expiresAt: o.expiresAt ? o.expiresAt.toISOString() : null,
                    expiredAt: o.expiredAt ? o.expiredAt.toISOString() : null,
                    createdAt: o.createdAt.toISOString(),
                    userEmail: o.user.email,
                    userRole: o.user.role,
                    items: o.items.map((item) => ({
                      id: item.id,
                      sku: item.variant.sku || item.variant.product.code,
                      title: item.variant.product.title,
                      detail: [
                        item.variant.size?.label &&
                          `T.${item.variant.size.label}`,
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
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-semibold text-gray-800 text-xs">
                            {o.firstName} {o.lastName}
                          </p>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              isWholesale
                                ? "bg-teal-50 text-teal-700 border border-teal-200"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {ROLE_LABELS[o.user.role] || "Normal"}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          {o.phone} · Doc: {o.document}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-gray-600">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          {o.deliveryMethod === "PICKUP" ? (
                            <>
                              <Store size={13} className="text-emerald-600" />
                              {o.pickupStoreName || "Tienda"}
                            </>
                          ) : o.deliveryMethod === "SHALOM_AGENCY" ? (
                            <>
                              <PackageCheck
                                size={13}
                                className="text-primary"
                              />
                              Shalom: {o.shalomAgency || "Agencia"}
                            </>
                          ) : (
                            <>
                              <Truck size={13} className="text-primary" />
                              Domicilio
                            </>
                          )}
                        </span>
                        <p className="text-[11px] text-gray-400 truncate max-w-[180px]">
                          {o.items.reduce((s, i) => s + i.quantity, 0)} und. (
                          {o.items.length} ítem/s)
                        </p>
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
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {followUpUrl && (
                            <a
                              href={followUpUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition-colors"
                              title="Contactar lead por WhatsApp"
                            >
                              <MessageCircle size={13} /> Contactar
                            </a>
                          )}
                          <OrderReviewModal
                            order={serialized}
                            stores={stores}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-16 text-center text-gray-400"
                  >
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
                  href={buildHref({ page: currentPage - 1 })}
                  className="btn-secondary text-sm px-3 py-1.5"
                >
                  Anterior
                </Link>
              )}
              {currentPage < pages && (
                <Link
                  href={buildHref({ page: currentPage + 1 })}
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
