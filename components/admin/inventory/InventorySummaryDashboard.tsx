"use client";

import { useState, useMemo } from "react";
import { CalendarDays, Search, Package, ArrowDown, ArrowUp, Scale, FilterX } from "lucide-react";
import { cn } from "@/lib/utils";

interface VariantRow {
  id: string;
  sku: string | null;
  modelo?: string | null;
  estampado?: string | null;
  stock: number;
  product: { id: string; title: string; code?: string | null };
  color?: { name: string } | null;
  size?: { label: string } | null;
}

interface MoveRow {
  id: string;
  variantId: string;
  date: Date | string;
  type: "ENTRADA" | "SALIDA";
  quantity: number;
  reason?: string | null;
}

interface Props {
  variants: VariantRow[];
  moves: MoveRow[];
}

function getMonthStartString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

function getTodayString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function InventorySummaryDashboard({ variants, moves }: Props) {
  const [selectedProductId, setSelectedProductId] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState(getMonthStartString());
  const [endDate, setEndDate] = useState(getTodayString());

  const products = useMemo(() => {
    const map = new Map<string, { id: string; title: string }>();
    for (const v of variants) {
      if (v.product && !map.has(v.product.id)) {
        map.set(v.product.id, { id: v.product.id, title: v.product.title });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.title.localeCompare(b.title, "es"));
  }, [variants]);

  const rows = useMemo(() => {
    let startTs: number | null = null;
    if (startDate) {
      const [y, m, d] = startDate.split("-").map(Number);
      startTs = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
    }
    let endTs: number | null = null;
    if (endDate) {
      const [y, m, d] = endDate.split("-").map(Number);
      endTs = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
    }

    const statsByVariant = new Map<
      string,
      { inicial: number; adicional: number; ventas: number; retiro: number }
    >();

    for (const move of moves) {
      const ts = new Date(move.date).getTime();
      if (startTs && ts < startTs) continue;
      if (endTs && ts > endTs) continue;

      const current = statsByVariant.get(move.variantId) || {
        inicial: 0,
        adicional: 0,
        ventas: 0,
        retiro: 0,
      };
      const reason = (move.reason || "").toUpperCase();

      if (move.type === "ENTRADA") {
        if (reason === "INICIAL") current.inicial += move.quantity;
        else current.adicional += move.quantity;
      } else {
        if (reason === "VENTAS") current.ventas += move.quantity;
        else current.retiro += move.quantity;
      }

      statsByVariant.set(move.variantId, current);
    }

    const q = searchTerm.trim().toLowerCase();

    return variants
      .filter((v) => {
        if (selectedProductId !== "ALL" && v.product.id !== selectedProductId) return false;
        if (!q) return true;
        const text = [
          v.product.title,
          v.product.code,
          v.sku,
          v.modelo,
          v.estampado,
          v.color?.name,
          v.size?.label,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return text.includes(q);
      })
      .map((v) => {
        const s = statsByVariant.get(v.id) || {
          inicial: 0,
          adicional: 0,
          ventas: 0,
          retiro: 0,
        };
        const entradas = s.inicial + s.adicional;
        const salidas = s.ventas + s.retiro;
        const neto = entradas - salidas;
        return {
          ...v,
          ...s,
          entradas,
          salidas,
          neto,
        };
      });
  }, [variants, moves, selectedProductId, searchTerm, startDate, endDate]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        entradas: acc.entradas + r.entradas,
        salidas: acc.salidas + r.salidas,
        neto: acc.neto + r.neto,
        stock: acc.stock + r.stock,
      }),
      { entradas: 0, salidas: 0, neto: 0, stock: 0 }
    );
  }, [rows]);

  const resetFilters = () => {
    setSelectedProductId("ALL");
    setSearchTerm("");
    setStartDate(getMonthStartString());
    setEndDate(getTodayString());
  };

  return (
    <div className="space-y-4">
      {/* Filtros estilo Dashboard de Inventario */}
      <div className="px-4 sm:px-6 pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Producto</label>
          <select
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            className="w-full h-10 px-3 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-700 outline-none focus:border-primary"
          >
            <option value="ALL">Todos los productos</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Buscar variante / talla</label>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="SKU, talla, color, modelo..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-gray-50 border border-gray-200 text-xs font-medium text-gray-700 outline-none focus:border-primary"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Fecha Desde</label>
          <div className="relative flex items-center">
            <CalendarDays size={14} className="absolute left-3 text-gray-400 pointer-events-none" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-700 outline-none focus:border-primary"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Fecha Hasta</label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 flex items-center">
              <CalendarDays size={14} className="absolute left-3 text-gray-400 pointer-events-none" />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-700 outline-none focus:border-primary"
              />
            </div>
            <button
              type="button"
              onClick={resetFilters}
              title="Restablecer filtros del mes"
              className="h-10 px-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-500 transition-colors"
            >
              <FilterX size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Totales del rango: Entradas = Inicial + Adicional | Salidas = Ventas + Retiro */}
      <div className="px-4 sm:px-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3 rounded-xl bg-green-50/70 border border-green-100">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-green-700 uppercase">
            <ArrowDown size={12} /> Entradas (Ini + Adi)
          </div>
          <p className="text-xl font-black text-green-800 mt-1">+{totals.entradas}</p>
        </div>
        <div className="p-3 rounded-xl bg-red-50/70 border border-red-100">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-red-700 uppercase">
            <ArrowUp size={12} /> Salidas (Vta + Ret)
          </div>
          <p className="text-xl font-black text-red-800 mt-1">-{totals.salidas}</p>
        </div>
        <div className="p-3 rounded-xl bg-slate-100/80 border border-slate-200">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-600 uppercase">
            <Scale size={12} /> Neto (Ing - Sal)
          </div>
          <p className={cn("text-xl font-black mt-1", totals.neto < 0 ? "text-red-600" : "text-slate-900")}>
            {totals.neto > 0 ? `+${totals.neto}` : totals.neto}
          </p>
        </div>
        <div className="p-3 rounded-xl bg-cyan-50/70 border border-cyan-100">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-primary uppercase">
            <Package size={12} /> Stock Actual Almacén
          </div>
          <p className="text-xl font-black text-gray-900 mt-1">{totals.stock}</p>
        </div>
      </div>

      {/* Vista Móvil (< sm) */}
      <div className="sm:hidden divide-y divide-gray-100 border-t border-gray-100">
        {rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-400">No hay variantes para mostrar.</div>
        ) : (
          rows.map((r) => {
            const details = [r.modelo, r.color?.name, r.size?.label].filter(Boolean).join(" · ");
            return (
              <div key={r.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-gray-800 truncate">{r.product.title}</p>
                    <p className="text-[11px] text-gray-500 truncate">{details || "Estándar"}</p>
                    <p className="text-[10px] font-mono text-gray-400">SKU: {r.sku || "—"}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-cyan-50 text-primary text-xs font-black shrink-0">
                    Stock: {r.stock}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[10px] pt-1">
                  <div className="bg-green-50/70 p-2 rounded-lg text-center">
                    <span className="block text-green-700 font-bold">ENTRADAS</span>
                    <span className="font-black text-green-800 text-xs">+{r.entradas}</span>
                  </div>
                  <div className="bg-red-50/70 p-2 rounded-lg text-center">
                    <span className="block text-red-700 font-bold">SALIDAS</span>
                    <span className="font-black text-red-800 text-xs">-{r.salidas}</span>
                  </div>
                  <div className="bg-gray-100 p-2 rounded-lg text-center">
                    <span className="block text-gray-600 font-bold">NETO</span>
                    <span className={cn("font-black text-xs", r.neto < 0 ? "text-red-600" : "text-gray-900")}>
                      {r.neto > 0 ? `+${r.neto}` : r.neto}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Vista Escritorio (sm+) */}
      <div className="hidden sm:block overflow-x-auto border-t border-gray-100">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50/70 text-[10px] font-black text-gray-500 uppercase tracking-wider border-b border-gray-100">
              <th className="px-5 py-3">Producto / Variante</th>
              <th className="px-3 py-3 text-center text-green-700">Inicial</th>
              <th className="px-3 py-3 text-center text-green-700">Adicional</th>
              <th className="px-3 py-3 text-center bg-green-50/60 text-green-800">Entradas</th>
              <th className="px-3 py-3 text-center text-red-600">Ventas</th>
              <th className="px-3 py-3 text-center text-red-600">Retiro</th>
              <th className="px-3 py-3 text-center bg-red-50/60 text-red-800">Salidas</th>
              <th className="px-3 py-3 text-center bg-slate-100/70 text-slate-800">Neto</th>
              <th className="px-4 py-3 text-center bg-cyan-50/60 text-primary">Stock Actual</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 text-xs">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-6 py-10 text-center text-gray-400">
                  No hay variantes para los filtros seleccionados.
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const details = [r.modelo, r.color?.name, r.size?.label].filter(Boolean).join(" · ");
                return (
                  <tr key={r.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="px-5 py-2.5">
                      <p className="font-bold text-gray-800 leading-tight">{r.product.title}</p>
                      <p className="text-[11px] text-gray-500">{details || "Estándar"}</p>
                      <p className="text-[9px] font-mono text-gray-400">SKU: {r.sku || "—"}</p>
                    </td>
                    <td className="px-3 py-2.5 text-center font-medium text-gray-600">{r.inicial}</td>
                    <td className="px-3 py-2.5 text-center font-medium text-gray-600">{r.adicional}</td>
                    <td className="px-3 py-2.5 text-center font-black text-green-700 bg-green-50/30">
                      +{r.entradas}
                    </td>
                    <td className="px-3 py-2.5 text-center font-medium text-gray-600">{r.ventas}</td>
                    <td className="px-3 py-2.5 text-center font-medium text-gray-600">{r.retiro}</td>
                    <td className="px-3 py-2.5 text-center font-black text-red-700 bg-red-50/30">
                      -{r.salidas}
                    </td>
                    <td
                      className={cn(
                        "px-3 py-2.5 text-center font-black bg-slate-50/70",
                        r.neto < 0 ? "text-red-600" : "text-slate-900"
                      )}
                    >
                      {r.neto > 0 ? `+${r.neto}` : r.neto}
                    </td>
                    <td className="px-4 py-2.5 text-center font-black text-primary bg-cyan-50/20">
                      {r.stock}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
