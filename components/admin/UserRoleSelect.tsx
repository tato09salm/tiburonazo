"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Role } from "@prisma/client";
import { updateUserRole } from "@/actions/admin.actions";
import { toast } from "sonner";

const ROLE_STYLES: Record<Role, string> = {
  ADMIN: "bg-purple-100 text-purple-700 border-purple-200",
  VENDEDOR: "bg-blue-100 text-blue-700 border-blue-200",
  DISTRIBUIDOR: "bg-teal-100 text-teal-700 border-teal-200",
  CLIENTE: "bg-gray-100 text-gray-700 border-gray-200",
};

interface Props {
  userId: string;
  currentRole: Role;
}

/**
 * Selector de rol en línea para la tabla de usuarios del panel admin.
 */
export function UserRoleSelect({ userId, currentRole }: Props) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(currentRole);
  const [loading, setLoading] = useState(false);

  async function handleChange(nextRole: Role) {
    if (nextRole === role) return;
    const prev = role;
    setRole(nextRole);
    setLoading(true);
    try {
      await updateUserRole(userId, nextRole);
      toast.success(`Rol actualizado a ${nextRole}`);
      router.refresh();
    } catch {
      setRole(prev);
      toast.error("No se pudo actualizar el rol");
    } finally {
      setLoading(false);
    }
  }

  return (
    <select
      value={role}
      disabled={loading}
      onChange={(e) => handleChange(e.target.value as Role)}
      className={`px-2.5 py-1 rounded-lg border text-[11px] font-black uppercase cursor-pointer outline-none transition-opacity ${
        ROLE_STYLES[role] ?? ROLE_STYLES.CLIENTE
      } ${loading ? "opacity-60 cursor-wait" : ""}`}
      title="Cambiar rol del usuario"
    >
      <option value="CLIENTE">Cliente</option>
      <option value="DISTRIBUIDOR">Distribuidor</option>
      <option value="VENDEDOR">Vendedor</option>
      <option value="ADMIN">Admin</option>
    </select>
  );
}
