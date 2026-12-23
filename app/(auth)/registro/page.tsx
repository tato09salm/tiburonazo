"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ShieldCheck,
  Quote,
  ShoppingBag,
  Handshake,
  CheckCircle2,
  MailCheck,
  Info,
} from "lucide-react";
import { loginWithGoogle, registerClientWithPassword } from "@/actions/auth.actions";

export default function RegisterPage() {
  const router = useRouter();
  const [clientType, setClientType] = useState<"MINORISTA" | "MAYORISTA">("MINORISTA");
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirm: "",
    document: "",
    phone: "",
    businessName: "",
    city: "",
    message: "",
    acceptTerms: false,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [wholesaleSubmitted, setWholesaleSubmitted] = useState<{
    emailSent: boolean;
    companyEmail: string;
  } | null>(null);

  const update = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({
      ...f,
      [k]: k === "email" ? e.target.value.toLowerCase() : e.target.value,
    }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirm) {
      setError("Las contraseñas no coinciden");
      return;
    }
    if (form.password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres");
      return;
    }
    if (clientType === "MAYORISTA" && !form.acceptTerms) {
      setError("Debes aceptar las condiciones para solicitar ser Socio Mayorista");
      return;
    }

    setLoading(true);
    try {
      const payload =
        clientType === "MINORISTA"
          ? {
              clientType: "MINORISTA" as const,
              firstName: form.firstName,
              lastName: form.lastName,
              email: form.email,
              password: form.password,
            }
          : {
              clientType: "MAYORISTA" as const,
              firstName: form.firstName,
              lastName: form.lastName,
              email: form.email,
              password: form.password,
              document: form.document,
              phone: form.phone,
              businessName: form.businessName,
              city: form.city,
              message: form.message,
              acceptTerms: true as const,
            };

      const res = await registerClientWithPassword(payload);
      if ("error" in res && res.error) {
        setError(res.error);
        return;
      }

      if (res.clientType === "MAYORISTA") {
        setWholesaleSubmitted({
          emailSent: !!res.emailSent,
          companyEmail: "companyEmail" in res ? res.companyEmail || "" : "",
        });
        return;
      }

      await signIn("credentials", {
        email: form.email,
        password: form.password,
        redirect: false,
      });
      router.push("/");
      router.refresh();
    } catch {
      setError("Ocurrió un error al crear tu cuenta. Intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="h-screen w-full bg-bg text-slate-800 flex overflow-hidden">
      <div className="w-full h-full grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left Form Column */}
        <div className="lg:col-span-6 xl:col-span-5 bg-white p-6 sm:p-8 lg:p-10 flex flex-col justify-between border-r border-slate-100 shadow-sm overflow-y-auto">
          <div className="w-full max-w-md mx-auto my-auto py-2">
            {/* Logo */}
            <div className="mb-5">
              <Link href="/" className="inline-flex items-center gap-2">
                <Image
                  src="/logo.png"
                  alt="Tiburonazo Logo"
                  width={150}
                  height={44}
                  className="object-contain"
                  priority
                />
              </Link>
            </div>

            {wholesaleSubmitted ? (
              <div className="space-y-5 py-4">
                <div className="w-16 h-16 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
                  <MailCheck size={34} />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 font-heading">
                    ¡Solicitud enviada con éxito!
                  </h1>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    Hemos enviado tu solicitud para convertirte en{" "}
                    <strong>Cliente Mayorista (Socio de la marca)</strong> al equipo de Tiburonazo.
                  </p>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-950 space-y-2 leading-relaxed">
                  <p className="font-bold flex items-center gap-1.5 text-amber-900">
                    <Info size={14} /> Confirmación de tu cuenta mayorista
                  </p>
                  <p>
                    <strong>Se te enviará un correo electrónico lo más pronto posible</strong> una vez que el administrador revise y habilite tu cuenta de Cliente Mayorista.
                  </p>
                  <p>
                    Si no recibes el correo o deseas confirmar la creación de tu usuario, por favor solicita más información escribiendo a{" "}
                    {wholesaleSubmitted.companyEmail ? (
                      <a
                        href={`mailto:${wholesaleSubmitted.companyEmail}?subject=Confirmaci%C3%B3n%20de%20cuenta%20mayorista`}
                        className="font-bold text-teal-700 underline hover:text-teal-900 break-all"
                      >
                        {wholesaleSubmitted.companyEmail}
                      </a>
                    ) : (
                      <strong>nuestro correo de atención de la empresa</strong>
                    )}
                    .
                  </p>
                  {!wholesaleSubmitted.emailSent && (
                    <p className="text-amber-700 pt-1">
                      Nota: Tu solicitud ya quedó registrada en el sistema para revisión del administrador.
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  <Link
                    href="/"
                    className="flex-1 text-center bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition-colors"
                  >
                    Ir a la tienda
                  </Link>
                  <Link
                    href="/login"
                    className="flex-1 text-center bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 px-4 rounded-xl text-sm transition-colors"
                  >
                    Ir a iniciar sesión
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {/* Title */}
                <div className="mb-5">
                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight font-heading">
                    Crea tu cuenta
                  </h1>
                  <p className="text-slate-500 text-xs sm:text-sm mt-1">
                    Regístrate con Google para cargar tus datos y elegir si eres Cliente Minorista o Mayorista.
                  </p>
                </div>

                {/* Primary Google OAuth Button */}
                <form
                  action={async () => {
                    await loginWithGoogle("/");
                  }}
                >
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-3 bg-primary/5 hover:bg-primary/10 border-2 border-primary/30 text-slate-800 font-semibold py-3 px-4 rounded-xl transition-all text-sm shadow-sm cursor-pointer"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    Registrarse con Google
                  </button>
                </form>

                <p className="text-[11px] text-slate-400 text-center mt-2">
                  Recomendado · Luego podrás seleccionar <strong>Minorista</strong> o <strong>Mayorista</strong>
                </p>

                <div className="relative my-4 text-center">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200"></div>
                  </div>
                  <span className="relative bg-white px-3 text-xs text-slate-400 font-medium">
                    o regístrate con correo y contraseña
                  </span>
                </div>

                {/* Selector de tipo de cliente */}
                <div className="grid grid-cols-2 gap-2.5 mb-4">
                  <button
                    type="button"
                    onClick={() => setClientType("MINORISTA")}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      clientType === "MINORISTA"
                        ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <ShoppingBag
                        size={16}
                        className={clientType === "MINORISTA" ? "text-primary" : "text-slate-400"}
                      />
                      {clientType === "MINORISTA" && (
                        <CheckCircle2 size={14} className="text-primary" />
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-900">Cliente Minorista</p>
                    <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                      Acceso inmediato y ofertas por producto
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setClientType("MAYORISTA")}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      clientType === "MAYORISTA"
                        ? "border-teal-500 bg-teal-50/60 ring-2 ring-teal-500/20"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <Handshake
                        size={16}
                        className={clientType === "MAYORISTA" ? "text-teal-600" : "text-slate-400"}
                      />
                      {clientType === "MAYORISTA" && (
                        <CheckCircle2 size={14} className="text-teal-600" />
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-900">Cliente Mayorista</p>
                    <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                      Socio distribuidor · Requiere aprobación
                    </p>
                  </button>
                </div>

                {/* Credentials Form */}
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs text-slate-700 font-semibold mb-1">
                        Nombres {clientType === "MAYORISTA" && "*"}
                      </label>
                      <input
                        type="text"
                        value={form.firstName}
                        onChange={update("firstName")}
                        required={clientType === "MAYORISTA"}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary"
                        placeholder="Ej: María"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-700 font-semibold mb-1">
                        Apellidos
                      </label>
                      <input
                        type="text"
                        value={form.lastName}
                        onChange={update("lastName")}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary"
                        placeholder="Ej: López"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-700 font-semibold mb-1">
                      Correo electrónico *
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={update("email")}
                      required
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary"
                      placeholder="you@example.com"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs text-slate-700 font-semibold mb-1">
                        Contraseña *
                      </label>
                      <input
                        type="password"
                        value={form.password}
                        onChange={update("password")}
                        required
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary"
                        placeholder="Mín. 8 caracteres"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-700 font-semibold mb-1">
                        Confirmar *
                      </label>
                      <input
                        type="password"
                        value={form.confirm}
                        onChange={update("confirm")}
                        required
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary"
                        placeholder="••••••••"
                      />
                    </div>
                  </div>

                  {clientType === "MAYORISTA" && (
                    <div className="space-y-3 pt-1">
                      <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 text-[11px] text-teal-900 leading-relaxed">
                        <strong>Programa de Socios Mayoristas:</strong> Se enviará un correo a Tiburonazo solicitando tu ingreso bajo contrato de distribución (descuento general al por mayor, con pago al concretar la venta de los productos). El administrador habilitará tu cuenta tras la revisión.
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs text-slate-700 font-semibold mb-1">
                            DNI o RUC *
                          </label>
                          <input
                            type="text"
                            value={form.document}
                            onChange={update("document")}
                            required
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary"
                            placeholder="12345678 / 20..."
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-700 font-semibold mb-1">
                            Teléfono / WhatsApp *
                          </label>
                          <input
                            type="tel"
                            value={form.phone}
                            onChange={update("phone")}
                            required
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary"
                            placeholder="999 999 999"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs text-slate-700 font-semibold mb-1">
                            Empresa / Negocio
                          </label>
                          <input
                            type="text"
                            value={form.businessName}
                            onChange={update("businessName")}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary"
                            placeholder="Opcional"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-700 font-semibold mb-1">
                            Ciudad
                          </label>
                          <input
                            type="text"
                            value={form.city}
                            onChange={update("city")}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary"
                            placeholder="Ej: Trujillo"
                          />
                        </div>
                      </div>

                      <label className="flex items-start gap-2 text-[11px] text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.acceptTerms}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, acceptTerms: e.target.checked }))
                          }
                          className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                        />
                        <span>
                          Solicito registrarme como Socio Mayorista y entiendo que mi cuenta quedará pendiente hasta la aprobación del administrador.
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
                    disabled={loading}
                    className={`w-full font-semibold py-2.5 px-4 rounded-xl transition-all text-sm mt-2 flex items-center justify-center gap-2 shadow-md cursor-pointer ${
                      clientType === "MAYORISTA"
                        ? "bg-teal-600 hover:bg-teal-700 text-white shadow-teal-600/20"
                        : "bg-primary hover:bg-primary-dark text-white shadow-primary/20"
                    }`}
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : clientType === "MAYORISTA" ? (
                      "Enviar solicitud de Socio Mayorista"
                    ) : (
                      "Crear cuenta Minorista"
                    )}
                  </button>
                </form>

                {/* Login link */}
                <p className="text-center text-xs text-slate-500 mt-4">
                  ¿Ya tienes una cuenta?{" "}
                  <Link href="/login" className="text-primary hover:underline font-bold">
                    Iniciar sesión
                  </Link>
                </p>
              </>
            )}
          </div>
        </div>

        {/* Right Testimonial Section */}
        <div className="hidden lg:col-span-6 xl:col-span-7 bg-light p-10 lg:p-16 lg:flex flex-col justify-center relative overflow-hidden">
          <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-light/60 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-secondary/15 rounded-full blur-3xl pointer-events-none" />

          <div className="max-w-xl mx-auto space-y-6 relative z-10">
            <Quote className="w-14 h-14 text-primary/40" />
            <blockquote className="text-2xl lg:text-3xl font-bold text-slate-800 leading-relaxed tracking-tight font-heading">
              &ldquo;¡Increíble variedad de productos acuáticos! Registrarme me tomó segundos y el proceso de compra fue súper fluido.&rdquo;
            </blockquote>
            <div className="flex items-center gap-4 pt-2">
              <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-primary to-secondary flex items-center justify-center font-bold text-white text-lg shadow-md shadow-primary/20">
                ML
              </div>
              <div>
                <p className="font-bold text-slate-900 text-sm sm:text-base">María López</p>
                <p className="text-xs text-primary-dark font-medium">@maria_natacion</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
