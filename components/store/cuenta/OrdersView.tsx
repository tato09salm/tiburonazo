import Link from "next/link";
import Image from "next/image";
import type { OrderStatus } from "@prisma/client";
import { formatPrice } from "@/lib/utils";
import { ORDER_STATUS_META } from "@/lib/order-helpers";
import { Upload, ArrowRight } from "lucide-react";

interface Props {
  orders: any[];
}

export function OrdersView({ orders }: Props) {
  if (orders.length === 0) {
    return (
      <div className="card p-12 text-center bg-white border border-gray-100 shadow-sm rounded-3xl">
        <p className="text-4xl mb-3">📦</p>
        <p className="text-gray-500 mb-4 font-medium">
          Aún no tienes pedidos registrados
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

  return (
    <div className="space-y-4">
      {orders.map((order) => {
        const statusMeta =
          ORDER_STATUS_META[order.status as OrderStatus] ??
          ORDER_STATUS_META.PENDIENTE;
        const needsReceipt =
          order.status === "PENDIENTE_PAGO" ||
          order.status === "COMPROBANTE_RECHAZADO";

        return (
          <div
            key={order.id}
            className="card p-5 bg-white border border-gray-100 shadow-sm rounded-3xl hover:shadow-md/50 transition-all space-y-4"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <span className="font-mono text-xs text-gray-500 font-bold">
                  {order.code}
                </span>
                <p className="text-xs text-gray-500 mt-0.5">
                  {new Date(order.createdAt).toLocaleDateString("es-PE", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  })}
                  {" · "}
                  {order.deliveryMethod === "PICKUP"
                    ? `Recojo en ${order.pickupStoreName || "Tienda"}`
                    : "Envío a Domicilio"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`px-2.5 py-1 rounded-lg border text-[10px] font-black uppercase tracking-wide ${statusMeta.badgeClass}`}
                >
                  {statusMeta.label}
                </span>
                <span className="font-bold text-primary text-base">
                  {formatPrice(order.total)}
                </span>
              </div>
            </div>

            <div className="flex gap-3 flex-wrap">
              {order.items.map((item: any) => (
                <Link
                  key={item.id}
                  href={`/productos/${item.variant.product.slug || ""}`}
                  className="flex items-center gap-2 bg-gray-50/80 rounded-xl p-2 hover:bg-light/40 border border-gray-100 transition-colors"
                >
                  {item.variant.product.images[0] && (
                    <div className="relative w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 border border-white shadow-sm">
                      <Image
                        src={item.variant.product.images[0].url}
                        alt={item.variant.product.title}
                        fill
                        className="object-cover"
                      />
                    </div>
                  )}
                  <div>
                    <p className="text-xs font-bold text-gray-800 line-clamp-1 max-w-[140px]">
                      {item.variant.product.title}
                    </p>
                    <p className="text-[10px] font-medium text-gray-400 mt-0.5">
                      {[
                        item.variant.size?.label && `T.${item.variant.size.label}`,
                        `x${item.quantity}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </Link>
              ))}
            </div>

            <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2 flex-wrap">
              <p className="text-xs text-gray-500">{statusMeta.description}</p>
              <Link
                href={`/pedido/${order.code}`}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  needsReceipt
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                    : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                }`}
              >
                {needsReceipt ? (
                  <>
                    <Upload size={14} /> Subir comprobante
                  </>
                ) : (
                  <>
                    Ver pedido <ArrowRight size={14} />
                  </>
                )}
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
