"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  Pencil,
  Trash2,
  RotateCcw,
  X,
  Loader2,
  Eye,
  EyeOff,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { toggleUserStatus, updateUser } from "@/actions/admin.actions";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { generateRecommendedPasswords } from "@/lib/password-suggestions";

export interface AdminUserRowData {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
}

interface Props {
  user: AdminUserRowData;
  isCurrentAdmin: boolean;
}

export function UserRowActions({ user, isCurrentAdmin }: Props) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toggling, setToggling] = useState(false);

  // Estado del formulario de edición
  const [firstName, setFirstName] = useState(user.firstName || "");
  const [lastName, setLastName] = useState(user.lastName || "");
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone || "");
  const [role, setRole] = useState<Role>(user.role);
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!editOpen) return;
    setFirstName(user.firstName || "");
    setLastName(user.lastName || "");
    setEmail(user.email);
    setPhone(user.phone || "");
    setRole(user.role);
    setPassword("");
    setShowPass(false);
    setFormError("");
    setSuggestions(generateRecommendedPasswords(2));

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEditOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editOpen, user]);

  const displayName =
    [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError("");

    try {
      await updateUser(user.id, {
        firstName,
        lastName,
        email,
        phone,
        role,
        password,
      });
      toast.success("Usuario actualizado correctamente");
      setEditOpen(false);
      router.refresh();
    } catch (err: any) {
      setFormError(err?.message || "No se pudo actualizar el usuario");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmToggle() {
    setToggling(true);
    try {
      await toggleUserStatus(user.id, user.isActive);
      toast.success(
        user.isActive
          ? `Usuario ${displayName} eliminado (desactivado)`
          : `Usuario ${displayName} reactivado`
      );
      setConfirmOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "No se pudo actualizar el estado del usuario");
    } finally {
      setToggling(false);
    }
  }

  return (
    <>
      <div className="inline-flex items-center justify-end gap-1.5">
        {/* Icono Editar */}
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="p-2 rounded-lg text-slate-600 hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
          title="Editar usuario y rol"
          aria-label={`Editar a ${displayName}`}
        >
          <Pencil size={16} />
        </button>

        {/* Icono Eliminar o Activar */}
        {user.isActive ? (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={isCurrentAdmin}
            className="p-2 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            title={
              isCurrentAdmin
                ? "No puedes eliminar tu propia cuenta"
                : "Eliminar (desactivar) usuario"
            }
            aria-label={`Eliminar a ${displayName}`}
          >
            <Trash2 size={16} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="p-2 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
            title="Activar usuario"
            aria-label={`Activar a ${displayName}`}
          >
            <RotateCcw size={16} />
          </button>
        )}
      </div>

      {/* Modal de Edición de Usuario */}
      {editOpen && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4 animate-in fade-in duration-150 text-left"
          onClick={() => setEditOpen(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60 shrink-0">
              <div>
                <h3 className="font-heading text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Pencil size={17} className="text-primary" />
                  Editar usuario
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[280px]">
                  {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-3.5 overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Nombres
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="input text-sm"
                    placeholder="Nombres"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Apellidos
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="input text-sm"
                    placeholder="Apellidos"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Correo electrónico *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value.toLowerCase())}
                  className="input text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Tipo / Rol *
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as Role)}
                    disabled={isCurrentAdmin}
                    className="input text-sm disabled:opacity-60"
                  >
                    <option value="CLIENTE">Cliente Minorista</option>
                    <option value="DISTRIBUIDOR">Cliente Mayorista</option>
                    <option value="VENDEDOR">Vendedor</option>
                    <option value="ADMIN">Administrador</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="input text-sm"
                    placeholder="Opcional"
                  />
                </div>
              </div>

              {/* Contraseña opcional */}
              <div className="pt-1 border-t border-slate-100 space-y-2">
                <label className="block text-xs font-semibold text-gray-600">
                  Nueva contraseña{" "}
                  <span className="font-normal text-gray-400">(opcional)</span>
                </label>
                <div className="relative">
                  <input
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input text-sm pr-10 font-mono"
                    placeholder="Dejar vacío para no cambiar"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>

                {suggestions.length > 0 && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-2 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                        <Sparkles size={11} className="text-primary" /> Sugerencias rápidas
                      </span>
                      <button
                        type="button"
                        onClick={() => setSuggestions(generateRecommendedPasswords(2))}
                        className="text-[10px] text-primary hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        <RefreshCw size={10} /> Otras
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestions.map((pwd) => (
                        <button
                          key={pwd}
                          type="button"
                          onClick={() => {
                            setPassword(pwd);
                            setShowPass(true);
                          }}
                          className="text-[11px] font-mono bg-white border border-slate-200 hover:border-primary px-2 py-1 rounded-lg text-slate-700 cursor-pointer"
                          title="Usar esta contraseña"
                        >
                          {pwd}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {formError && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-2.5">
                  {formError}
                </p>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  disabled={saving}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 btn-primary py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {saving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    "Guardar cambios"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Confirmación Eliminar / Activar */}
      <ConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmToggle}
        loading={toggling}
        type={user.isActive ? "danger" : "info"}
        title={user.isActive ? "¿Eliminar usuario?" : "¿Activar usuario?"}
        message={
          user.isActive
            ? `El usuario ${displayName} pasará a estado Eliminado (Inactivo) y no podrá iniciar sesión hasta que lo vuelvas a activar.`
            : `El usuario ${displayName} volverá a estado Activo y podrá iniciar sesión normalmente.`
        }
        confirmText={user.isActive ? "Sí, eliminar" : "Sí, activar"}
        cancelText="Cancelar"
      />
    </>
  );
}
