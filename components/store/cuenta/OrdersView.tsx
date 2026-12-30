"use client";

import Link from "next/link";
import Image from "next/image";
import type { OrderStatus } from "@prisma/client";
import { formatPrice } from "@/lib/utils";
import {
  CONFIRMED_PURCHASE_STATUSES,
  getDeliveryMethodLabel,
  ORDER_STATUS_META,
} from "@/lib/order-helpers";
import {
  ArrowRight,
  MessageCircle,
  ShoppingCart,
  CheckCircle2,
  Clock,
  Sparkles,
} from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { toast } from "sonner";

export interface AccountOrderItem {
  id: string;
  code: string;
  status: OrderStatus;
  deliveryMethod: "SHIPPING" | "SHALOM_AGENCY" | "PICKUP";
  total: number;
  shippingCost: number;
  pickupStoreName: string | null;
  shalomAgency: string | null;
  saleId: string | null;
  expiresAt: string | null;
  expiredAt: string | null;
  createdAt: string;
  whatsappUrl: string;
  showShippingLine: boolean;
  shippingLabel: string;
  isQuotePending: boolean;
  items: Array<{
    id: string;
    variantId: string;
    productId: string;
    title: string;
    slug: string;
    image: string;
    size: string | null;
    color: string | null;
    price: number;
    quantity: number;
    stock: number;
  }>;
}

interface Props {
  orders: AccountOrderItem[];
}

export function OrdersView({ orders }: Props) {
  const { addItem, openCart } = useCart();

  function handleReloadToCart(order: AccountOrderItem) {
    let added = 0;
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
        added += 1;
      }
    }

    if (added > 0) {
      toast.success("Productos cargados nuevamente en tu carrito.");
      openCart();
    } else {
      toast.error("Estos productos ya no cuentan con stock disponible.");
    }
  }

  if (orders.length === 0) {
    return (
      <div className="card p-12 text-center bg-white border border-gray-100 shadow-sm rounded-3xl">
        <p className="text-4xl mb-3">🛍️</p>
        <p className="text-gray-600 mb-1 font-bold">
          Aún no tienes compras registradas
        </p>
        <p className="text-xs text-gray-400 mb-5">
          Cuando realices un pedido y el vendedor confirme tu pago, aparecerá aquí.
        </p>
        <Link
          href="/productos"
          className="btn-primary inline-block text-xs font-bold px-6 py-2.5 rounded-xl"
        >
          Empezar a comprar
        </Link>
      </div>
    );
  }

  const confirmedOrders = orders.filter((o) =>
    CONFIRMED_PURCHASE_STATUSES.includes(o.status)
  );
  const pendingOrders = orders.filter(
    (o) =>
      o.status === "PENDIENTE_PAGO" ||
      o.status === "PENDIENTE" ||
      o.status === "POR_CONFIRMAR" ||
      o.status === "COMPROBANTE_RECHAZADO"
  );
  const recoveryOrders = orders.filter(
    (o) => o.status === "EXPIRADO" || o.status === "CANCELADO"
  );

  const renderOrderCard = (order: AccountOrderItem) => {
    const statusMeta =
      ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.PENDIENTE;
    const isPending =
      order.status === "PENDIENTE_PAGO" || order.status === "PENDIENTE";
    const isExpiredOrCancelled =
      order.status === "EXPIRADO" || order.status === "CANCELADO";

    return (
      <div
        key={order.id}
        className="card p-5 bg-white border border-gray-100 shadow-sm rounded-3xl hover:shadow-md/50 transition-all space-y-4"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <span className="font-mono text-xs text-gray-700 font-bold">
              {order.code}
            </span>
            <p className="text-xs text-gray-500 mt-0.5">
              {new Date(order.createdAt).toLocaleDateString("es-PE", {
                day: "2-digit",
                month: "long",
                year: "numeric",
              })}
              {" · "}
              {getDeliveryMethodLabel(
                order.deliveryMethod,
                order.pickupStoreName,
                order.shalomAgency
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`px-2.5 py-1 rounded-lg border text-[10px] font-black uppercase tracking-wide ${statusMeta.badgeClass}`}
            >
              {statusMeta.label}
            </span>
            <div className="text-right">
              <span className="font-bold text-primary text-base">
                {formatPrice(order.total)}
              </span>
              {order.isQuotePending && (
                <p className="text-[10px] text-amber-600 font-semibold">
                  + envío por confirmar
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex gap-3 flex-wrap">
          {order.items.map((item) => (
            <Link
              key={item.id}
              href={`/productos/${item.slug || ""}`}
              className="flex items-center gap-2 bg-gray-50/80 rounded-xl p-2 hover:bg-light/40 border border-gray-100 transition-colors"
            >
              <div className="relative w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 border border-white shadow-sm">
                <Image
                  src={item.image}
                  alt={item.title}
                  fill
                  className="object-cover"
                />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-800 line-clamp-1 max-w-[150px]">
                  {item.title}
                </p>
                <p className="text-[10px] font-medium text-gray-400 mt-0.5">
                  {[item.size && `T.${item.size}`, `x${item.quantity}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </Link>
          ))}
        </div>

        <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2 flex-wrap">
          <p className="text-xs text-gray-500">
            {isPending && order.expiresAt
              ? `Stock reservado hasta el ${new Date(
                  order.expiresAt
                ).toLocaleString("es-PE", {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}.`
              : statusMeta.description}
          </p>

          <div className="flex items-center gap-2">
            {isPending && (
              <a
                href={order.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <MessageCircle size={14} /> Abrir WhatsApp
              </a>
            )}

            {isExpiredOrCancelled && (
              <button
                type="button"
                onClick={() => handleReloadToCart(order)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
              >
                <ShoppingCart size={14} /> Volver a cargar al carrito
              </button>
            )}

            <Link
              href={`/pedido/${order.code}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
            >
              Ver detalle <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* 1. Pendientes de confirmación (< 24h) */}
      {pendingOrders.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Clock size={17} className="text-amber-600" />
            <h2 className="font-heading text-base font-extrabold text-gray-900">
              Pendientes de confirmación por WhatsApp ({pendingOrders.length})
            </h2>
          </div>
          <div className="space-y-4">{pendingOrders.map(renderOrderCard)}</div>
        </section>
      )}

      {/* 2. Compras confirmadas (ventas registradas por el vendedor) */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <CheckCircle2 size={17} className="text-emerald-600" />
          <h2 className="font-heading text-base font-extrabold text-gray-900">
            Mis Compras Confirmadas ({confirmedOrders.length})
          </h2>
        </div>

        {confirmedOrders.length > 0 ? (
          <div className="space-y-4">{confirmedOrders.map(renderOrderCard)}</div>
        ) : (
          <div className="p-8 text-center bg-white border border-dashed border-gray-200 rounded-3xl text-xs text-gray-500">
            Aún no tienes compras confirmadas. Cuando el vendedor valide tu pago por WhatsApp, tu compra aparecerá registrada aquí.
          </div>
        )}
      </section>

      {/* 3. Recuperación / Enganche para pedidos expirados (+24h) o cancelados */}
      {recoveryOrders.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles size={17} className="text-primary" />
            <h2 className="font-heading text-base font-extrabold text-gray-900">
              ¿Aún te interesan estos productos? ({recoveryOrders.length})
            </h2>
          </div>
          <div className="space-y-4">{recoveryOrders.map(renderOrderCard)}</div>
        </section>
      )}
    </div>
  );
}
