"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { OrderStatus } from "@prisma/client";
import {
  MessageCircle,
  CheckCircle2,
  XCircle,
  Clock,
  Store,
  Truck,
  PackageCheck,
  ArrowLeft,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/utils";
import {
  CANCELLABLE_BY_CLIENT_STATUSES,
  getDeliveryMethodLabel,
  ORDER_STATUS_META,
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
  deliveryMethod: "SHIPPING" | "SHALOM_AGENCY" | "PICKUP";
  total: number;
  shippingCost: number;
  showShippingLine: boolean;
  shippingLabel: string;
  isQuotePending: boolean;
  isAgencyContraentrega: boolean;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  reference: string | null;
  document: string;
  pickupStoreName: string | null;
  shalomAgency: string | null;
  expiresAt: string | null;
  expiredAt: string | null;
  cancelReason: string | null;
  createdAt: string;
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

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const meta =
    ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.PENDIENTE_PAGO;
  const canCancel = CANCELLABLE_BY_CLIENT_STATUSES.includes(order.status);
  const isCancelled = order.status === "CANCELADO";
  const isExpired = order.status === "EXPIRADO";
  const isInactive = isCancelled || isExpired;

  const subtotal = order.items.reduce(
    (sum, i) => sum + i.price * i.quantity,
    0
  );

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
      toast.error("Estos productos ya no cuentan con stock disponible.");
    }
  }

  const currentStepIndex =
    order.status === "PENDIENTE_PAGO" ||
    order.status === "PENDIENTE" ||
    order.status === "POR_CONFIRMAR"
      ? 1
      : order.status === "PAGADO"
      ? 2
      : order.status === "ENVIADO" || order.status === "ENTREGADO"
      ? 3
      : 0;

  const DeliveryIcon =
    order.deliveryMethod === "PICKUP"
      ? Store
      : order.deliveryMethod === "SHALOM_AGENCY"
      ? PackageCheck
      : Truck;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Navegación */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link
          href="/cuenta?tab=pedidos"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-primary"
        >
          <ArrowLeft size={15} /> Volver a Mis Compras
        </Link>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold ${meta.badgeClass}`}
        >
          {meta.label}
        </span>
      </div>

      {/* Banner de pedido recién creado */}
      {justCreated && !isInactive && order.status === "PENDIENTE_PAGO" && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
              ¡Pedido {order.code} registrado!
            </h2>
            <p className="text-xs text-emerald-800 leading-relaxed">
              Si WhatsApp no se abrió automáticamente, pulsa el botón verde para enviar tu pedido. Cuando el vendedor confirme tu pago, tu compra aparecerá registrada en tu perfil.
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
          </div>
        </div>

        {/* Barra de progreso simple (3 pasos, sin subida de recibo) */}
        {!isInactive && (
          <div className="grid grid-cols-3 gap-3 pt-1">
            {[
              { step: 1, label: "Enviado por WhatsApp" },
              { step: 2, label: "Compra confirmada" },
              {
                step: 3,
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

        {/* Aviso de reserva de 24 horas */}
        {order.status === "PENDIENTE_PAGO" && order.expiresAt && (
          <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
            <Clock size={15} className="shrink-0 text-amber-600" />
            <span>
              Tu stock está reservado hasta el{" "}
              <strong>
                {new Date(order.expiresAt).toLocaleString("es-PE", {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </strong>
              . Si no se confirma el pago dentro de las 24 horas, el stock se liberará automáticamente.
            </span>
          </div>
        )}

        {/* Banner de enganche / recuperación si expiró (+24h) */}
        {isExpired && (
          <div className="rounded-2xl bg-sky-50 border border-sky-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-xs text-sky-950">
              <p className="font-bold text-sm flex items-center gap-2">
                <Sparkles size={18} className="text-primary" /> ¿Aún deseas estos productos?
              </p>
              <p>
                Tu reserva de 24 horas venció sin registro de pago y el stock fue liberado. Puedes recargar estos productos a tu carrito en 1 clic o escribirnos por WhatsApp.
              </p>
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

        {/* Estado cancelado + botón para recargar al carrito */}
        {isCancelled && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-xs text-red-900">
              <p className="font-bold text-sm flex items-center gap-2">
                <XCircle size={18} className="text-red-600" /> Pedido cancelado
              </p>
              <p>
                {order.cancelReason ||
                  "Este pedido fue cancelado y su stock fue liberado."}
              </p>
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

      {/* Grid principal: Estado/Entrega + Detalle de productos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna izquierda: Entrega y acciones */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-4">
            <h2 className="font-heading text-base font-bold text-slate-900 flex items-center gap-2">
              <DeliveryIcon size={18} className="text-primary" />
              {getDeliveryMethodLabel(
                order.deliveryMethod,
                order.pickupStoreName,
                order.shalomAgency
              )}
            </h2>

            <div className="space-y-2 text-xs text-slate-600">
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
                <strong>Ubicación / Sede:</strong> {order.address}
              </p>
            </div>

            {order.status === "PAGADO" ||
            order.status === "ENVIADO" ||
            order.status === "ENTREGADO" ? (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium flex items-center gap-2">
                <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                <span>
                  Compra confirmada por el vendedor. ¡Gracias por tu preferencia!
                </span>
              </div>
            ) : (
              !isInactive && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-600 leading-relaxed">
                  Coordina el pago directamente por WhatsApp con el vendedor. Una vez registrado, este pedido aparecerá como <strong>Compra confirmada</strong>.
                </div>
              )
            )}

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

        {/* Columna derecha: Lista de productos y costos (Vista Cliente) */}
        <div className="lg:col-span-7">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-base font-bold text-slate-900">
                Productos del pedido (
                {order.items.reduce((s, i) => s + i.quantity, 0)} und.)
              </h2>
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
                      {[
                        item.size && `Talla ${item.size}`,
                        item.color,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Estándar"}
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
                <span>Costo productos</span>
                <span>{formatPrice(subtotal)}</span>
              </div>

              {order.showShippingLine && (
                <div className="flex justify-between text-slate-500">
                  <span>
                    {order.shippingLabel === "ENVÍO A DOMICILIO"
                      ? "Envío a domicilio"
                      : "Envío"}
                  </span>
                  {order.isQuotePending ? (
                    <span className="text-amber-600 font-bold text-xs">
                      Por confirmar
                    </span>
                  ) : (
                    <span>{formatPrice(order.shippingCost)}</span>
                  )}
                </div>
              )}

              <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                <div>
                  <span className="font-bold text-slate-900">Total</span>
                  {order.isQuotePending && (
                    <p className="text-[10px] text-amber-600 font-semibold">
                      + envío por confirmar
                    </p>
                  )}
                </div>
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
