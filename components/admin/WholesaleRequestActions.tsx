"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { approveWholesaleUser, rejectWholesaleUser } from "@/actions/admin.actions";
import { toast } from "sonner";

interface Props {
  userId: string;
  userName: string;
  compact?: boolean;
}

export function WholesaleRequestActions({ userId, userName, compact = false }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState<"approve" | "reject" | null>(null);

  async function handleApprove() {
    setLoading("approve");
    try {
      const res = await approveWholesaleUser(userId);
      if (res.emailSent) {
        toast.success(
          `Cuenta mayorista de ${userName} habilitada. Se envió el correo de confirmación automáticamente a ${res.email}.`
        );
      } else {
        toast.warning(
          `Cuenta de ${userName} habilitada, pero hubo un error al enviar el correo (${res.emailError || "revisa EMAIL_USER/EMAIL_PASS"}).`
        );
      }
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "No se pudo habilitar la cuenta mayorista");
    } finally {
      setLoading(null);
    }
  }

  async function handleReject() {
    const reason = window.prompt(
      `¿Deseas agregar una observación opcional al rechazar la solicitud de ${userName}?`
    );
    if (reason === null) return;

    setLoading("reject");
    try {
      const res = await rejectWholesaleUser(userId, reason.trim() || undefined);
      if (res.emailSent) {
        toast.success(`Solicitud de ${userName} rechazada y notificada por correo.`);
      } else {
        toast.success(`Solicitud de ${userName} rechazada.`);
      }
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "No se pudo rechazar la solicitud");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className={`flex items-center gap-2 ${compact ? "justify-end" : ""}`}>
      <button
        type="button"
        onClick={handleApprove}
        disabled={loading !== null}
        className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
          compact ? "px-2.5 py-1.5 text-[11px]" : "px-3.5 py-2 text-xs"
        }`}
        title="Aprobar, habilitar cuenta y enviar correo automáticamente"
      >
        {loading === "approve" ? (
          <Loader2 size={14} className="animate-spin" />
        ) : (
          <CheckCircle2 size={14} />
        )}
        {compact ? "Aprobar" : "Aprobar y Habilitar"}
      </button>

      <button
        type="button"
        onClick={handleReject}
        disabled={loading !== null}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
          compact ? "px-2.5 py-1.5 text-[11px]" : "px-3 py-2 text-xs"
        }`}
        title="Rechazar solicitud mayorista"
      >
        {loading === "reject" ? (
          <Loader2 size={14} className="animate-spin" />
        ) : (
          <XCircle size={14} />
        )}
        Rechazar
      </button>
    </div>
  );
}
