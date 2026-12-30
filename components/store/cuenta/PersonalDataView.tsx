"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { updateProfile } from "@/actions/account.actions";
import { Loader2, Edit2, X, CheckCircle2, Lock } from "lucide-react";

interface Props {
  userData: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    document?: string;
  };
}

export function PersonalDataView({ userData }: Props) {
  const router = useRouter();
  const { data: session, update } = useSession();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const currentFields = {
    firstName: session?.user?.firstName || userData.firstName,
    lastName: session?.user?.lastName || userData.lastName,
    email: session?.user?.email || userData.email,
    phone: userData.phone || "",
    document: userData.document || "",
  };

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    values: currentFields,
  });

  const onSubmit = async (data: typeof currentFields) => {
    setLoading(true);
    setError("");
    try {
      await updateProfile({
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        document: data.document,
      });

      await update({
        user: {
          ...session?.user,
          firstName: data.firstName,
          lastName: data.lastName,
        },
      });

      router.refresh();
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setIsModalOpen(false);
      }, 1500);
    } catch (err: any) {
      setError(err.message || "Ocurrió un error inesperado.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-gray-900 font-heading">
            Datos Personales
          </h3>
          <p className="text-gray-400 text-xs">
            Información básica y de contacto de tu perfil.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 text-xs font-bold text-primary bg-light/50 hover:bg-light px-4 py-2 rounded-xl transition-all cursor-pointer"
        >
          <Edit2 size={13} /> Editar datos
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 bg-gray-50/60 rounded-2xl border border-gray-100">
          <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">
            Nombre Completo
          </span>
          <p className="font-semibold text-gray-800 mt-0.5">
            {[currentFields.firstName, currentFields.lastName]
              .filter(Boolean)
              .join(" ") || "No registrado"}
          </p>
        </div>

        <div className="p-4 bg-gray-50/60 rounded-2xl border border-gray-100">
          <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">
            DNI / RUC
          </span>
          <p className="font-semibold text-gray-800 mt-0.5 font-mono">
            {currentFields.document || "No registrado"}
          </p>
        </div>

        <div className="p-4 bg-gray-50/60 rounded-2xl border border-gray-100">
          <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">
            Correo Electrónico
          </span>
          <p
            className="font-semibold text-gray-800 mt-0.5 truncate"
            title={currentFields.email}
          >
            {currentFields.email}
          </p>
        </div>

        <div className="p-4 bg-gray-50/60 rounded-2xl border border-gray-100">
          <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">
            Teléfono / WhatsApp
          </span>
          <p className="font-semibold text-gray-800 mt-0.5">
            {currentFields.phone || "No registrado"}
          </p>
        </div>
      </div>

      {/* MODAL DE EDICIÓN */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-xl w-full max-w-md overflow-hidden border border-gray-100 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h4 className="text-sm font-bold uppercase tracking-wider text-gray-800">
                Editar Datos Personales
              </h4>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {success ? (
              <div className="p-8 text-center flex flex-col items-center justify-center space-y-2">
                <CheckCircle2
                  size={42}
                  className="text-emerald-500 animate-bounce"
                />
                <p className="font-bold text-gray-800">¡Datos actualizados!</p>
                <p className="text-xs text-gray-400">
                  La interfaz se ha sincronizado correctamente.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-500 mb-1">
                    DNI o RUC
                  </label>
                  <input
                    {...register("document", {
                      validate: (v) =>
                        !v ||
                        /^(?:\d{8}|\d{11})$/.test(v.replace(/\D/g, "")) ||
                        "Debe tener 8 dígitos (DNI) u 11 dígitos (RUC)",
                    })}
                    className="input text-xs font-mono"
                    placeholder="8 dígitos (DNI) u 11 dígitos (RUC)"
                    maxLength={11}
                  />
                  {errors.document && (
                    <p className="text-[10px] text-red-500 mt-1">
                      {errors.document.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-500 mb-1">
                    Nombres *
                  </label>
                  <input
                    {...register("firstName", {
                      required: "Este campo es requerido",
                    })}
                    className="input text-xs"
                  />
                  {errors.firstName && (
                    <p className="text-[10px] text-red-500 mt-1">
                      {errors.firstName.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-500 mb-1">
                    Apellidos *
                  </label>
                  <input
                    {...register("lastName", {
                      required: "Este campo es requerido",
                    })}
                    className="input text-xs"
                  />
                  {errors.lastName && (
                    <p className="text-[10px] text-red-500 mt-1">
                      {errors.lastName.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-500 mb-1">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    {...register("phone")}
                    className="input text-xs"
                    placeholder="Ej: 987654321"
                    maxLength={9}
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-gray-500 mb-1">
                    <Lock size={11} className="text-gray-400" />
                    Correo Electrónico
                  </label>
                  <input
                    value={currentFields.email}
                    disabled
                    readOnly
                    type="email"
                    className="input text-xs bg-gray-100 text-gray-500 cursor-not-allowed"
                  />
                  <p className="text-[10px] text-gray-400 mt-1">
                    El correo vinculado a tu cuenta no se puede modificar.
                  </p>
                </div>

                {error && (
                  <p className="text-xs text-red-500 font-medium">{error}</p>
                )}

                <div className="flex gap-2 justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-gray-500 hover:bg-gray-50 rounded-xl cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary px-5 py-2 text-xs font-semibold rounded-xl shadow-sm flex items-center gap-2 cursor-pointer"
                  >
                    {loading && <Loader2 size={14} className="animate-spin" />}{" "}
                    Guardar
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
