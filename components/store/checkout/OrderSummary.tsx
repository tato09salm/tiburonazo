"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Loader2,
  Truck,
  Store,
  PackageCheck,
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
} from "lucide-react";
import { formatPrice } from "@/lib/utils";
import type { ShippingBreakdown, ShippingDeliveryMethod } from "@/lib/shipping-service";

interface OrderSummaryProps {
  items: any[];
  total: number;
  shippingBreakdown: ShippingBreakdown;
  isCalculating: boolean;
  step: number;
  formId: string;
  deliveryMethod: ShippingDeliveryMethod;
  onUpdateQuantity: (variantId: string, quantity: number) => void;
  onRemoveItem: (variantId: string) => void;
}

export const OrderSummary = ({
  items,
  total,
  shippingBreakdown,
  isCalculating,
  step,
  formId,
  deliveryMethod,
  onUpdateQuantity,
  onRemoveItem,
}: OrderSummaryProps) => {
  const effectiveShipping = shippingBreakdown.isQuotePending
    ? 0
    : shippingBreakdown.shippingCost;
  const finalTotal = total + effectiveShipping;
  const totalUnits = items.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <aside className="lg:col-span-1">
      <div className="bg-white p-6 rounded-3xl shadow-xl border border-gray-100 sticky top-16">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="text-lg font-bold text-gray-900">
            Resumen ({totalUnits} {totalUnits === 1 ? "und." : "unds."})
          </h2>
          <Link
            href="/productos"
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary hover:bg-primary/10 px-2.5 py-1.5 rounded-xl transition-colors"
          >
            <ShoppingBag size={13} /> Añadir más
          </Link>
        </div>

        {/* Lista editable de productos */}
        <div className="space-y-3.5 mb-5 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar border-b border-gray-100 pb-4">
          {items.map((item: any) => (
            <div
              key={item.variantId}
              className="flex gap-3 p-2.5 rounded-2xl bg-slate-50/70 border border-slate-100"
            >
              <Link
                href={`/productos/${item.slug || ""}`}
                className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-white border border-gray-100"
              >
                <Image
                  src={item.image || "/placeholder4.png"}
                  alt={item.title}
                  fill
                  className="object-cover"
                />
              </Link>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-900 line-clamp-1">
                      {item.title}
                    </p>
                    {(item.size || item.color) && (
                      <p className="text-[10px] text-gray-500 truncate">
                        {[item.size && `T.${item.size}`, item.color]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.variantId)}
                    className="p-1 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                    title="Eliminar producto"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center bg-white border border-gray-200 rounded-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateQuantity(item.variantId, item.quantity - 1)
                      }
                      className="w-6 h-6 flex items-center justify-center text-gray-500 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
                      aria-label="Disminuir cantidad"
                    >
                      <Minus size={11} />
                    </button>
                    <span className="w-6 text-center text-[11px] font-bold text-gray-800">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateQuantity(item.variantId, item.quantity + 1)
                      }
                      disabled={item.quantity >= item.stock}
                      className="w-6 h-6 flex items-center justify-center text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30 cursor-pointer"
                      aria-label="Aumentar cantidad"
                    >
                      <Plus size={11} />
                    </button>
                  </div>

                  <div className="text-right">
                    <p className="text-xs font-black text-primary">
                      {formatPrice(item.price * item.quantity)}
                    </p>
                    {item.quantity > 1 && (
                      <p className="text-[9px] text-gray-400">
                        {formatPrice(item.price)} c/u
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Desglose Vista Cliente (fiel a la imagen) */}
        <div className="space-y-3 pt-1">
          <div className="flex justify-between text-gray-600 text-sm font-medium">
            <span>Costo producto</span>
            <span className="font-bold text-gray-900">{formatPrice(total)}</span>
          </div>

          {/* Línea de envío: se oculta en Recojo en Tienda y en Agencia Shalom para Mayorista */}
          {shippingBreakdown.showShippingLine && (
            <div className="flex justify-between items-center text-sm">
              <span className="flex items-center gap-1.5 text-gray-600 font-medium">
                {deliveryMethod === "SHIPPING" ? (
                  <Truck size={14} className="text-primary" />
                ) : deliveryMethod === "SHALOM_AGENCY" ? (
                  <PackageCheck size={14} className="text-primary" />
                ) : (
                  <Store size={14} className="text-primary" />
                )}
                {shippingBreakdown.shippingLabel === "ENVÍO A DOMICILIO"
                  ? "Envío a domicilio"
                  : "Envío"}
              </span>

              {isCalculating ? (
                <Loader2 size={14} className="animate-spin text-primary" />
              ) : shippingBreakdown.isQuotePending ? (
                <span className="text-[11px] text-amber-600 font-bold bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">
                  Por confirmar
                </span>
              ) : (
                <span className="font-bold text-gray-900">
                  {formatPrice(shippingBreakdown.shippingCost)}
                </span>
              )}
            </div>
          )}

          {shippingBreakdown.clientNote && (
            <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 leading-relaxed">
              {shippingBreakdown.clientNote}
            </p>
          )}

          <div className="flex justify-between items-center pt-4 mt-2 border-t border-gray-100">
            <div>
              <span className="font-bold text-gray-900">Total</span>
              {shippingBreakdown.isQuotePending && (
                <p className="text-[10px] text-amber-600 font-semibold">
                  + envío por confirmar
                </p>
              )}
            </div>
            <span className="text-3xl font-black text-primary tracking-tighter">
              {formatPrice(finalTotal)}
            </span>
          </div>
        </div>

        {step === 1 && (
          <button
            form={formId}
            type="submit"
            disabled={isCalculating}
            className="btn-primary w-full mt-6 py-4 rounded-2xl flex items-center justify-center gap-3 cursor-pointer"
          >
            Continuar al pago <ArrowRight size={18} />
          </button>
        )}

        <Link
          href="/productos"
          className="mt-3 w-full py-2.5 px-4 rounded-xl border border-gray-200 text-gray-600 hover:text-primary hover:border-primary/40 hover:bg-primary/5 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
        >
          <ShoppingBag size={14} /> Seguir comprando en la tienda
        </Link>
      </div>
    </aside>
  );
};
