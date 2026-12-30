"use client";

import { useState } from "react";
import { LayoutGrid, PanelBottom, Megaphone, Sliders } from "lucide-react";
import { ExploreSettingsClient } from "./ExploreSettingsClient";
import { TopBarSettingsClient } from "./TopBarSettingsClient";
import type { MergedExploreSection } from "@/actions/settings.actions";
import type { TopBarConfig } from "@/lib/topbar-config";
import { cn } from "@/lib/utils";

type SettingsTab = "secciones" | "barra-superior" | "footer";

const SETTINGS_NAV: Array<{
  id: SettingsTab;
  label: string;
  description: string;
  icon: typeof LayoutGrid;
}> = [
  {
    id: "secciones",
    label: "Secciones",
    description: "Cards de Explora por sección",
    icon: LayoutGrid,
  },
  {
    id: "barra-superior",
    label: "Barra Superior",
    description: "Banner de envío gratis y avisos",
    icon: Megaphone,
  },
  {
    id: "footer",
    label: "Footer",
    description: "Pie de página, redes y contacto",
    icon: PanelBottom,
  },
];

interface Props {
  initialCards: MergedExploreSection[];
  initialTopBar: TopBarConfig;
}

export function SettingsShell({ initialCards, initialTopBar }: Props) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("secciones");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-gray-900 flex items-center gap-2">
          <Sliders size={26} className="text-primary" /> Ajustes de Tienda
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          Configura la apariencia y contenido de las secciones principales de tu tienda.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Menú lateral interno de Ajustes */}
        <aside className="md:col-span-3 card p-2 space-y-1 md:sticky md:top-6">
          {SETTINGS_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={cn(
                  "w-full flex items-start gap-3 px-3.5 py-3 rounded-xl text-left transition-all",
                  active
                    ? "bg-primary text-white shadow-sm"
                    : "text-gray-700 hover:bg-gray-50"
                )}
              >
                <Icon
                  size={18}
                  className={cn("mt-0.5 shrink-0", active ? "text-white" : "text-primary")}
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold leading-tight">{item.label}</p>
                  <p
                    className={cn(
                      "text-[11px] mt-0.5 line-clamp-1",
                      active ? "text-white/85" : "text-gray-400"
                    )}
                  >
                    {item.description}
                  </p>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Contenido según submenú seleccionado */}
        <div className="md:col-span-9 min-w-0">
          {activeTab === "secciones" && <ExploreSettingsClient initialCards={initialCards} />}

          {activeTab === "barra-superior" && (
            <TopBarSettingsClient initialConfig={initialTopBar} />
          )}

          {activeTab === "footer" && (
            <div className="card p-8 text-center space-y-2">
              <PanelBottom size={32} className="mx-auto text-primary/60" />
              <h2 className="text-lg font-bold text-gray-800">Footer</h2>
              <p className="text-sm text-gray-500 max-w-md mx-auto">
                Aquí podrás configurar los enlaces, dirección, horarios y redes sociales del pie de página.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
