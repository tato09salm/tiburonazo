import { getInventoryMoves, getInventoryStats, getInventoryVariants } from "@/actions/admin.actions";
import { Warehouse } from "lucide-react";
import { InventoryStatsCards } from "@/components/admin/inventory/InventoryStatsCards";
import { InventoryTabsClient } from "@/components/admin/inventory/InventoryTabsClient";

export default async function InventoryPage() {
  const [moves, stats, variants] = await Promise.all([
    getInventoryMoves(),
    getInventoryStats(),
    getInventoryVariants(),
  ]);

  return (
    <div className="space-y-4 pb-10 max-w-[1600px] mx-auto animate-in fade-in duration-500">

      {/* HEADER*/}
      <div className="font-heading text-2xl sm:text-3xl font-bold text-gray-900 flex items-center gap-2">
        <Warehouse size={28} className="text-primary" /> Inventario
      </div>

      {/* KPIs*/}
      <section>
        <InventoryStatsCards stats={stats} />
      </section>

      {/* CONTENEDOR PRINCIPAL: RESUMEN DASHBOARD + KARDEX */}
      <InventoryTabsClient moves={moves} variants={variants} />

    </div>
  );
}