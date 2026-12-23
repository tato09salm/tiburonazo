"use client";

import { Suspense, useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Eye, EyeOff, ShieldCheck, Quote, AlertTriangle, Lock } from "lucide-react";
import { ForgotPasswordModal } from "@/components/auth/ForgotPasswordModal";
import { loginWithGoogle } from "@/actions/auth.actions";
import { AUTH_ERROR_MESSAGES } from "@/lib/role-labels";

function LoginFormContent() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";
  const urlError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);

  useEffect(() => {
    if (urlError) {
      setError(AUTH_ERROR_MESSAGES[urlError] || "No se pudo iniciar sesión. Intenta nuevamente.");
    }
  }, [urlError]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        const errorKey = (result as { code?: string }).code || result.error;
        setError(
          AUTH_ERROR_MESSAGES[errorKey] ||
            AUTH_ERROR_MESSAGES[result.error] ||
            "Correo o contraseña incorrectos"
        );
      } else {
        window.location.href = redirect;
      }
    } catch {
      setError("Ocurrió un error inesperado");
    } finally {
      setLoading(false);
    }
  }

  const isWarningError = urlError === "wholesale_pending" || urlError === "password_required";

  return (
    <div className="h-screen w-full bg-bg text-slate-800 flex overflow-hidden">
      <div className="w-full h-full grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left Form Column */}
        <div className="lg:col-span-5 xl:col-span-4 bg-white p-6 sm:p-8 lg:p-10 flex flex-col justify-between border-r border-slate-100 shadow-sm overflow-y-auto">
          <div className="w-full max-w-sm mx-auto my-auto py-2">
            {/* Logo */}
            <div className="mb-6">
              <Link href="/" className="inline-flex items-center gap-2">
                <Image
                  src="/logo.png"
                  alt="Tiburonazo Logo"
                  width={160}
                  height={46}
                  className="object-contain"
                  priority
                />
              </Link>
            </div>

            {/* Title */}
            <div className="mb-5">
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight font-heading">
                Bienvenido de nuevo
              </h1>
              <p className="text-slate-500 text-xs sm:text-sm mt-1">
                Inicia sesión en tu cuenta
              </p>
            </div>

            {/* Google OAuth Button (Clientes) */}
            <form
              action={async () => {
                await loginWithGoogle(redirect);
              }}
            >
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-medium py-2.5 px-4 rounded-xl transition-all text-sm shadow-sm cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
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
                Continúa con Google (Clientes)
              </button>
            </form>

            <p className="text-[11px] text-slate-400 mt-2 flex items-center justify-center gap-1 text-center">
              <Lock size={11} className="shrink-0" />
              <span>Administradores y vendedores ingresan con correo y contraseña</span>
            </p>

            <div className="relative my-4 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200"></div>
              </div>
              <span className="relative bg-white px-3 text-xs text-slate-400 font-medium">
                o con contraseña
              </span>
            </div>

            {/* Credentials Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs text-slate-700 font-semibold mb-1">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value.toLowerCase())}
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                  placeholder="you@example.com"
                  autoComplete="username"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs text-slate-700 font-semibold">
                    Contraseña
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(true)}
                    className="text-xs text-primary hover:underline transition-colors font-medium"
                  >
                    ¿Olvidaste la contraseña?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-3.5 pr-10 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                    placeholder="••••••••"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  className={`text-xs p-3 rounded-xl flex items-start gap-2 border ${
                    isWarningError
                      ? "bg-amber-50 border-amber-200 text-amber-800"
                      : "bg-red-50 border-red-200 text-red-600"
                  }`}
                >
                  {isWarningError ? (
                    <AlertTriangle size={16} className="shrink-0 text-amber-600 mt-0.5" />
                  ) : (
                    <ShieldCheck size={16} className="shrink-0 text-red-500 mt-0.5" />
                  )}
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-2.5 px-4 rounded-xl transition-all text-sm mt-4 flex items-center justify-center gap-2 shadow-md shadow-primary/20 cursor-pointer"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  "Iniciar sesión"
                )}
              </button>
            </form>

            {/* Register link */}
            <p className="text-center text-xs text-slate-500 mt-5">
              ¿No tienes cuenta?{" "}
              <Link href="/registro" className="text-primary hover:underline font-bold">
                Regístrate como Minorista o Mayorista
              </Link>
            </p>

            <p className="text-[11px] text-slate-400 text-center mt-6 leading-relaxed">
              Al continuar, aceptas los Términos de Servicio y la Política de Privacidad de Tiburonazo.
            </p>
          </div>
        </div>

        {/* Right Testimonial Section */}
        <div className="hidden lg:col-span-7 xl:col-span-8 bg-light p-10 lg:p-16 lg:flex flex-col justify-center relative overflow-hidden">
          <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-light/60 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-secondary/15 rounded-full blur-3xl pointer-events-none" />

          <div className="max-w-xl mx-auto space-y-6 relative z-10">
            <Quote className="w-14 h-14 text-primary/40" />
            <blockquote className="text-2xl lg:text-3xl font-bold text-slate-800 leading-relaxed tracking-tight font-heading">
              &ldquo;Me encantan los equipamientos de Tiburonazo. Calidad top, envíos rápidos y una atención impecable. Es todo lo que necesito.&rdquo;
            </blockquote>
            <div className="flex items-center gap-4 pt-2">
              <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-primary to-secondary flex items-center justify-center font-bold text-white text-lg shadow-md shadow-primary/20">
                CS
              </div>
              <div>
                <p className="font-bold text-slate-900 text-sm sm:text-base">Carlos Sánchez</p>
                <p className="text-xs text-primary-dark font-medium">@carlos_natacion</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showForgotModal && (
        <ForgotPasswordModal onClose={() => setShowForgotModal(false)} />
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-full flex items-center justify-center bg-bg">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
