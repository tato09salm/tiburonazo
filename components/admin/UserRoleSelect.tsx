"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Role } from "@prisma/client";
import { updateUserRole } from "@/actions/admin.actions";
import { ROLE_BADGE_STYLES, ROLE_LABELS } from "@/lib/role-labels";
import { toast } from "sonner";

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
      toast.success(`Rol actualizado a ${ROLE_LABELS[nextRole]}`);
      router.refresh();
    } catch (err: any) {
      setRole(prev);
      toast.error(err?.message || "No se pudo actualizar el rol");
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
        ROLE_BADGE_STYLES[role] ?? ROLE_BADGE_STYLES.CLIENTE
      } ${loading ? "opacity-60 cursor-wait" : ""}`}
      title="Cambiar rol del usuario"
    >
      <option value="CLIENTE">Cliente Minorista</option>
      <option value="DISTRIBUIDOR">Cliente Mayorista</option>
      <option value="VENDEDOR">Vendedor</option>
      <option value="ADMIN">Administrador</option>
    </select>
  );
}
