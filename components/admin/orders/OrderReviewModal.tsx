"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { OrderStatus, PaymentMethod } from "@prisma/client";
import {
  Eye,
  FileText,
  X,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  ExternalLink,
  Store,
  Truck,
  Ban,
} from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/utils";
import { ORDER_STATUS_META } from "@/lib/order-helpers";
import {
  cancelAdminOrder,
  confirmOrderPayment,
  rejectOrderReceipt,
  updateOrderStatus,
} from "@/actions/order.actions";

export interface AdminOrderSummary {
  id: string;
  code: string;
  status: OrderStatus;
  deliveryMethod: "SHIPPING" | "PICKUP";
  paymentMethod: PaymentMethod | null;
  total: number;
  shippingCost: number;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  reference: string | null;
  document: string;
  pickupStoreId: string | null;
  pickupStoreName: string | null;
  receiptUrl: string | null;
  receiptUploadedAt: string | null;
  receiptRejectionReason: string | null;
  paymentOperationCode: string | null;
  saleId: string | null;
  createdAt: string;
  userEmail: string;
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
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);

  const meta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.PENDIENTE;
  const canConfirm =
    !order.saleId &&
    order.status !== "CANCELADO" &&
    order.status !== "PAGADO" &&
    order.status !== "ENVIADO" &&
    order.status !== "ENTREGADO";
  const canDispatch = order.status === "PAGADO" || order.status === "ENVIADO";

  async function handleConfirmPayment() {
    setLoadingAction("confirm");
    try {
      const res = await confirmOrderPayment(order.id, {
        paymentMethod,
        storeId,
        operationCode,
      });
      toast.success(
        `Pago confirmado y venta ${res.saleCode} registrada automáticamente.`
      );
      setOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "No se pudo confirmar el pago.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleRejectReceipt() {
    if (!rejectReason.trim()) {
      toast.error("Indica el motivo por el cual observas el comprobante.");
      return;
    }
    setLoadingAction("reject");
    try {
      await rejectOrderReceipt(order.id, rejectReason);
      toast.success("Comprobante observado. El cliente ya puede subir uno nuevo.");
      setShowRejectBox(false);
      setRejectReason("");
      setOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "No se pudo rechazar el comprobante.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleCancelOrder() {
    const confirmed = window.confirm(
      `¿Seguro que deseas cancelar el pedido ${order.code}? Se devolverá el stock reservado.`
    );
    if (!confirmed) return;

    setLoadingAction("cancel");
    try {
      await cancelAdminOrder(order.id, "Cancelado desde panel de pedidos");
      toast.success("Pedido cancelado y stock restaurado.");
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

  return (
    <>
      <div className="inline-flex items-center justify-end gap-1.5">
        <a
          href={`/api/orders/${order.code}/proforma`}
          target="_blank"
          rel="noopener noreferrer"
          className="p-2 rounded-lg text-slate-600 hover:text-primary hover:bg-primary/10 transition-colors"
          title="Ver Proforma PDF"
        >
          <FileText size={16} />
        </a>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            order.status === "POR_CONFIRMAR"
              ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
              : "bg-slate-100 hover:bg-slate-200 text-slate-700"
          }`}
          title="Revisar comprobante y gestionar pedido"
        >
          <Eye size={14} />
          {order.status === "POR_CONFIRMAR" ? "Revisar recibo" : "Detalle"}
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
                <div className="flex items-center gap-2.5">
                  <h2 className="font-heading text-lg font-extrabold text-slate-900">
                    Pedido {order.code}
                  </h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {order.firstName} {order.lastName} · {order.userEmail} · Doc: {order.document} · Tel: {order.phone}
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
              {/* Izquierda: Comprobante */}
              <div className="lg:col-span-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Comprobante de Pago
                  </h3>
                  <a
                    href={`/api/orders/${order.code}/proforma`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
                  >
                    <FileText size={13} /> Abrir Proforma PDF
                  </a>
                </div>

                {order.receiptUrl ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                    {order.receiptUrl.toLowerCase().endsWith(".pdf") ? (
                      <a
                        href={order.receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex flex-col items-center justify-center py-10 bg-white rounded-xl border border-slate-200 text-primary font-bold text-xs gap-2"
                      >
                        <FileText size={32} />
                        Abrir comprobante PDF
                      </a>
                    ) : (
                      <a
                        href={order.receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <img
                          src={order.receiptUrl}
                          alt="Comprobante subido por cliente"
                          className="w-full max-h-80 object-contain rounded-xl bg-white border border-slate-200"
                        />
                      </a>
                    )}
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        {order.receiptUploadedAt
                          ? `Subido: ${new Date(order.receiptUploadedAt).toLocaleString("es-PE")}`
                          : "Comprobante adjunto"}
                      </span>
                      <a
                        href={order.receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary font-semibold inline-flex items-center gap-1 hover:underline"
                      >
                        Ampliar <ExternalLink size={11} />
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-400">
                    El cliente todavía no ha subido ningún comprobante de pago.
                  </div>
                )}

                {/* Entrega */}
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 text-xs text-slate-600 space-y-1">
                  <p className="font-bold text-slate-800 flex items-center gap-1.5">
                    {order.deliveryMethod === "PICKUP" ? (
                      <Store size={14} className="text-primary" />
                    ) : (
                      <Truck size={14} className="text-primary" />
                    )}
                    {order.deliveryMethod === "PICKUP"
                      ? `Recojo en Tienda (${order.pickupStoreName || "Sede"})`
                      : "Envío a Domicilio"}
                  </p>
                  <p>{order.address}</p>
                  {order.reference && (
                    <p className="text-slate-400">Ref: {order.reference}</p>
                  )}
                </div>
              </div>

              {/* Derecha: Productos + Controles de confirmación */}
              <div className="lg:col-span-7 space-y-5">
                {/* Tabla compacta de productos */}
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
                            <p className="font-bold text-slate-800">{item.title}</p>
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
                        <td colSpan={2} className="px-3 py-2 text-right text-slate-500">
                          Envío:
                        </td>
                        <td className="px-3 py-2 text-right text-slate-700">
                          {order.deliveryMethod === "PICKUP"
                            ? "Gratis"
                            : formatPrice(order.shippingCost)}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={2} className="px-3 py-2.5 text-right text-slate-900">
                          TOTAL ESPERADO:
                        </td>
                        <td className="px-3 py-2.5 text-right text-base text-primary font-black">
                          {formatPrice(order.total)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Bloque de confirmación de venta */}
                {canConfirm && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-emerald-900">
                      Confirmar pago y registrar venta
                    </h3>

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

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        N° de operación bancaria / Yape (opcional, recomendado)
                      </label>
                      <input
                        type="text"
                        value={operationCode}
                        onChange={(e) => setOperationCode(e.target.value)}
                        className="input text-xs bg-white"
                        placeholder="Ej: 04589211"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleConfirmPayment}
                        disabled={loadingAction !== null}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
                      >
                        {loadingAction === "confirm" ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <CheckCircle2 size={15} />
                        )}
                        Confirmar pago y crear venta
                      </button>

                      {order.receiptUrl && (
                        <button
                          type="button"
                          onClick={() => setShowRejectBox((v) => !v)}
                          disabled={loadingAction !== null}
                          className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl border border-orange-300 bg-white hover:bg-orange-50 text-orange-700 text-xs font-bold cursor-pointer"
                        >
                          <AlertTriangle size={14} /> Observar recibo
                        </button>
                      )}
                    </div>

                    {showRejectBox && (
                      <div className="pt-2 border-t border-emerald-200 space-y-2">
                        <label className="block text-[11px] font-bold text-orange-800">
                          Motivo de observación (lo verá el cliente para subir otra captura):
                        </label>
                        <textarea
                          rows={2}
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          className="input text-xs bg-white resize-none"
                          placeholder="Ej: La captura salió borrosa o el monto transferido no coincide con el total..."
                        />
                        <button
                          type="button"
                          onClick={handleRejectReceipt}
                          disabled={loadingAction !== null}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold cursor-pointer"
                        >
                          {loadingAction === "reject" ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <XCircle size={14} />
                          )}
                          Enviar observación al cliente
                        </button>
                      </div>
                    )}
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
                {order.status !== "CANCELADO" && order.status !== "ENTREGADO" && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleCancelOrder}
                      disabled={loadingAction !== null}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50 px-3 py-2 rounded-lg cursor-pointer"
                    >
                      <Ban size={14} /> Cancelar pedido y devolver stock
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
