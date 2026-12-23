import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getUsers } from "@/actions/admin.actions";
import { CreateUserModal } from "@/components/admin/CreateUserModal";
import { UserRowActions } from "@/components/admin/UserRowActions";
import { Pagination } from "@/components/admin/Pagination";
import { UserFilters } from "@/components/admin/UserFilters";
import { ROLE_BADGE_STYLES, ROLE_LABELS } from "@/lib/role-labels";
import { Users, Bell } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Usuarios - Admin" };

interface Props {
  searchParams: Promise<{
    page?: string;
    search?: string;
    role?: string;
    status?: string;
  }>;
}

export default async function AdminUsersPage({ searchParams }: Props) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    redirect("/admin/dashboard");
  }

  const params = await searchParams;
  const currentPage = Number(params.page) || 1;
  const search = params.search;
  const role = params.role;
  const status = params.status;

  const {
    users,
    totalPages,
    totalFiltered,
    globalCount,
    pendingWholesaleCount,
  } = await getUsers(currentPage, 10, search, role, status);

  return (
    <div className="space-y-6 relative z-0">
      {/* Cabecera con Botón de Solicitudes (con notificación) y Botón Crear Usuario (modal) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold text-gray-900 flex items-center gap-2">
            <Users size={28} className="text-primary" /> Usuarios
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            {globalCount} usuarios registrados
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Botón Solicitudes con indicador de notificación */}
          <Link
            href="/admin/users/solicitudes"
            className="relative inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-sm font-semibold transition-colors shadow-sm"
          >
            <Bell
              size={17}
              className={pendingWholesaleCount > 0 ? "text-amber-600 animate-pulse" : "text-amber-600"}
            />
            <span>Solicitudes</span>
            {pendingWholesaleCount > 0 ? (
              <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-600 text-white text-xs font-extrabold shadow-sm">
                {pendingWholesaleCount > 99 ? "99+" : pendingWholesaleCount}
              </span>
            ) : (
              <span className="inline-flex items-center justify-center min-w-[20px] h-[20px] px-1 rounded-full bg-amber-200/80 text-amber-800 text-[11px] font-bold">
                0
              </span>
            )}
          </Link>

          {/* Botón Crear Usuario (abre Modal) */}
          <CreateUserModal />
        </div>
      </div>

      {/* Filtros */}
      <UserFilters />

      {/* Lista general de usuarios (ancho completo, 6 columnas exactas) */}
      <div className="flex flex-col gap-4">
        <div className="card overflow-hidden shadow-sm border border-gray-100 bg-white rounded-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase font-bold tracking-wider">
                <tr>
                  <th className="px-6 py-4">Nombres</th>
                  <th className="px-6 py-4">Apellidos</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Tipo / Rol</th>
                  <th className="px-6 py-4 text-center">Estado</th>
                  <th className="px-6 py-4 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.length > 0 ? (
                  users.map((u) => (
                    <tr
                      key={u.id}
                      className={`hover:bg-gray-50/50 transition-colors ${
                        !u.isActive ? "bg-gray-50/70 opacity-80" : ""
                      }`}
                    >
                      <td className="px-6 py-4 font-semibold text-gray-800">
                        {u.firstName ? (
                          u.firstName
                        ) : (
                          <span className="text-gray-400 italic font-normal">—</span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-gray-700">
                        {u.lastName ? (
                          u.lastName
                        ) : (
                          <span className="text-gray-400 italic">—</span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-gray-600">{u.email}</td>

                      {/* TIPO / ROL: solo etiqueta (se edita desde la acción Editar) */}
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-bold uppercase tracking-wide ${
                            ROLE_BADGE_STYLES[u.role] ?? ROLE_BADGE_STYLES.CLIENTE
                          }`}
                        >
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>

                      {/* ESTADO: Activo o Eliminado (Inactivo) */}
                      <td className="px-6 py-4 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            u.isActive
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                              u.isActive ? "bg-green-500" : "bg-red-500"
                            }`}
                          />
                          {u.isActive ? "Activo" : "Eliminado"}
                        </span>
                      </td>

                      {/* ACCIÓN: solo iconos (Editar y Eliminar/Activar) */}
                      <td className="px-6 py-4 text-right">
                        <UserRowActions
                          user={{
                            id: u.id,
                            firstName: u.firstName,
                            lastName: u.lastName,
                            email: u.email,
                            phone: u.phone,
                            role: u.role,
                            isActive: u.isActive,
                          }}
                          isCurrentAdmin={session.user.id === u.id}
                        />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center justify-center text-gray-400">
                        <Users size={48} className="mb-2 opacity-20" />
                        <p className="text-base font-medium">Sin resultados</p>
                        <p className="text-sm">
                          No hay usuarios que coincidan con los filtros
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-gray-50">
            <Pagination totalPages={totalPages} />
          </div>
        </div>

        <div className="flex flex-col items-center sm:flex-row sm:justify-center px-2 gap-2">
          <p className="text-gray-400 font-bold text-[11px] uppercase tracking-widest">
            Mostrando {users.length} de {totalFiltered} resultados encontrados
          </p>
        </div>
      </div>
    </div>
  );
}
