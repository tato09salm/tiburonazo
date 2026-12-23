"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { OrderStatus } from "@prisma/client";
import {
  MessageCircle,
  FileText,
  Upload,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Store,
  Truck,
  ArrowLeft,
  Loader2,
  ShoppingCart,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/utils";
import {
  CANCELLABLE_BY_CLIENT_STATUSES,
  ORDER_STATUS_META,
  RECEIPT_UPLOADABLE_STATUSES,
} from "@/lib/order-helpers";
import { cancelMyOrder } from "@/actions/order.actions";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { useCart } from "@/hooks/useCart";

interface OrderItemDTO {
  id: string;
  variantId: string;
  productId: string;
  title: string;
  slug: string;
  sku: string;
  color: string | null;
  size: string | null;
  image: string;
  price: number;
  quantity: number;
  stock: number;
}

interface OrderDTO {
  id: string;
  code: string;
  status: OrderStatus;
  deliveryMethod: "SHIPPING" | "PICKUP";
  total: number;
  shippingCost: number;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  reference: string | null;
  document: string;
  pickupStoreName: string | null;
  receiptUrl: string | null;
  receiptUploadedAt: string | null;
  receiptRejectionReason: string | null;
  expiresAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  proformaPath: string;
  whatsappUrl: string;
  items: OrderItemDTO[];
}

interface Props {
  order: OrderDTO;
  justCreated: boolean;
}

export function OrderTrackingClient({ order, justCreated }: Props) {
  const router = useRouter();
  const { addItem, openCart } = useCart();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const meta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.PENDIENTE_PAGO;
  const canUploadReceipt = RECEIPT_UPLOADABLE_STATUSES.includes(order.status);
  const canCancel = CANCELLABLE_BY_CLIENT_STATUSES.includes(order.status);
  const isCancelled = order.status === "CANCELADO";

  const subtotal = order.items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("El archivo supera el límite de 5 MB.");
      return;
    }
    setSelectedFile(file);
    if (file.type.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }
  }

  async function handleUploadReceipt(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Selecciona primero tu comprobante de pago.");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);

      const res = await fetch(`/api/orders/${order.code}/receipt`, {
        method: "POST",
        body: fd,
      });
      const json = await res.json();

      if (!res.ok) {
        toast.error(json.error || "No se pudo subir el comprobante.");
        return;
      }

      toast.success("¡Comprobante enviado! Un vendedor confirmará tu pago muy pronto.");
      setSelectedFile(null);
      setPreviewUrl(null);
      router.refresh();
    } catch {
      toast.error("Error de conexión al subir el comprobante.");
    } finally {
      setUploading(false);
    }
  }

  async function handleConfirmCancel() {
    setCancelling(true);
    try {
      await cancelMyOrder(order.id, "Cancelado por el cliente desde la web");
      toast.success("Pedido cancelado y stock liberado correctamente.");
      setCancelModalOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "No se pudo cancelar el pedido.");
    } finally {
      setCancelling(false);
    }
  }

  function handleReloadToCart() {
    let addedCount = 0;
    for (const item of order.items) {
      if (item.stock > 0) {
        addItem({
          variantId: item.variantId,
          productId: item.productId,
          title: item.title,
          slug: item.slug,
          image: item.image,
          color: item.color,
          size: item.size,
          price: item.price,
          quantity: Math.min(item.quantity, item.stock),
          stock: item.stock,
        });
        addedCount += 1;
      }
    }
    if (addedCount > 0) {
      toast.success("Productos cargados nuevamente en tu carrito.");
      openCart();
    } else {
      toast.error("Algunos productos ya no cuentan con stock disponible.");
    }
  }

  const currentStepIndex =
    order.status === "PENDIENTE_PAGO" || order.status === "PENDIENTE"
      ? 1
      : order.status === "POR_CONFIRMAR" || order.status === "COMPROBANTE_RECHAZADO"
      ? 2
      : order.status === "PAGADO"
      ? 3
      : order.status === "ENVIADO" || order.status === "ENTREGADO"
      ? 4
      : 0;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Navegación */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link
          href="/cuenta?tab=pedidos"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-primary"
        >
          <ArrowLeft size={15} /> Ver todos mis pedidos
        </Link>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold ${meta.badgeClass}`}
        >
          {meta.label}
        </span>
      </div>

      {/* Banner de pedido recién creado */}
      {justCreated && !isCancelled && order.status === "PENDIENTE_PAGO" && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
              ¡Pedido {order.code} creado correctamente!
            </h2>
            <p className="text-xs text-emerald-800 leading-relaxed">
              Si WhatsApp no se abrió automáticamente en una nueva pestaña, haz clic en el botón verde para enviar tu proforma al vendedor. Luego regresa aquí para subir tu comprobante de pago.
            </p>
          </div>
          <a
            href={order.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm transition-colors"
          >
            <MessageCircle size={17} /> Abrir WhatsApp
          </a>
        </div>
      )}

      {/* Encabezado principal del pedido */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Código de Pedido
            </p>
            <h1 className="font-heading text-2xl sm:text-3xl font-black text-slate-900 mt-0.5">
              {order.code}
            </h1>
            <p className="text-xs text-slate-500 mt-1">{meta.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isCancelled && (
              <a
                href={order.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <MessageCircle size={16} /> Abrir WhatsApp
              </a>
            )}
            <a
              href={order.proformaPath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors"
            >
              <FileText size={16} className="text-primary" /> Ver Proforma PDF
            </a>
          </div>
        </div>

        {/* Barra de progreso */}
        {!isCancelled && (
          <div className="grid grid-cols-4 gap-2 pt-1">
            {[
              { step: 1, label: "Pedido creado" },
              { step: 2, label: "Recibo subido" },
              { step: 3, label: "Pago confirmado" },
              {
                step: 4,
                label:
                  order.deliveryMethod === "PICKUP"
                    ? "Listo / Entregado"
                    : "Enviado / Entregado",
              },
            ].map((s) => {
              const done = currentStepIndex >= s.step;
              return (
                <div key={s.step} className="space-y-1.5">
                  <div
                    className={`h-2 rounded-full transition-colors ${
                      done ? "bg-primary" : "bg-slate-100"
                    }`}
                  />
                  <p
                    className={`text-[10px] sm:text-xs font-bold ${
                      done ? "text-slate-800" : "text-slate-400"
                    }`}
                  >
                    {s.step}. {s.label}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* Aviso de expiración de reserva */}
        {order.status === "PENDIENTE_PAGO" && order.expiresAt && (
          <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
            <Clock size={15} className="shrink-0 text-amber-600" />
            <span>
              Stock reservado hasta el{" "}
              <strong>
                {new Date(order.expiresAt).toLocaleString("es-PE", {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </strong>{" "}
              si no se sube comprobante.
            </span>
          </div>
        )}

        {/* Motivo si el comprobante fue rechazado */}
        {order.status === "COMPROBANTE_RECHAZADO" && (
          <div className="flex items-start gap-2.5 text-xs text-orange-900 bg-orange-50 border border-orange-200 rounded-xl p-4">
            <AlertTriangle size={18} className="shrink-0 text-orange-600 mt-0.5" />
            <div>
              <p className="font-bold">Tu comprobante anterior fue observado por el vendedor:</p>
              <p className="mt-1">
                {order.receiptRejectionReason ||
                  "La imagen no era legible o el monto no coincidía. Sube una nueva captura."}
              </p>
            </div>
          </div>
        )}

        {/* Estado cancelado + botón para recargar al carrito */}
        {isCancelled && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-xs text-red-900">
              <p className="font-bold text-sm flex items-center gap-2">
                <XCircle size={18} className="text-red-600" /> Pedido cancelado
              </p>
              <p>{order.cancelReason || "Este pedido fue cancelado y su stock fue liberado."}</p>
            </div>
            <button
              type="button"
              onClick={handleReloadToCart}
              className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-bold cursor-pointer"
            >
              <ShoppingCart size={15} /> Volver a cargar al carrito
            </button>
          </div>
        )}
      </div>

      {/* Grid principal: Subir comprobante + Resumen de productos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna izquierda: Subida de recibo */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-4">
            <h2 className="font-heading text-lg font-bold text-slate-900 flex items-center gap-2">
              <Upload size={19} className="text-primary" /> Comprobante de Pago
            </h2>

            {/* Comprobante ya subido */}
            {order.receiptUrl && (
              <div className="space-y-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700">Último comprobante enviado</span>
                  <a
                    href={order.receiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary font-semibold hover:underline inline-flex items-center gap-1"
                  >
                    Abrir <ExternalLink size={12} />
                  </a>
                </div>
                {order.receiptUrl.toLowerCase().endsWith(".pdf") ? (
                  <div className="p-4 rounded-xl bg-white border border-slate-200 text-center text-xs text-slate-600">
                    <FileText size={28} className="mx-auto text-primary mb-1" />
                    Archivo PDF adjuntado
                  </div>
                ) : (
                  <a href={order.receiptUrl} target="_blank" rel="noopener noreferrer">
                    <img
                      src={order.receiptUrl}
                      alt="Comprobante de pago"
                      className="w-full max-h-64 object-contain rounded-xl border border-slate-200 bg-white"
                    />
                  </a>
                )}
                {order.receiptUploadedAt && (
                  <p className="text-[10px] text-slate-400">
                    Enviado el {new Date(order.receiptUploadedAt).toLocaleString("es-PE")}
                  </p>
                )}
              </div>
            )}

            {/* Formulario para subir / reemplazar comprobante */}
            {canUploadReceipt ? (
              <form onSubmit={handleUploadReceipt} className="space-y-4">
                <p className="text-xs text-slate-500 leading-relaxed">
                  {order.receiptUrl
                    ? "Si necesitas corregir la captura, puedes subir un nuevo comprobante mientras el vendedor aún no confirma el pago."
                    : "Una vez realizado el pago por el medio que te indicó el vendedor en WhatsApp, sube aquí la foto o PDF de tu constancia."}
                </p>

                <label className="block border-2 border-dashed border-slate-200 hover:border-primary/60 rounded-2xl p-5 text-center cursor-pointer transition-colors bg-slate-50/50">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  {previewUrl ? (
                    <div className="space-y-2">
                      <img
                        src={previewUrl}
                        alt="Vista previa del comprobante"
                        className="max-h-48 mx-auto rounded-xl object-contain border border-slate-200 bg-white"
                      />
                      <p className="text-xs font-semibold text-primary">
                        {selectedFile?.name} (clic para cambiar)
                      </p>
                    </div>
                  ) : selectedFile ? (
                    <div className="space-y-1">
                      <FileText size={28} className="mx-auto text-primary" />
                      <p className="text-xs font-semibold text-slate-800">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] text-slate-400">Clic para cambiar archivo</p>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <Upload size={26} className="mx-auto text-slate-400" />
                      <p className="text-xs font-bold text-slate-700">
                        Haz clic para subir tu recibo de pago
                      </p>
                      <p className="text-[11px] text-slate-400">
                        JPG, PNG, WEBP o PDF (máx. 5 MB)
                      </p>
                    </div>
                  )}
                </label>

                <button
                  type="submit"
                  disabled={uploading || !selectedFile}
                  className="btn-primary w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {uploading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" /> Subiendo comprobante...
                    </>
                  ) : order.receiptUrl ? (
                    <>
                      <RefreshCw size={15} /> Reemplazar comprobante
                    </>
                  ) : (
                    <>
                      <Upload size={15} /> Enviar comprobante al vendedor
                    </>
                  )}
                </button>
              </form>
            ) : (
              !isCancelled && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium flex items-center gap-2">
                  <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                  <span>Pago confirmado por el vendedor. ¡Gracias por tu compra!</span>
                </div>
              )
            )}

            {/* Opción de cancelar pedido */}
            {canCancel && (
              <div className="pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(true)}
                  className="w-full py-2.5 px-4 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancelar este pedido
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Columna derecha: Detalle de productos y entrega */}
        <div className="lg:col-span-7 space-y-4">
          {/* Datos de entrega */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-3">
            <h2 className="font-heading text-base font-bold text-slate-900 flex items-center gap-2">
              {order.deliveryMethod === "PICKUP" ? (
                <Store size={18} className="text-primary" />
              ) : (
                <Truck size={18} className="text-primary" />
              )}
              {order.deliveryMethod === "PICKUP"
                ? `Recojo en Tienda · ${order.pickupStoreName || "Sede"}`
                : "Envío a Domicilio"}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
              <p>
                <strong>Destinatario:</strong> {order.firstName} {order.lastName}
              </p>
              <p>
                <strong>DNI / RUC:</strong> {order.document}
              </p>
              <p>
                <strong>Teléfono:</strong> {order.phone}
              </p>
              <p>
                <strong>Dirección / Sede:</strong> {order.address}
              </p>
            </div>
          </div>

          {/* Lista de productos (no editable) */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-base font-bold text-slate-900">
                Productos del pedido ({order.items.reduce((s, i) => s + i.quantity, 0)} und.)
              </h2>
              <span className="text-[11px] font-semibold text-slate-400">
                Lista confirmada (no editable)
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <div key={item.id} className="py-3 flex items-center gap-3.5">
                  <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-slate-50 border border-slate-100 shrink-0">
                    <Image
                      src={item.image}
                      alt={item.title}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/productos/${item.slug}`}
                      className="text-xs font-bold text-slate-900 hover:text-primary line-clamp-1"
                    >
                      {item.title}
                    </Link>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      SKU: {item.sku}
                      {item.size ? ` · Talla ${item.size}` : ""}
                      {item.color ? ` · ${item.color}` : ""}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {item.quantity} x {formatPrice(item.price)}
                    </p>
                  </div>
                  <p className="text-sm font-extrabold text-slate-900 shrink-0">
                    {formatPrice(item.price * item.quantity)}
                  </p>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal productos</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Envío</span>
                <span className={order.deliveryMethod === "PICKUP" ? "text-emerald-600 font-bold" : ""}>
                  {order.deliveryMethod === "PICKUP"
                    ? "Gratis"
                    : formatPrice(order.shippingCost)}
                </span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-900">Total a pagar</span>
                <span className="text-2xl font-black text-primary">
                  {formatPrice(order.total)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de confirmación de cancelación */}
      <ConfirmModal
        isOpen={cancelModalOpen}
        onClose={() => !cancelling && setCancelModalOpen(false)}
        onConfirm={handleConfirmCancel}
        loading={cancelling}
        type="danger"
        title="¿Cancelar este pedido?"
        message={`Se cancelará el pedido ${order.code} y se liberará el stock reservado. Luego podrás volver a cargar los productos a tu carrito si deseas modificar tu compra.`}
        confirmText="Sí, cancelar pedido"
        cancelText="No, mantener"
      />
    </div>
  );
}
