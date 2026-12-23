"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ShoppingBag,
  Handshake,
  CheckCircle2,
  ShieldCheck,
  MailCheck,
  ArrowLeft,
  Info,
  Loader2,
  BadgeCheck,
} from "lucide-react";
import {
  cancelGoogleOnboarding,
  completeGoogleOnboarding,
} from "@/actions/auth.actions";
import type { GoogleOnboardingPayload } from "@/lib/signed-token";

interface Props {
  googleData: GoogleOnboardingPayload;
}

export function CompleteGoogleRegistration({ googleData }: Props) {
  const router = useRouter();
  const [clientType, setClientType] = useState<"MINORISTA" | "MAYORISTA" | null>(null);
  const [firstName, setFirstName] = useState(googleData.firstName || "");
  const [lastName, setLastName] = useState(googleData.lastName || "");
  const [phone, setPhone] = useState("");
  const [document, setDocument] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [city, setCity] = useState("");
  const [message, setMessage] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submittedWholesale, setSubmittedWholesale] = useState<{
    emailSent: boolean;
    companyEmail: string;
  } | null>(null);

  async function handleCancel() {
    await cancelGoogleOnboarding();
    router.push("/registro");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clientType) {
      setError("Por favor selecciona si deseas registrarte como Cliente Minorista o Cliente Mayorista.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const payload =
        clientType === "MINORISTA"
          ? {
              clientType: "MINORISTA" as const,
              firstName,
              lastName,
              phone,
            }
          : {
              clientType: "MAYORISTA" as const,
              firstName,
              lastName,
              phone,
              document,
              businessName,
              city,
              message,
              acceptTerms: acceptTerms as true,
            };

      const res = await completeGoogleOnboarding(payload);

      if ("error" in res && res.error) {
        setError(res.error);
        return;
      }

      if (res.clientType === "MINORISTA" && "loginToken" in res && res.loginToken) {
        const signInRes = await signIn("credentials", {
          onboardingToken: res.loginToken,
          redirect: false,
        });

        if (signInRes?.error) {
          router.push("/login");
          return;
        }
        window.location.href = "/";
        return;
      }

      if (res.clientType === "MAYORISTA") {
        setSubmittedWholesale({
          emailSent: !!res.emailSent,
          companyEmail: "companyEmail" in res ? res.companyEmail || "" : "",
        });
      }
    } catch {
      setError("No se pudo completar tu registro. Intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="h-screen w-full bg-bg text-slate-800 overflow-y-auto py-8 px-4">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-100 shadow-lg p-6 sm:p-8">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5 mb-6">
          <Link href="/" className="inline-flex items-center gap-2">
            <Image
              src="/logo.png"
              alt="Tiburonazo Logo"
              width={140}
              height={40}
              className="object-contain"
              priority
            />
          </Link>
          {!submittedWholesale && (
            <button
              type="button"
              onClick={handleCancel}
              className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium cursor-pointer"
            >
              <ArrowLeft size={14} /> Usar otra cuenta
            </button>
          )}
        </div>

        {submittedWholesale ? (
          <div className="text-center space-y-5 py-6 max-w-md mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
              <MailCheck size={36} />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-slate-900 font-heading">
                ¡Solicitud de Socio Mayorista enviada!
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Hemos registrado tu solicitud con el correo <strong>{googleData.email}</strong> para unirte como <strong>Cliente Mayorista (Socio de la marca)</strong> bajo contrato de distribución.
              </p>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-left text-xs text-amber-950 space-y-2 leading-relaxed">
              <p className="font-bold flex items-center gap-1.5 text-amber-900">
                <Info size={14} /> Confirmación de tu cuenta mayorista
              </p>
              <p>
                <strong>Se te enviará un correo electrónico lo más pronto posible</strong> una vez que el administrador revise y habilite tu cuenta de Cliente Mayorista.
              </p>
              <p>
                Si no recibes el correo o deseas confirmar la creación de tu usuario, por favor solicita más información escribiendo a{" "}
                {submittedWholesale.companyEmail ? (
                  <a
                    href={`mailto:${submittedWholesale.companyEmail}?subject=Confirmaci%C3%B3n%20de%20cuenta%20mayorista`}
                    className="font-bold text-teal-700 underline hover:text-teal-900 break-all"
                  >
                    {submittedWholesale.companyEmail}
                  </a>
                ) : (
                  <strong>nuestro correo de atención de la empresa</strong>
                )}
                .
              </p>
              {!submittedWholesale.emailSent && (
                <p className="text-amber-700 pt-1">
                  Tu solicitud ya fue guardada correctamente en el panel del administrador.
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link
                href="/"
                className="flex-1 bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition-colors"
              >
                Volver a la tienda
              </Link>
              <Link
                href="/login"
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 px-4 rounded-xl text-sm transition-colors"
              >
                Ir a iniciar sesión
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 font-heading">
                Completa tu registro
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Cargamos tus datos desde Google. Elige qué tipo de cliente deseas ser en Tiburonazo.
              </p>
            </div>

            {/* Datos verificados de Google */}
            <div className="flex items-center gap-3.5 p-4 rounded-xl bg-slate-50 border border-slate-200">
              {googleData.image ? (
                <img
                  src={googleData.image}
                  alt="Avatar Google"
                  className="w-12 h-12 rounded-full object-cover border border-white shadow-sm"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-primary/15 text-primary font-bold flex items-center justify-center text-lg">
                  {(firstName[0] || googleData.email[0] || "U").toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                  <BadgeCheck size={14} /> Cuenta verificada con Google
                </p>
                <p className="text-sm font-bold text-slate-900 truncate">{googleData.email}</p>
              </div>
            </div>

            {/* Nombres precargados */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombres *
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Apellidos
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            {/* Paso clave: Elegir tipo de cliente */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Selecciona tu tipo de cuenta *
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setClientType("MINORISTA");
                    setError("");
                  }}
                  className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    clientType === "MINORISTA"
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        clientType === "MINORISTA"
                          ? "bg-primary text-white"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <ShoppingBag size={20} />
                    </div>
                    {clientType === "MINORISTA" && (
                      <CheckCircle2 size={20} className="text-primary" />
                    )}
                  </div>
                  <h2 className="font-bold text-slate-900 text-base">Cliente Minorista</h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Activa tu cuenta al instante y compra con nuestras ofertas y descuentos por producto.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setClientType("MAYORISTA");
                    setError("");
                  }}
                  className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    clientType === "MAYORISTA"
                      ? "border-teal-600 bg-teal-50/50 shadow-sm"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        clientType === "MAYORISTA"
                          ? "bg-teal-600 text-white"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Handshake size={20} />
                    </div>
                    {clientType === "MAYORISTA" && (
                      <CheckCircle2 size={20} className="text-teal-600" />
                    )}
                  </div>
                  <h2 className="font-bold text-slate-900 text-base">
                    Cliente Mayorista (Socio)
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Para personas o empresas distribuidoras con descuento general mayorista y contrato de distribución.
                  </p>
                </button>
              </div>
            </div>

            {/* Formulario condicional: Minorista */}
            {clientType === "MINORISTA" && (
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Teléfono / WhatsApp (opcional)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    placeholder="999 999 999"
                  />
                </div>
              </div>
            )}

            {/* Formulario condicional: Mayorista */}
            {clientType === "MAYORISTA" && (
              <div className="bg-teal-50/50 rounded-2xl p-4 sm:p-5 border border-teal-200 space-y-4">
                <div className="bg-white rounded-xl p-3.5 border border-teal-100 text-xs text-slate-700 space-y-1.5 leading-relaxed">
                  <p className="font-bold text-teal-800 flex items-center gap-1.5">
                    <Info size={14} /> Solicitud de Socio de la Marca (Contrato de Distribución)
                  </p>
                  <p>
                    Los clientes mayoristas operan como <strong>socios distribuidores</strong> con descuento general en todos los productos y modalidad de pago al vender los productos adquiridos al por mayor.
                  </p>
                  <p className="text-slate-500">
                    Al enviar este formulario se enviará un correo formal a Tiburonazo y el administrador habilitará tu cuenta tras validar tu solicitud.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      DNI o RUC *
                    </label>
                    <input
                      type="text"
                      value={document}
                      onChange={(e) => setDocument(e.target.value)}
                      required
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
                      placeholder="Ej: 20123456789"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Teléfono / WhatsApp *
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
                      placeholder="Ej: 943 679 570"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Empresa o nombre comercial
                    </label>
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
                      placeholder="Opcional si eres persona natural"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Ciudad / Región
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
                      placeholder="Ej: Trujillo, La Libertad"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cuéntanos brevemente sobre tu negocio o canal de venta (opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600 resize-none"
                    placeholder="Ej: Academia de natación, tienda deportiva, ventas por catálogo..."
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span>
                    Confirmo que deseo solicitar mi registro como <strong>Socio Mayorista</strong> bajo contrato de distribución y entiendo que mi cuenta permanecerá deshabilitada hasta que el administrador la apruebe.
                  </span>
                </label>
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 text-xs p-3 rounded-xl flex items-center gap-2">
                <ShieldCheck size={16} className="shrink-0 text-red-500" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !clientType}
              className={`w-full font-semibold py-3 px-4 rounded-xl transition-all text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                clientType === "MAYORISTA"
                  ? "bg-teal-600 hover:bg-teal-700 text-white shadow-teal-600/20"
                  : "bg-primary hover:bg-primary-dark text-white shadow-primary/20"
              }`}
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Procesando...
                </>
              ) : clientType === "MAYORISTA" ? (
                "Enviar solicitud para ser Socio Mayorista"
              ) : clientType === "MINORISTA" ? (
                "Completar registro como Cliente Minorista"
              ) : (
                "Selecciona un tipo de cliente para continuar"
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
