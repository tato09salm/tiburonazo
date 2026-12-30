"use client";

import { useState } from "react";
import {
  ChevronLeft,
  CheckCircle,
  XCircle,
  Loader2,
  MessageCircle,
  Store,
  Truck,
  PackageCheck,
  ShieldAlert,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { cn, formatPrice } from "@/lib/utils";
import { createOrder, createWhatsAppOrder } from "@/actions/order.actions";
import { useRouter } from "next/navigation";
import { useCart } from "@/hooks/useCart";
import { YapeForm } from "./YapeForm";
import { CardPaymentForm } from "./CardPaymentForm";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import {
  ENABLE_ONLINE_PAYMENT_GATEWAY,
  ORDER_RESERVATION_HOURS,
} from "@/lib/constants";
import type { ShippingBreakdown } from "@/lib/shipping-service";
import { toast } from "sonner";

export const PaymentSection = ({
  formData,
  ubigeo,
  paymentMethod,
  setPaymentMethod,
  onBack,
  total,
  shippingBreakdown,
  items,
}: {
  formData: any;
  ubigeo?: string;
  paymentMethod: string;
  setPaymentMethod: (m: string) => void;
  onBack: () => void;
  total: number;
  shippingBreakdown: ShippingBreakdown;
  items: any[];
}) => {
  const [openAccordion, setOpenAccordion] = useState<"CARD" | "YAPE" | null>(
    null
  );
  const [paymentResult, setPaymentResult] = useState<{
    status: string;
    id?: string;
    error?: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [isCardValid, setIsCardValid] = useState(false);
  const [isYapeValid, setIsYapeValid] = useState(false);

  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [waLoading, setWaLoading] = useState(false);
  const [waError, setWaError] = useState("");

  const router = useRouter();
  const { clearCart } = useCart();
  const shippingCost = shippingBreakdown.isQuotePending
    ? 0
    : shippingBreakdown.shippingCost;
  const finalTotal = total + shippingCost;

  const isFormValid =
    openAccordion === "CARD"
      ? isCardValid
      : openAccordion === "YAPE"
      ? isYapeValid
      : false;

  const handlePaymentResult = async (result: {
    status: string;
    id?: string;
    error?: string;
  }) => {
    setPaymentResult(result);

    if (
      (result.status === "approved" || result.status === "processed") &&
      result.id
    ) {
      try {
        await createOrder({
          ...formData,
          ubigeo: ubigeo || formData?.ubigeo || "130101",
          paymentMethod: openAccordion === "YAPE" ? "YAPE" : "MERCADO_PAGO",
          mercadopagoPaymentId: result.id,
          shippingCost,
          total: finalTotal,
          items: items.map((i: any) => ({
            variantId: i.variantId,
            quantity: i.quantity,
            price: i.price,
          })),
        });
        clearCart();
      } catch (error) {
        console.error("Error creating order:", error);
        setPaymentResult({
          status: "error",
          error: "Error al crear la orden. El pago fue procesado.",
        });
      }
    }
  };

  const toggleAccordion = (method: "CARD" | "YAPE") => {
    if (openAccordion === method) {
      setOpenAccordion(null);
    } else {
      setOpenAccordion(method);
      setPaymentMethod(method);
    }
  };

  const handleGlobalSubmit = () => {
    if (!openAccordion) return;
    setLoading(true);
    if (openAccordion === "CARD") {
      const cardForm = document.getElementById(
        "form-checkout"
      ) as HTMLFormElement;
      if (cardForm) {
        cardForm.requestSubmit();
      }
    } else {
      const yapeBtn = document.getElementById("trigger-yape-submit");
      if (yapeBtn) yapeBtn.click();
    }
    setTimeout(() => setLoading(false), 2000);
  };

  async function handleConfirmWhatsAppPurchase() {
    if (!formData) return;
    setWaLoading(true);
    setWaError("");

    // Abrimos pestaña en el contexto síncrono del clic para evitar bloqueo de popups en móviles/Safari
    const waWindow = window.open("about:blank", "_blank");

    try {
      const res = await createWhatsAppOrder({
        deliveryMethod: formData.deliveryMethod,
        firstName: formData.firstName,
        lastName: formData.lastName,
        phone: formData.phone,
        address: formData.address,
        reference: formData.reference,
        ubigeo: ubigeo || formData.ubigeo || "130101",
        document: formData.document,
        pickupStoreId: formData.pickupStoreId,
        shalomAgency: formData.shalomAgency,
        items: items.map((i: any) => ({
          variantId: i.variantId,
          quantity: i.quantity,
        })),
      });

      if (waWindow && !waWindow.closed) {
        waWindow.location.href = res.whatsappUrl;
      }

      clearCart();
      setConfirmModalOpen(false);
      toast.success(
        `Pedido ${res.code} registrado. Envía el mensaje por WhatsApp para coordinar el pago.`
      );
      router.push(`/pedido/${res.code}?created=1`);
    } catch (err: any) {
      if (waWindow && !waWindow.closed) {
        waWindow.close();
      }
      const msg =
        err?.message || "No se pudo generar el pedido. Intenta nuevamente.";
      setWaError(msg);
      toast.error(msg);
      setConfirmModalOpen(false);
    } finally {
      setWaLoading(false);
    }
  }

  if (paymentResult) {
    return (
      <div className="space-y-6 animate-in fade-in">
        <div className="bg-white p-8 rounded-2xl border shadow-sm text-center">
          {paymentResult.status === "approved" ||
          paymentResult.status === "processed" ? (
            <>
              <CheckCircle className="mx-auto text-green-500 mb-4" size={64} />
              <h2 className="text-xl font-bold text-gray-900 mb-2">
                ¡Pago Aprobado!
              </h2>
              <p className="text-gray-500 mb-6">
                Tu pago ha sido procesado exitosamente. Tu orden ha sido creada.
              </p>
              {paymentResult.id && (
                <p className="text-xs text-gray-400 mb-6">
                  ID de transacción: {paymentResult.id}
                </p>
              )}
              <button
                onClick={() => router.push("/cuenta?tab=pedidos&success=1")}
                className="btn-primary w-full py-4 rounded-2xl font-bold"
              >
                Ver mi orden
              </button>
            </>
          ) : (
            <>
              <XCircle className="mx-auto text-red-500 mb-4" size={64} />
              <h2 className="text-xl font-bold text-gray-900 mb-2">
                Pago No Completado
              </h2>
              <p className="text-gray-500 mb-4">
                {paymentResult.error ||
                  "El pago no pudo ser procesado. Por favor, intenta con otro método."}
              </p>
              <div className="space-y-3">
                <button
                  onClick={() => setPaymentResult(null)}
                  className="btn-primary w-full py-4 rounded-2xl font-bold"
                >
                  Intentar nuevamente
                </button>
                <button
                  onClick={() => router.push("/carrito")}
                  className="w-full py-3 text-sm font-medium text-gray-500 hover:text-gray-700"
                >
                  Volver al carrito
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  const DeliveryIcon =
    formData?.deliveryMethod === "PICKUP"
      ? Store
      : formData?.deliveryMethod === "SHALOM_AGENCY"
      ? PackageCheck
      : Truck;

  const deliveryHeading =
    formData?.deliveryMethod === "PICKUP"
      ? `Recojo en Tienda · ${formData.pickupStoreName || "Sede"}`
      : formData?.deliveryMethod === "SHALOM_AGENCY"
      ? `Recojo en Agencia Shalom · ${formData.shalomAgency || ""}`
      : "Envío a Domicilio";

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-primary transition-colors cursor-pointer"
      >
        <ChevronLeft size={18} /> Editar datos de entrega
      </button>

      {/* Resumen compacto de entrega elegida */}
      {formData && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <DeliveryIcon size={20} />
          </div>
          <div className="text-xs space-y-1 min-w-0">
            <p className="font-extrabold uppercase tracking-wider text-gray-900">
              {deliveryHeading}
            </p>
            <p className="text-gray-600">
              <strong>
                {formData.firstName} {formData.lastName}
              </strong>{" "}
              · Doc: {formData.document} · Tel: {formData.phone}
            </p>
            <p className="text-gray-500 truncate">{formData.address}</p>
          </div>
        </div>
      )}

      {/* Canal principal: Cierre de venta por WhatsApp (sin subir comprobante) */}
      <div className="bg-white rounded-3xl border border-emerald-200 shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-5 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <MessageCircle size={24} />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black tracking-tight">
                Finalizar compra por WhatsApp
              </h2>
              <p className="text-xs text-emerald-50/90 mt-0.5">
                Coordina tu pago directamente con nuestro equipo
              </p>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full bg-white/20 text-[11px] font-bold uppercase tracking-wider">
            Canal oficial
          </span>
        </div>

        <div className="p-6 space-y-5">
          {/* Pasos simples para el cliente */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs">
                <MessageCircle size={15} />
              </div>
              <p className="text-xs font-bold text-slate-900">
                1. Envías tu pedido por WhatsApp
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Se abrirá WhatsApp con el código y detalle de tu pedido.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs">
                <CheckCircle2 size={15} />
              </div>
              <p className="text-xs font-bold text-slate-900">
                2. El vendedor registra tu compra
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Coordinas el pago directamente por WhatsApp (Yape, Plin o transferencia). Al registrarse, tu compra aparecerá confirmada en tu perfil.
              </p>
            </div>
          </div>

          {/* Aviso de reserva de 24 horas */}
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-950 flex items-center gap-2">
            <Clock size={15} className="shrink-0 text-amber-700" />
            <span>
              Tu stock quedará reservado durante <strong>{ORDER_RESERVATION_HOURS} horas</strong> mientras se confirma tu pago.
            </span>
          </div>

          {waError && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-700 flex items-center gap-2">
              <ShieldAlert size={16} className="shrink-0" />
              <span>{waError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setConfirmModalOpen(true)}
            disabled={waLoading}
            className="w-full py-4 px-6 rounded-2xl font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 transition-all flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-600/20 text-sm sm:text-base cursor-pointer disabled:opacity-60"
          >
            <MessageCircle size={20} />
            Comprar por WhatsApp · {formatPrice(finalTotal)}
            {shippingBreakdown.isQuotePending ? " (+ envío)" : ""}
          </button>
        </div>
      </div>

      {/* Pasarela online (Mercado Pago / Culqi) oculta mediante Feature Flag sin eliminar código */}
      {ENABLE_ONLINE_PAYMENT_GATEWAY && (
        <div className="space-y-4 pt-2">
          <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-wide uppercase mb-3">
            OTROS MÉTODOS DE PAGO ONLINE
          </h2>

          <div
            className={cn(
              "bg-white rounded-xl transition-all overflow-hidden border",
              openAccordion === "CARD"
                ? "border-primary ring-1 ring-primary"
                : "border-gray-200"
            )}
          >
            <button
              type="button"
              onClick={() => toggleAccordion("CARD")}
              className="w-full flex items-center justify-between p-5 bg-white text-left cursor-pointer"
            >
              <span className="font-bold text-sm sm:text-base text-gray-800 tracking-wide uppercase">
                TARJETA DE CRÉDITO / DÉBITO
              </span>
              <div className="flex items-center gap-1.5 bg-gray-50 px-2 py-1 rounded-md border border-gray-100">
                <span className="text-[10px] font-black italic text-[#1A1F71] tracking-tighter">
                  VISA
                </span>
                <div className="flex -space-x-1 items-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#EB001B]"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-[#F79E1B]/80"></div>
                </div>
                <span className="text-[9px] font-extrabold text-[#006FCF] bg-[#006FCF]/10 px-1 rounded">
                  AMEX
                </span>
              </div>
            </button>

            {openAccordion === "CARD" && (
              <div className="px-5 pb-6 bg-white animate-in fade-in duration-150">
                <p className="text-xs text-gray-500 mb-4 bg-gray-50 p-3 rounded-lg border border-gray-100">
                  Es posible que se abra la ventana del sistema 3D Secure de tu banco para verificar tus datos.
                </p>
                <CardPaymentForm
                  total={finalTotal}
                  onPaymentResult={handlePaymentResult}
                  onBack={onBack}
                  onValidityChange={setIsCardValid}
                />
              </div>
            )}
          </div>

          <div
            className={cn(
              "bg-white rounded-xl transition-all overflow-hidden border",
              openAccordion === "YAPE"
                ? "border-primary ring-1 ring-primary"
                : "border-gray-200"
            )}
          >
            <button
              type="button"
              onClick={() => toggleAccordion("YAPE")}
              className="w-full flex items-center justify-between p-5 bg-white text-left cursor-pointer"
            >
              <span className="font-bold text-sm sm:text-base text-gray-800 tracking-wide uppercase">
                YAPE
              </span>
              <div className="bg-[#742284] text-white px-2.5 py-0.5 rounded-md font-extrabold text-[11px] tracking-wide">
                yape
              </div>
            </button>

            {openAccordion === "YAPE" && (
              <div className="px-5 pb-6 bg-white animate-in fade-in duration-150">
                <YapeForm
                  total={finalTotal}
                  onPaymentResult={handlePaymentResult}
                  onBack={onBack}
                  onValidityChange={setIsYapeValid}
                />
              </div>
            )}
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleGlobalSubmit}
              disabled={loading || !isFormValid}
              className="w-full sm:w-1/4 py-3.5 rounded-xl font-bold text-white bg-primary hover:bg-primary-dark disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 shadow-md shadow-primary/20 text-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={18} />
                  Procesando...
                </>
              ) : (
                "Hacer pedido"
              )}
            </button>
          </div>
        </div>
      )}

      {/* Modal de confirmación antes de abrir WhatsApp */}
      <ConfirmModal
        isOpen={confirmModalOpen}
        onClose={() => !waLoading && setConfirmModalOpen(false)}
        onConfirm={handleConfirmWhatsAppPurchase}
        loading={waLoading}
        type="warning"
        title="¿Confirmar y enviar pedido por WhatsApp?"
        message={`Se registrará tu reserva por ${ORDER_RESERVATION_HOURS} horas (${formatPrice(
          finalTotal
        )}${
          shippingBreakdown.isQuotePending ? " + envío por confirmar" : ""
        }) y se abrirá WhatsApp con tu código y lista de productos.`}
        confirmText="Sí, abrir WhatsApp"
        cancelText="Revisar pedido"
      />
    </div>
  );
};
