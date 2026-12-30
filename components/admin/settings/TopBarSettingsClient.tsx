"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Save, Loader2, Truck, Phone } from "lucide-react";
import { saveTopBarSettings } from "@/actions/settings.actions";
import type { TopBarConfig } from "@/lib/topbar-config";

const TOPBAR_COLOR_PRESETS = [
  { label: "Cian Tiburonazo", bgColor: "#11ABC4", textColor: "#FFFFFF" },
  { label: "Turquesa Oceánico", bgColor: "#00828A", textColor: "#FFFFFF" },
  { label: "Azul Marino Náutico", bgColor: "#0A223B", textColor: "#FFFFFF" },
  { label: "Coral Atardecer", bgColor: "#FF5E3A", textColor: "#FFFFFF" },
];

interface Props {
  initialConfig: TopBarConfig;
}

export function TopBarSettingsClient({ initialConfig }: Props) {
  const router = useRouter();
  const [config, setConfig] = useState<TopBarConfig>(initialConfig);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await saveTopBarSettings(config);
      toast.success("Barra superior actualizada");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al guardar cambios");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Barra Superior (Top Bar)</h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Personaliza el mensaje de oferta o envío gratis y el teléfono en la parte superior de la tienda.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-primary h-10 px-5 text-sm font-bold flex items-center justify-center gap-2 shrink-0"
        >
          {saving ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />}
          Guardar cambios
        </button>
      </div>

      {/* Vista previa en vivo */}
      <div className="card p-4 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
            Vista previa en vivo
          </span>
          <span className="text-[11px] font-semibold text-gray-400">
            {config.isActive ? "Visible" : "Oculta"}
          </span>
        </div>

        <div
          className="rounded-xl py-2 px-4 text-xs sm:text-sm flex flex-wrap items-center justify-center gap-3 sm:gap-4 font-medium transition-opacity"
          style={{
            backgroundColor: config.bgColor,
            color: config.textColor,
            opacity: config.isActive ? 1 : 0.4,
          }}
        >
          {config.promoMessage.trim() && (
            <div className="flex items-center gap-1.5 text-center">
              <Truck size={14} className="shrink-0" />
              <span>{config.promoMessage}</span>
            </div>
          )}
          {config.promoMessage.trim() && config.showPhone && config.phone.trim() && (
            <span className="opacity-50 hidden sm:inline">·</span>
          )}
          {config.showPhone && config.phone.trim() && (
            <div className="flex items-center gap-1.5 shrink-0">
              <Phone size={14} />
              <span>WhatsApp: {config.phone}</span>
            </div>
          )}
        </div>
      </div>

      {/* Formulario */}
      <div className="card p-5 sm:p-6 space-y-5">
        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <p className="text-sm font-bold text-gray-800">Mostrar barra superior</p>
            <p className="text-xs text-gray-500">Activa o desactiva el anuncio superior en toda la tienda.</p>
          </div>
          <input
            type="checkbox"
            checked={config.isActive}
            onChange={(e) => setConfig((c) => ({ ...c, isActive: e.target.checked }))}
            className="w-5 h-5 accent-primary cursor-pointer"
          />
        </label>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1.5">
            Mensaje de oferta / anuncio
          </label>
          <input
            type="text"
            value={config.promoMessage}
            onChange={(e) => setConfig((c) => ({ ...c, promoMessage: e.target.value }))}
            placeholder="Ej: ¡Envío GRATIS a todo el Perú por compras mayores a S/ 200!"
            className="input text-sm h-10"
          />
        </div>

        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 space-y-3">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-xs font-bold text-gray-800">Mostrar WhatsApp en la barra</p>
              <p className="text-[11px] text-gray-500">Activa o desactiva el número junto al anuncio.</p>
            </div>
            <input
              type="checkbox"
              checked={config.showPhone}
              onChange={(e) => setConfig((c) => ({ ...c, showPhone: e.target.checked }))}
              className="w-4 h-4 accent-primary cursor-pointer"
            />
          </label>

          {config.showPhone && (
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Número de WhatsApp
              </label>
              <input
                type="text"
                value={config.phone}
                onChange={(e) => setConfig((c) => ({ ...c, phone: e.target.value }))}
                placeholder="Ej: 943-679-570"
                className="input text-sm h-10 bg-white"
              />
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-2">
            Sugerencias rápidas de color
          </label>
          <div className="flex flex-wrap gap-2">
            {TOPBAR_COLOR_PRESETS.map((preset) => {
              const isSelected =
                config.bgColor.toUpperCase() === preset.bgColor &&
                config.textColor.toUpperCase() === preset.textColor;
              return (
                <button
                  key={preset.bgColor}
                  type="button"
                  onClick={() =>
                    setConfig((c) => ({
                      ...c,
                      bgColor: preset.bgColor,
                      textColor: preset.textColor,
                    }))
                  }
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                    isSelected
                      ? "border-primary bg-light/30 text-primary"
                      : "border-gray-200 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-black/10 shrink-0"
                    style={{ backgroundColor: preset.bgColor }}
                  />
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">
              Color de fondo
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={config.bgColor}
                onChange={(e) => setConfig((c) => ({ ...c, bgColor: e.target.value }))}
                className="w-10 h-10 rounded-lg border border-gray-200 cursor-pointer p-0.5 bg-white shrink-0"
              />
              <input
                type="text"
                value={config.bgColor}
                onChange={(e) => setConfig((c) => ({ ...c, bgColor: e.target.value }))}
                className="input text-xs font-mono h-10"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">
              Color de letra
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={config.textColor}
                onChange={(e) => setConfig((c) => ({ ...c, textColor: e.target.value }))}
                className="w-10 h-10 rounded-lg border border-gray-200 cursor-pointer p-0.5 bg-white shrink-0"
              />
              <input
                type="text"
                value={config.textColor}
                onChange={(e) => setConfig((c) => ({ ...c, textColor: e.target.value }))}
                className="input text-xs font-mono h-10"
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
