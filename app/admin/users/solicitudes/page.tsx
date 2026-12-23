import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getWholesaleRequests } from "@/actions/admin.actions";
import { WholesaleRequestActions } from "@/components/admin/WholesaleRequestActions";
import {
  ArrowLeft,
  Handshake,
  Mail,
  Phone,
  FileText,
  Building2,
  MapPin,
  Clock,
  CheckCircle2,
  XCircle,
  Inbox,
} from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Solicitudes Mayoristas - Admin",
};

interface Props {
  searchParams: Promise<{
    tab?: string;
  }>;
}

export default async function WholesaleRequestsPage({ searchParams }: Props) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    redirect("/admin/dashboard");
  }

  const sp = await searchParams;
  const rawTab = (sp.tab || "PENDING").toUpperCase();
  const activeTab: "PENDING" | "APPROVED" | "REJECTED" | "ALL" =
    rawTab === "APPROVED" || rawTab === "REJECTED" || rawTab === "ALL"
      ? rawTab
      : "PENDING";

  const { requests, pendingCount, approvedCount, rejectedCount } =
    await getWholesaleRequests(activeTab);

  const tabs = [
    {
      key: "PENDING" as const,
      label: "Pendientes",
      count: pendingCount,
      badgeClass: "bg-amber-100 text-amber-800",
    },
    {
      key: "APPROVED" as const,
      label: "Aprobadas",
      count: approvedCount,
      badgeClass: "bg-emerald-100 text-emerald-800",
    },
    {
      key: "REJECTED" as const,
      label: "Rechazadas",
      count: rejectedCount,
      badgeClass: "bg-red-100 text-red-700",
    },
    {
      key: "ALL" as const,
      label: "Todas",
      count: pendingCount + approvedCount + rejectedCount,
      badgeClass: "bg-slate-100 text-slate-700",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/admin/users"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline mb-1"
          >
            <ArrowLeft size={14} /> Volver a Usuarios
          </Link>
          <h1 className="font-heading text-3xl font-bold text-gray-900 flex items-center gap-2.5">
            <Handshake size={28} className="text-primary" />
            Solicitudes de Socios Mayoristas
          </h1>
          <p className="text-gray-500 text-sm">
            Al aprobar una solicitud, la cuenta mayorista se habilita y se envía automáticamente un correo electrónico al solicitante.
          </p>
        </div>
      </div>

      {/* Pestañas de filtro */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <Link
              key={tab.key}
              href={`/admin/users/solicitudes?tab=${tab.key}`}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                isActive
                  ? "bg-primary text-white shadow-sm"
                  : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                  isActive ? "bg-white/20 text-white" : tab.badgeClass
                }`}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Listado de solicitudes */}
      {requests.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {requests.map((reqUser) => {
            const fullName =
              [reqUser.firstName, reqUser.lastName].filter(Boolean).join(" ") ||
              reqUser.email;
            const app = reqUser.wholesaleApplication;
            const isPending = reqUser.wholesaleStatus === "PENDING";
            const isApproved = reqUser.wholesaleStatus === "APPROVED";

            return (
              <div
                key={reqUser.id}
                className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Encabezado de tarjeta */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-bold text-slate-900 text-base truncate">
                        {fullName}
                      </h2>
                      <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 truncate">
                        <Mail size={13} className="shrink-0 text-slate-400" />
                        <span>{reqUser.email}</span>
                      </p>
                    </div>

                    {isPending ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 shrink-0">
                        <Clock size={12} /> Pendiente
                      </span>
                    ) : isApproved ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 shrink-0">
                        <CheckCircle2 size={12} /> Aprobada
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-100 text-red-700 shrink-0">
                        <XCircle size={12} /> Rechazada
                      </span>
                    )}
                  </div>

                  {/* Datos de la solicitud */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700 bg-slate-50 rounded-xl p-3.5 border border-slate-100">
                    <p className="flex items-center gap-2">
                      <FileText size={14} className="text-slate-400 shrink-0" />
                      <span>
                        <strong>DNI / RUC:</strong> {app?.document || "No indicado"}
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Phone size={14} className="text-slate-400 shrink-0" />
                      <span>
                        <strong>Teléfono:</strong> {app?.phone || reqUser.phone || "No indicado"}
                      </span>
                    </p>
                    {app?.businessName && (
                      <p className="flex items-center gap-2">
                        <Building2 size={14} className="text-slate-400 shrink-0" />
                        <span className="truncate">
                          <strong>Negocio:</strong> {app.businessName}
                        </span>
                      </p>
                    )}
                    {app?.city && (
                      <p className="flex items-center gap-2">
                        <MapPin size={14} className="text-slate-400 shrink-0" />
                        <span>
                          <strong>Ciudad:</strong> {app.city}
                        </span>
                      </p>
                    )}
                  </div>

                  {app?.message && (
                    <div className="text-xs text-slate-600 bg-slate-50/70 rounded-xl p-3 border border-slate-100 italic">
                      &ldquo;{app.message}&rdquo;
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                    <span>
                      Solicitado: {new Date(reqUser.createdAt).toLocaleString("es-PE")}
                    </span>
                    {app?.reviewedAt && (
                      <span>
                        Revisado: {new Date(app.reviewedAt).toLocaleString("es-PE")}
                      </span>
                    )}
                  </div>
                </div>

                {/* Acciones */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  {isPending ? (
                    <WholesaleRequestActions userId={reqUser.id} userName={fullName} />
                  ) : (
                    <span className="text-xs text-slate-500">
                      {isApproved
                        ? "Cuenta habilitada y correo de confirmación enviado."
                        : "Solicitud rechazada."}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 p-16 text-center shadow-sm">
          <Inbox size={48} className="mx-auto text-gray-300 mb-3" />
          <p className="text-base font-bold text-gray-700">
            No hay solicitudes en esta categoría
          </p>
          <p className="text-sm text-gray-400 mt-1">
            Cuando un cliente solicite registrarse como Socio Mayorista, aparecerá aquí para su aprobación.
          </p>
        </div>
      )}
    </div>
  );
}
