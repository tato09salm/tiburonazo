"use client";

import { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  ShoppingBag,
  Minus,
  Plus,
  Trash2,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { formatPrice } from "@/lib/utils";

export function CartDrawer() {
  const router = useRouter();
  const { items, isOpen, closeCart, removeItem, updateQuantity, total, count } = useCart();

  // Cerrar con tecla Escape y bloquear scroll del body mientras está abierto
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCart();
    };
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [isOpen, closeCart]);

  function handleGoToCheckout() {
    closeCart();
    router.push("/checkout");
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeCart}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          {/* Panel Drawer */}
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col"
            role="dialog"
            aria-label="Carrito de compras"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <ShoppingBag size={18} />
                </div>
                <div>
                  <h2 className="font-heading text-base font-extrabold text-slate-900">
                    Tu Carrito
                  </h2>
                  <p className="text-xs text-slate-500">
                    {count} {count === 1 ? "producto" : "productos"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeCart}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                aria-label="Cerrar carrito"
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
                  <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-4">
                    <ShoppingBag size={30} />
                  </div>
                  <p className="font-bold text-slate-800 text-base">Tu carrito está vacío</p>
                  <p className="text-xs text-slate-500 mt-1 mb-6 max-w-[240px]">
                    Explora nuestra tienda y agrega tus productos favoritos para empezar tu pedido.
                  </p>
                  <Link
                    href="/productos"
                    onClick={closeCart}
                    className="btn-primary text-xs font-bold px-6 py-2.5 rounded-xl"
                  >
                    Ver productos
                  </Link>
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={item.variantId}
                    className="flex gap-3.5 p-3 rounded-2xl border border-slate-100 bg-white hover:border-slate-200 shadow-sm transition-colors"
                  >
                    <Link
                      href={`/productos/${item.slug}`}
                      onClick={closeCart}
                      className="relative w-20 h-20 rounded-xl overflow-hidden bg-slate-50 border border-slate-100 shrink-0"
                    >
                      <Image
                        src={item.image || "/placeholder4.png"}
                        alt={item.title}
                        fill
                        className="object-cover"
                      />
                    </Link>

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/productos/${item.slug}`}
                            onClick={closeCart}
                            className="text-xs font-bold text-slate-900 hover:text-primary line-clamp-2 leading-snug"
                          >
                            {item.title}
                          </Link>
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {[item.color, item.size && `Talla ${item.size}`]
                              .filter(Boolean)
                              .join(" · ") || "Estándar"}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item.variantId)}
                          className="p-1 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                          title="Eliminar del carrito"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        <div className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-lg overflow-hidden">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                            className="w-7 h-7 flex items-center justify-center text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
                            aria-label="Disminuir cantidad"
                          >
                            <Minus size={12} />
                          </button>
                          <span className="w-7 text-center text-xs font-bold text-slate-800">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                            disabled={item.quantity >= item.stock}
                            className="w-7 h-7 flex items-center justify-center text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-35 cursor-pointer"
                            aria-label="Aumentar cantidad"
                          >
                            <Plus size={12} />
                          </button>
                        </div>

                        <div className="text-right">
                          <p className="text-sm font-extrabold text-primary">
                            {formatPrice(item.price * item.quantity)}
                          </p>
                          {item.quantity > 1 && (
                            <p className="text-[10px] text-slate-400">
                              {formatPrice(item.price)} c/u
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="p-5 border-t border-slate-100 bg-slate-50/70 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-600">Subtotal</span>
                  <span className="text-xl font-black text-slate-900">
                    {formatPrice(total)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  El costo de envío o recojo gratis en tienda se elige en el siguiente paso.
                </p>

                <button
                  type="button"
                  onClick={handleGoToCheckout}
                  className="btn-primary w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-md shadow-primary/20 cursor-pointer"
                >
                  Ir a comprar <ArrowRight size={16} />
                </button>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={closeCart}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Seguir comprando
                  </button>
                  <Link
                    href="/carrito"
                    onClick={closeCart}
                    className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
                  >
                    Ver carrito completo <ExternalLink size={11} />
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
