import type { Role, WholesaleStatus } from "@prisma/client";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrador",
  VENDEDOR: "Vendedor",
  CLIENTE: "Cliente Minorista",
  DISTRIBUIDOR: "Cliente Mayorista",
};

export const ROLE_BADGE_STYLES: Record<Role, string> = {
  ADMIN: "bg-purple-100 text-purple-700 border-purple-200",
  VENDEDOR: "bg-blue-100 text-blue-700 border-blue-200",
  DISTRIBUIDOR: "bg-teal-100 text-teal-700 border-teal-200",
  CLIENTE: "bg-gray-100 text-gray-700 border-gray-200",
};

export const WHOLESALE_STATUS_LABELS: Record<WholesaleStatus, string> = {
  NONE: "—",
  PENDING: "Pendiente de aprobación",
  APPROVED: "Socio habilitado",
  REJECTED: "Solicitud rechazada",
};

export const WHOLESALE_STATUS_STYLES: Record<WholesaleStatus, string> = {
  NONE: "bg-gray-100 text-gray-600",
  PENDING: "bg-amber-100 text-amber-800 border border-amber-200",
  APPROVED: "bg-emerald-100 text-emerald-800 border border-emerald-200",
  REJECTED: "bg-red-100 text-red-700 border border-red-200",
};

export const AUTH_ERROR_MESSAGES: Record<string, string> = {
  password_required:
    "Los administradores y vendedores deben iniciar sesión ingresando su correo electrónico y contraseña.",
  wholesale_pending:
    "Tu solicitud como Cliente Mayorista (Socio) está pendiente de aprobación por el administrador. Te avisaremos por correo cuando tu cuenta sea habilitada.",
  wholesale_rejected:
    "Tu solicitud como Cliente Mayorista no fue aprobada. Si necesitas más información, contáctanos directamente.",
  inactive_user:
    "Tu cuenta está desactivada. Contacta al administrador para más información.",
  AccessDenied:
    "No tienes permiso para iniciar sesión con esta cuenta.",
  CredentialsSignin:
    "Correo electrónico o contraseña incorrectos.",
};
