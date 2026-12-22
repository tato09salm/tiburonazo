"use client";

import { useState } from "react";
import { BarChart3, History, Plus } from "lucide-react";
import { InventoryModal } from "./InventoryModal";
import { InventoryKardexTable } from "./InventoryKardexTable";
import { InventorySummaryDashboard } from "./InventorySummaryDashboard";
import { cn } from "@/lib/utils";

interface Props {
  moves: any[];
  variants: any[];
}

export function InventoryTabsClient({ moves, variants }: Props) {
  const [activeTab, setActiveTab] = useState<"dashboard" | "kardex">("dashboard");

  return (
    <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">
      {/* TOOLBAR SUPERIOR */}
      <div className="px-4 sm:px-6 py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab("dashboard")}
            className={cn(
              "flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all",
              activeTab === "dashboard"
                ? "bg-white text-primary shadow-sm"
                : "text-gray-500 hover:text-gray-800"
            )}
          >
            <BarChart3 size={15} />
            Resumen de Stock
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("kardex")}
            className={cn(
              "flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all",
              activeTab === "kardex"
                ? "bg-white text-primary shadow-sm"
                : "text-gray-500 hover:text-gray-800"
            )}
          >
            <History size={15} />
            Movimientos (Kardex)
          </button>
        </div>

        <InventoryModal>
          <button className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1a1a2e] text-white rounded-xl text-xs font-black shadow-lg shadow-blue-900/10 group transition-all duration-300 ease-in-out hover:bg-primary hover:shadow-primary/20 active:scale-95">
            <Plus
              size={16}
              className="transition-transform duration-500 ease-out group-hover:rotate-90"
            />
            <span>REGISTRAR MOVIMIENTO</span>
          </button>
        </InventoryModal>
      </div>

      {activeTab === "dashboard" ? (
        <InventorySummaryDashboard variants={variants} moves={moves} />
      ) : (
        <div className="p-1">
          <InventoryKardexTable initialMoves={moves} />
        </div>
      )}
    </div>
  );
}
