"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toggleUserStatus } from "@/actions/admin.actions";
import { Power, PowerOff, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Props {
  id: string;
  isActive: boolean;
}

export function ToggleUserStatus({ id, isActive }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleToggle = async () => {
    setLoading(true);
    try {
      await toggleUserStatus(id, isActive);
      toast.success(isActive ? "Usuario desactivado" : "Usuario activado");
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "No se pudo actualizar el estado del usuario");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleToggle}
      disabled={loading}
      className={`p-2 rounded-lg transition-colors ${
        isActive 
          ? "text-green-600 hover:bg-green-50" 
          : "text-red-400 hover:bg-red-50"
      }`}
      title={isActive ? "Desactivar usuario" : "Activar usuario"}
    >
      {loading ? (
        <Loader2 size={18} className="animate-spin text-gray-400" />
      ) : isActive ? (
        <Power size={18} />
      ) : (
        <PowerOff size={18} />
      )}
    </button>
  );
}