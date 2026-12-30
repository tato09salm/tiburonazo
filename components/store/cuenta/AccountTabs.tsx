"use client";

import {
  ShoppingBag,
  UserCircle,
  MessageCircle,
  Clock,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { AccountSidebar } from "./AccountSidebar";
import { OrdersView, type AccountOrderItem } from "./OrdersView";
import { PersonalDataView } from "./PersonalDataView";
import { AddressesView } from "./AddressesView";
import { CONFIRMED_PURCHASE_STATUSES } from "@/lib/order-helpers";
import { formatPrice } from "@/lib/utils";

interface DBAddress {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  reference: string | null;
  ubigeo: string;
  isDefault: boolean;
  userId: string;
  createdAt: Date;
}

interface Props {
  activeTab: string;
  activeSubtab: string;
  userData: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    document?: string;
  };
  orders: AccountOrderItem[];
  initialAddresses: DBAddress[];
}

export function AccountTabs({
  activeTab,
  activeSubtab,
  userData,
  orders,
  initialAddresses,
}: Props) {
  const confirmedCount = orders.filter((o) =>
    CONFIRMED_PURCHASE_STATUSES.includes(o.status)
  ).length;
  const activePendingOrder = orders.find(
    (o) => o.status === "PENDIENTE_PAGO" || o.status === "PENDIENTE"
  );
  const latestExpiredOrder = !activePendingOrder
    ? orders.find((o) => o.status === "EXPIRADO")
    : undefined;

  return (
    <div className="space-y-6">
      {/* NOTIFICACIÓN DE ENGANCHE (si tiene pedido sin pagar activo o vencido) */}
      {activePendingOrder && (
        <div className="rounded-3xl bg-gradient-to-r from-amber-50 via-orange-50/70 to-emerald-50 border border-amber-200/80 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Clock size={22} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-slate-900">
                ¡Tu pedido {activePendingOrder.code} te está esperando!
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Reservamos tu stock ({formatPrice(activePendingOrder.total)}
                {activePendingOrder.isQuotePending ? " + envío" : ""})
                {activePendingOrder.expiresAt
                  ? ` hasta el ${new Date(
                      activePendingOrder.expiresAt
                    ).toLocaleString("es-PE", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}`
                  : " por 24 horas"}
                . Coordina el pago por WhatsApp para que el vendedor registre tu compra antes de que venza tu reserva.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={activePendingOrder.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm transition-colors"
            >
              <MessageCircle size={15} /> Completar por WhatsApp
            </a>
            <Link
              href={`/pedido/${activePendingOrder.code}`}
              className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-white border border-amber-200 text-slate-700 hover:bg-amber-50 text-xs font-bold transition-colors"
            >
              Ver <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      )}

      {!activePendingOrder && latestExpiredOrder && activeTab !== "pedidos" && (
        <div className="rounded-3xl bg-gradient-to-r from-sky-50 to-cyan-50/60 border border-sky-200/80 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <Sparkles size={21} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-slate-900">
                ¿Aún te interesan los productos de tu pedido {latestExpiredOrder.code}?
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Tu reserva de 24 horas venció, pero puedes volver a agregarlos a tu carrito en 1 clic antes de que se agoten.
              </p>
            </div>
          </div>
          <Link
            href="?tab=pedidos"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-extrabold shadow-sm transition-colors"
          >
            Retomar compra <ArrowRight size={14} />
          </Link>
        </div>
      )}

      {/* Navbar Superior Centrado */}
      <div className="flex justify-center">
        <div className="inline-flex p-1.5 bg-gray-100 rounded-2xl border border-gray-200/60 shadow-inner">
          <Link
            href="?tab=cuenta&subtab=datos"
            className={`flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
              activeTab === "cuenta"
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <UserCircle size={18} />
            Mi Cuenta
          </Link>
          <Link
            href="?tab=pedidos"
            className={`flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
              activeTab === "pedidos"
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <ShoppingBag size={18} />
            Mis Compras
            {confirmedCount > 0 && (
              <span className="ml-1 px-2 py-0.5 text-[11px] font-bold bg-emerald-100 text-emerald-700 rounded-md">
                {confirmedCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Vista de Contenido según la pestaña activa */}
      {activeTab === "pedidos" ? (
        <div className="animate-in fade-in duration-200">
          <OrdersView orders={orders} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 items-start animate-in fade-in duration-200">
          <div className="md:col-span-1">
            <AccountSidebar activeSubtab={activeSubtab} />
          </div>

          <div className="md:col-span-3 bg-white border border-gray-100 shadow-sm rounded-3xl p-6 min-h-[400px]">
            {activeSubtab === "datos" && (
              <PersonalDataView userData={userData} />
            )}

            {activeSubtab === "direcciones" && (
              <AddressesView
                initialAddresses={initialAddresses}
                userData={userData}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
