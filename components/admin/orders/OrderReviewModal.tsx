"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { OrderStatus, PaymentMethod, Role } from "@prisma/client";
import {
  Eye,
  FileText,
  X,
  CheckCircle2,
  Loader2,
  Store,
  Truck,
  PackageCheck,
  Ban,
  MessageCircle,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/utils";
import {
  buildSellerFollowUpWhatsAppUrl,
  getDeliveryMethodLabel,
  ORDER_STATUS_META,
} from "@/lib/order-helpers";
import { ROLE_LABELS } from "@/lib/role-labels";
import {
  cancelAdminOrder,
  confirmOrderPayment,
  updateOrderStatus,
} from "@/actions/order.actions";

export interface AdminOrderSummary {
  id: string;
  code: string;
  status: OrderStatus;
  deliveryMethod: "SHIPPING" | "SHALOM_AGENCY" | "PICKUP";
  paymentMethod: PaymentMethod | null;
  total: number;
  shippingCost: number;
  localShippingFee: number;
  nationalShippingFee: number;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  reference: string | null;
  ubigeo: string;
  document: string;
  pickupStoreId: string | null;
  pickupStoreName: string | null;
  shalomAgency: string | null;
  paymentOperationCode: string | null;
  saleId: string | null;
  expiresAt: string | null;
  expiredAt: string | null;
  createdAt: string;
  userEmail: string;
  userRole: Role;
  items: Array<{
    id: string;
    sku: string;
    title: string;
    detail: string;
    quantity: number;
    price: number;
  }>;
}

interface Props {
  order: AdminOrderSummary;
  stores: Array<{ id: string; name: string }>;
}

export function OrderReviewModal({ order, stores }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    order.paymentMethod || "YAPE"
  );
  const [storeId, setStoreId] = useState<string>(
    order.pickupStoreId || stores[0]?.id || ""
  );
  const [operationCode, setOperationCode] = useState<string>(
    order.paymentOperationCode || ""
  );
  const [confirmedShippingCost, setConfirmedShippingCost] = useState<string>(
    String(order.shippingCost || 0)
  );
  const [loadingAction, setLoadingAction] = useState<string | null>(null);

  const meta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.PENDIENTE;
  const isWholesale = order.userRole === "DISTRIBUIDOR";
  const isExpired = order.status === "EXPIRADO";

  const canConfirm =
    !order.saleId &&
    order.status !== "CANCELADO" &&
    order.status !== "PAGADO" &&
    order.status !== "ENVIADO" &&
    order.status !== "ENTREGADO";
  const canDispatch = order.status === "PAGADO" || order.status === "ENVIADO";

  const itemsSubtotal = order.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const parsedShipping = Math.max(0, Number(confirmedShippingCost) || 0);
  const previewTotal = itemsSubtotal + parsedShipping;

  const followUpUrl = buildSellerFollowUpWhatsAppUrl({
    clientPhone: order.phone,
    firstName: order.firstName,
    code: order.code,
    productTitles: order.items.map((i) => i.title),
  });

  async function handleConfirmPayment() {
    setLoadingAction("confirm");
    try {
      const res = await confirmOrderPayment(order.id, {
        paymentMethod,
        storeId,
        operationCode,
        confirmedShippingCost:
          order.deliveryMethod === "SHIPPING" ? parsedShipping : undefined,
      });
      toast.success(
        `Pago confirmado y venta ${res.saleCode} registrada en el panel de ventas.`
      );
      setOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "No se pudo confirmar el pago.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleCancelOrder() {
    const confirmed = window.confirm(
      `¿Seguro que deseas cancelar el pedido ${order.code}?${
        isExpired ? "" : " Se devolverá el stock reservado."
      }`
    );
    if (!confirmed) return;

    setLoadingAction("cancel");
    try {
      await cancelAdminOrder(order.id, "Cancelado desde panel de pedidos");
      toast.success("Pedido cancelado correctamente.");
      setOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "No se pudo cancelar el pedido.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleAdvanceStatus(nextStatus: "ENVIADO" | "ENTREGADO") {
    setLoadingAction(nextStatus);
    try {
      await updateOrderStatus(order.id, nextStatus);
      toast.success(`Pedido actualizado a ${nextStatus}.`);
      setOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "No se pudo actualizar el estado.");
    } finally {
      setLoadingAction(null);
    }
  }

  const DeliveryIcon =
    order.deliveryMethod === "PICKUP"
      ? Store
      : order.deliveryMethod === "SHALOM_AGENCY"
      ? PackageCheck
      : Truck;

  return (
    <>
      <div className="inline-flex items-center justify-end gap-1.5">
        <a
          href={`/api/orders/${order.code}/proforma`}
          target="_blank"
          rel="noopener noreferrer"
          className="p-2 rounded-lg text-slate-600 hover:text-primary hover:bg-primary/10 transition-colors"
          title="Ver Proforma interna PDF"
        >
          <FileText size={16} />
        </a>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            order.status === "PENDIENTE_PAGO"
              ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
              : isExpired
              ? "bg-amber-100 hover:bg-amber-200 text-amber-900"
              : "bg-slate-100 hover:bg-slate-200 text-slate-700"
          }`}
          title="Gestionar pedido y registrar venta"
        >
          <Eye size={14} />
          {order.status === "PENDIENTE_PAGO"
            ? "Registrar venta"
            : isExpired
            ? "Gestionar lead"
            : "Detalle"}
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 animate-in fade-in duration-150 text-left"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-4 shrink-0">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="font-heading text-lg font-extrabold text-slate-900">
                    Pedido {order.code}
                  </h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      isWholesale
                        ? "bg-teal-100 text-teal-800"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {ROLE_LABELS[order.userRole] || "Cliente Normal"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {order.firstName} {order.lastName} · {order.userEmail} · Doc:{" "}
                  {order.document} · Tel: {order.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Izquierda: Datos del cliente + VISTA SISTEMAS (desglose interno) */}
              <div className="lg:col-span-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Vista Sistemas · Logística
                  </h3>
                  <a
                    href={`/api/orders/${order.code}/proforma`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
                  >
                    <FileText size={13} /> Proforma PDF
                  </a>
                </div>

                {/* Bloque de entrega */}
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 space-y-2">
                  <p className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <DeliveryIcon size={15} className="text-primary" />
                    {getDeliveryMethodLabel(
                      order.deliveryMethod,
                      order.pickupStoreName,
                      order.shalomAgency
                    )}
                  </p>
                  <p>{order.address}</p>
                  {order.reference && (
                    <p className="text-slate-500">Ref: {order.reference}</p>
                  )}
                  <p className="text-[11px] text-slate-400 font-mono">
                    Ubigeo: {order.ubigeo}
                  </p>
                </div>

                {/* Desglose interno Vista Sistemas según la matriz */}
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-2 text-xs">
                  <p className="text-[11px] font-black uppercase tracking-wider text-indigo-900">
                    Desglose interno de envío
                  </p>
                  <div className="space-y-1.5 text-slate-700">
                    <div className="flex justify-between">
                      <span>Tipo de cliente:</span>
                      <span className="font-bold">
                        {isWholesale ? "Mayorista" : "Normal (Minorista)"}
                      </span>
                    </div>

                    {order.deliveryMethod === "SHALOM_AGENCY" && (
                      <>
                        <div className="flex justify-between">
                          <span>Envío a agencia (InDrive local):</span>
                          <span className="font-bold">
                            {isWholesale
                              ? "GRATIS (oculto al cliente)"
                              : formatPrice(order.localShippingFee || 7)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Flete agencia Shalom provincia:</span>
                          <span className="font-bold text-rose-600">
                            Contraentrega (no cobrado)
                          </span>
                        </div>
                      </>
                    )}

                    {order.deliveryMethod === "SHIPPING" && (
                      <>
                        <div className="flex justify-between">
                          <span>Envío a agencia (InDrive local):</span>
                          <span className="font-bold">
                            {isWholesale
                              ? "GRATIS (oculto)"
                              : formatPrice(order.localShippingFee || 7)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Tarifa Shalom domicilio (pago previo):</span>
                          <span className="font-bold text-emerald-700">
                            {order.nationalShippingFee > 0
                              ? formatPrice(order.nationalShippingFee)
                              : "Definir con contabilidad"}
                          </span>
                        </div>
                      </>
                    )}

                    {order.deliveryMethod === "PICKUP" && (
                      <div className="flex justify-between">
                        <span>Costo de envío:</span>
                        <span className="font-bold text-emerald-700">
                          S/ 0.00 (Recojo en tienda)
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Contacto rápido por WhatsApp */}
                {order.phone && (
                  <a
                    href={followUpUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold transition-colors"
                  >
                    <MessageCircle size={15} /> Escribir al cliente por WhatsApp
                  </a>
                )}
              </div>

              {/* Derecha: Productos + Controles de registro de venta */}
              <div className="lg:col-span-7 space-y-5">
                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
                      <tr>
                        <th className="px-3 py-2.5 text-left">Producto</th>
                        <th className="px-3 py-2.5 text-center">Cant.</th>
                        <th className="px-3 py-2.5 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {order.items.map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2.5">
                            <p className="font-bold text-slate-800">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {item.sku} {item.detail ? `· ${item.detail}` : ""}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-center font-bold">
                            {item.quantity}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-slate-800">
                            {formatPrice(item.price * item.quantity)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-50 font-bold">
                      <tr>
                        <td
                          colSpan={2}
                          className="px-3 py-2 text-right text-slate-500"
                        >
                          Costo productos:
                        </td>
                        <td className="px-3 py-2 text-right text-slate-700">
                          {formatPrice(itemsSubtotal)}
                        </td>
                      </tr>
                      <tr>
                        <td
                          colSpan={2}
                          className="px-3 py-2 text-right text-slate-500"
                        >
                          Envío cobrado:
                        </td>
                        <td className="px-3 py-2 text-right text-slate-700">
                          {order.deliveryMethod === "PICKUP"
                            ? "S/ 0.00"
                            : formatPrice(
                                canConfirm && order.deliveryMethod === "SHIPPING"
                                  ? parsedShipping
                                  : order.shippingCost
                              )}
                        </td>
                      </tr>
                      <tr>
                        <td
                          colSpan={2}
                          className="px-3 py-2.5 text-right text-slate-900"
                        >
                          TOTAL VENTA:
                        </td>
                        <td className="px-3 py-2.5 text-right text-base text-primary font-black">
                          {formatPrice(
                            canConfirm && order.deliveryMethod === "SHIPPING"
                              ? previewTotal
                              : order.total
                          )}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Bloque de confirmación / reactivación de venta */}
                {canConfirm && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-black uppercase tracking-wider text-emerald-900">
                        {isExpired
                          ? "Reactivar lead y registrar venta"
                          : "Confirmar pago y registrar venta"}
                      </h3>
                      {isExpired && (
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                          Re-verificará stock disponible
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Método de pago verificado *
                        </label>
                        <select
                          value={paymentMethod}
                          onChange={(e) =>
                            setPaymentMethod(e.target.value as PaymentMethod)
                          }
                          className="input text-xs bg-white"
                        >
                          <option value="YAPE">Yape</option>
                          <option value="PLIN">Plin</option>
                          <option value="TRANSFERENCIA">Transferencia</option>
                          <option value="EFECTIVO">Efectivo</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Sede para registro de venta *
                        </label>
                        <select
                          value={storeId}
                          onChange={(e) => setStoreId(e.target.value)}
                          className="input text-xs bg-white"
                        >
                          {stores.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          N° de operación (opcional)
                        </label>
                        <input
                          type="text"
                          value={operationCode}
                          onChange={(e) => setOperationCode(e.target.value)}
                          className="input text-xs bg-white"
                          placeholder="Ej: 04589211"
                        />
                      </div>

                      {order.deliveryMethod === "SHIPPING" && (
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            Envío a domicilio confirmado (S/)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.50"
                            value={confirmedShippingCost}
                            onChange={(e) =>
                              setConfirmedShippingCost(e.target.value)
                            }
                            className="input text-xs bg-white"
                            placeholder="0.00"
                          />
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleConfirmPayment}
                      disabled={loadingAction !== null}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      {loadingAction === "confirm" ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : isExpired ? (
                        <RefreshCw size={15} />
                      ) : (
                        <CheckCircle2 size={15} />
                      )}
                      {isExpired
                        ? "Reactivar pedido y registrar venta"
                        : "Confirmar pago y registrar venta"}
                    </button>
                  </div>
                )}

                {/* Controles de despacho cuando ya fue pagado */}
                {canDispatch && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs font-bold text-slate-700">
                      Actualizar estado de entrega:
                    </p>
                    <div className="flex gap-2">
                      {order.status === "PAGADO" && (
                        <button
                          type="button"
                          onClick={() => handleAdvanceStatus("ENVIADO")}
                          disabled={loadingAction !== null}
                          className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Marcar como Enviado / Listo
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleAdvanceStatus("ENTREGADO")}
                        disabled={loadingAction !== null}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Marcar como Entregado
                      </button>
                    </div>
                  </div>
                )}

                {/* Botón cancelar pedido */}
                {order.status !== "CANCELADO" &&
                  order.status !== "ENTREGADO" && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleCancelOrder}
                        disabled={loadingAction !== null}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50 px-3 py-2 rounded-lg cursor-pointer"
                      >
                        <Ban size={14} /> Cancelar pedido
                        {isExpired ? "" : " y devolver stock"}
                      </button>
                    </div>
                  )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
