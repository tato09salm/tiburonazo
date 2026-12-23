"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createUser } from "@/actions/admin.actions";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Eye,
  EyeOff,
  RefreshCw,
  Copy,
  Check,
  Sparkles,
  BadgeCheck,
  Lock,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { userSchema, type UserFormData } from "@/lib/validations/user";
import {
  evaluatePasswordStrength,
  generateRecommendedPasswords,
} from "@/lib/password-suggestions";

interface UserFormProps {
  onSuccess?: () => void;
}

export function UserForm({ onSuccess }: UserFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const [success, setSuccess] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [copiedPass, setCopiedPass] = useState<string | null>(null);
  const [googleVerifiedEmail, setGoogleVerifiedEmail] = useState<string | null>(null);
  const [verifyingGoogle, setVerifyingGoogle] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<UserFormData>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      role: "VENDEDOR",
      firstName: "",
      lastName: "",
      email: "",
      password: "",
    },
  });

  const selectedRole = watch("role");
  const currentPassword = watch("password") || "";
  const strength = useMemo(
    () => evaluatePasswordStrength(currentPassword),
    [currentPassword]
  );

  // Generar sugerencias en cliente para evitar problemas de hidratación
  useEffect(() => {
    setSuggestions(generateRecommendedPasswords(3));
  }, []);

  // Escuchar respuesta del popup de verificación Google sin afectar sesión del Admin
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      const data = event.data as
        | {
            type: "TIB_ADMIN_GOOGLE_VERIFIED";
            payload: { email: string; firstName: string; lastName: string };
          }
        | { type: "TIB_ADMIN_GOOGLE_ERROR"; error: string }
        | undefined;

      if (!data || typeof data !== "object") return;

      if (data.type === "TIB_ADMIN_GOOGLE_VERIFIED") {
        setVerifyingGoogle(false);
        setGoogleVerifiedEmail(data.payload.email);
        setValue("email", data.payload.email, { shouldValidate: true });
        if (data.payload.firstName) {
          setValue("firstName", data.payload.firstName, { shouldValidate: true });
        }
        if (data.payload.lastName) {
          setValue("lastName", data.payload.lastName, { shouldValidate: true });
        }
        toast.success(`Correo de Google verificado: ${data.payload.email}`);
      } else if (data.type === "TIB_ADMIN_GOOGLE_ERROR") {
        setVerifyingGoogle(false);
        toast.error(data.error || "No se pudo verificar la cuenta de Google");
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [setValue]);

  function openGoogleVerifyPopup() {
    setServerError("");
    const width = 500;
    const height = 620;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;

    const popup = window.open(
      "/api/admin/google-verify/start",
      "tiburonazo_google_verify",
      `width=${width},height=${height},left=${left},top=${top},noopener=no`
    );

    if (!popup) {
      toast.error("El navegador bloqueó la ventana emergente. Habilita los popups para continuar.");
      return;
    }

    setVerifyingGoogle(true);
    const timer = window.setInterval(() => {
      if (popup.closed) {
        window.clearInterval(timer);
        setVerifyingGoogle(false);
      }
    }, 500);
  }

  function handleRegeneratePasswords() {
    setSuggestions(generateRecommendedPasswords(3));
  }

  function handleApplySuggestion(pwd: string) {
    setValue("password", pwd, { shouldValidate: true });
    setShowPass(true);
    toast.success("Contraseña recomendada aplicada");
  }

  async function handleCopyPassword(pwd: string) {
    try {
      await navigator.clipboard.writeText(pwd);
      setCopiedPass(pwd);
      toast.success("Contraseña copiada al portapapeles");
      setTimeout(() => setCopiedPass(null), 2000);
    } catch {
      toast.error("No se pudo copiar");
    }
  }

  async function onSubmit(data: UserFormData) {
    setLoading(true);
    setServerError("");
    try {
      await createUser(data);
      setSuccess(true);
      toast.success("Usuario creado correctamente");
      reset({
        role: "VENDEDOR",
        firstName: "",
        lastName: "",
        email: "",
        password: "",
      });
      setGoogleVerifiedEmail(null);
      setSuggestions(generateRecommendedPasswords(3));
      router.refresh();
      if (onSuccess) {
        onSuccess();
      } else {
        setTimeout(() => {
          setSuccess(false);
        }, 1500);
      }
    } catch (err: any) {
      setServerError(err?.message || "Este correo ya está registrado o hubo un error.");
    } finally {
      setLoading(false);
    }
  }

  const isStaff = selectedRole === "VENDEDOR" || selectedRole === "ADMIN";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
      {/* Campo Rol primero para adaptar el flujo */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">Rol *</label>
        <select {...register("role")} className="input text-sm">
          <option value="VENDEDOR">Vendedor</option>
          <option value="ADMIN">Administrador</option>
          <option value="CLIENTE">Cliente Minorista</option>
          <option value="DISTRIBUIDOR">Cliente Mayorista (Socio)</option>
        </select>
      </div>

      {/* Verificación temporal con Google para Vendedor */}
      {selectedRole === "VENDEDOR" && (
        <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2.5">
          <div className="flex items-start gap-2">
            <Info size={14} className="text-blue-600 shrink-0 mt-0.5" />
            <p className="text-[11px] text-blue-900 leading-relaxed">
              El vendedor puede verificar su correo con su cuenta de Google <strong>sin guardar la sesión de Google</strong> en la aplicación ni cerrar tu sesión de administrador.
            </p>
          </div>

          <button
            type="button"
            onClick={openGoogleVerifyPopup}
            disabled={verifyingGoogle}
            className="w-full flex items-center justify-center gap-2 bg-white hover:bg-slate-50 border border-blue-200 text-slate-700 font-semibold py-2 px-3 rounded-lg text-xs transition-all shadow-sm cursor-pointer disabled:opacity-60"
          >
            {verifyingGoogle ? (
              <Loader2 size={14} className="animate-spin text-blue-600" />
            ) : (
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            )}
            {verifyingGoogle
              ? "Esperando verificación de Google..."
              : googleVerifiedEmail
              ? "Cambiar cuenta de Google del vendedor"
              : "Verificar cuenta de Google del vendedor"}
          </button>

          {googleVerifiedEmail && (
            <p className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
              <BadgeCheck size={14} className="shrink-0" />
              <span>Verificado: {googleVerifiedEmail} (token revocado; recuerda cerrar Google si usas esta PC)</span>
            </p>
          )}
        </div>
      )}

      {/* Grid de Nombres y Apellidos */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Nombres</label>
          <input
            {...register("firstName")}
            className={`input text-sm ${errors.firstName ? "border-red-500" : ""}`}
            placeholder="Ej: Juan"
          />
          {errors.firstName && (
            <p className="text-[10px] text-red-500 mt-1">{errors.firstName.message}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Apellidos</label>
          <input
            {...register("lastName")}
            className={`input text-sm ${errors.lastName ? "border-red-500" : ""}`}
            placeholder="Ej: Pérez"
          />
          {errors.lastName && (
            <p className="text-[10px] text-red-500 mt-1">{errors.lastName.message}</p>
          )}
        </div>
      </div>

      {/* Campo Email */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">
          Correo electrónico *
        </label>
        <input
          {...register("email", {
            onChange: (e) => {
              e.target.value = e.target.value.toLowerCase();
              if (googleVerifiedEmail && e.target.value !== googleVerifiedEmail) {
                setGoogleVerifiedEmail(null);
              }
            },
          })}
          type="email"
          className={`input text-sm ${errors.email ? "border-red-500" : ""}`}
          placeholder="correo@gmail.com"
        />
        {errors.email && (
          <p className="text-[10px] text-red-500 mt-1">{errors.email.message}</p>
        )}
      </div>

      {/* Campo Contraseña + Recomendaciones */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-semibold text-gray-600">
            Contraseña de acceso *
          </label>
          {currentPassword && (
            <button
              type="button"
              onClick={() => handleCopyPassword(currentPassword)}
              className="text-[11px] text-primary hover:underline flex items-center gap-1 font-medium cursor-pointer"
            >
              {copiedPass === currentPassword ? (
                <>
                  <Check size={12} /> Copiada
                </>
              ) : (
                <>
                  <Copy size={12} /> Copiar
                </>
              )}
            </button>
          )}
        </div>

        <div className="relative">
          <input
            {...register("password")}
            type={showPass ? "text" : "password"}
            className={`input text-sm pr-10 font-mono ${errors.password ? "border-red-500" : ""}`}
            placeholder="Mínimo 8 caracteres"
            autoComplete="new-password"
          />
          <button
            type="button"
            onClick={() => setShowPass((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
            aria-label="Mostrar u ocultar contraseña"
          >
            {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>

        {/* Barra de fortaleza */}
        {currentPassword.length > 0 && (
          <div className="space-y-1">
            <div className="flex gap-1 h-1.5">
              {[1, 2, 3, 4].map((level) => (
                <div
                  key={level}
                  className={`flex-1 rounded-full transition-colors ${
                    strength.score >= level ? strength.color : "bg-gray-200"
                  }`}
                />
              ))}
            </div>
            <p className="text-[10px] text-gray-500">
              Seguridad: <span className="font-semibold text-gray-700">{strength.label}</span>
            </p>
          </div>
        )}

        {errors.password && (
          <p className="text-[10px] text-red-500">{errors.password.message}</p>
        )}

        {/* Contraseñas recomendadas */}
        {suggestions.length > 0 && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                <Sparkles size={12} className="text-primary" /> Contraseñas recomendadas
              </span>
              <button
                type="button"
                onClick={handleRegeneratePasswords}
                className="text-[10px] text-primary hover:underline flex items-center gap-1 font-semibold cursor-pointer"
              >
                <RefreshCw size={11} /> Generar otras
              </button>
            </div>
            <div className="space-y-1.5">
              {suggestions.map((pwd) => (
                <div
                  key={pwd}
                  className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
                >
                  <code className="text-[11px] font-mono text-slate-800 truncate">{pwd}</code>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleApplySuggestion(pwd)}
                      className="text-[10px] font-bold px-2 py-0.5 rounded bg-primary/10 text-primary hover:bg-primary/20 transition-colors cursor-pointer"
                    >
                      Usar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyPassword(pwd)}
                      className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                      title="Copiar contraseña"
                    >
                      {copiedPass === pwd ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {isStaff && (
          <p className="text-[10px] text-slate-500 flex items-start gap-1 leading-snug">
            <Lock size={11} className="shrink-0 mt-0.5 text-slate-400" />
            <span>
              Este usuario deberá iniciar sesión obligatoriamente digitando su correo y contraseña (el acceso directo solo con Google está deshabilitado).
            </span>
          </p>
        )}
      </div>

      {serverError && <p className="text-xs text-red-500">{serverError}</p>}

      <button
        type="submit"
        disabled={loading}
        className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-semibold text-sm transition-colors cursor-pointer ${
          success ? "bg-green-500 text-white" : "btn-primary"
        }`}
      >
        {loading ? (
          <Loader2 size={16} className="animate-spin" />
        ) : success ? (
          "✓ Usuario creado"
        ) : (
          "Crear usuario"
        )}
      </button>
    </form>
  );
}
