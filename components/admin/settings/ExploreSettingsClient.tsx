"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Save,
  Loader2,
  UploadCloud,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Sliders,
  Image as ImageIcon,
} from "lucide-react";
import { saveExploreSettings, type MergedExploreSection } from "@/actions/settings.actions";
import { cn } from "@/lib/utils";

interface Props {
  initialCards: MergedExploreSection[];
}

export function ExploreSettingsClient({ initialCards }: Props) {
  const router = useRouter();
  const [cards, setCards] = useState<MergedExploreSection[]>(initialCards);
  const [saving, setSaving] = useState(false);
  const [uploadingSlug, setUploadingSlug] = useState<string | null>(null);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  function updateCard(index: number, patch: Partial<MergedExploreSection>) {
    setCards((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  function moveCard(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= cards.length) return;
    setCards((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next.map((c, idx) => ({ ...c, order: idx + 1 }));
    });
  }

  async function handleImageUpload(index: number, file: File) {
    const card = cards[index];
    if (!file.type.startsWith("image/")) {
      toast.error("El archivo debe ser una imagen");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("La imagen no debe superar los 10MB");
      return;
    }

    setUploadingSlug(card.slug);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "sections");

      const res = await fetch("/api/upload", { method: "POST", body: formData });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Error al subir la imagen");
      }
      const data = await res.json();
      if (!data.url) throw new Error("No se recibió la URL de la imagen");

      updateCard(index, { imageUrl: data.url });
      toast.success(`Imagen subida para ${card.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al subir imagen");
    } finally {
      setUploadingSlug(null);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      await saveExploreSettings(
        cards.map((c, idx) => ({
          slug: c.slug,
          badge: c.badge,
          subtitle: c.subtitle,
          imageUrl: c.imageUrl,
          gradient: c.gradient,
          textColor: c.textColor || "#FFFFFF",
          order: idx + 1,
        }))
      );
      toast.success("Ajustes de Explora por sección guardados");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al guardar los ajustes");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Cards de Explora por sección</h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Personaliza el orden (C1–C5), imagen, etiqueta, subtítulo y color de texto de las secciones del inicio.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="btn-primary h-10 px-5 text-sm font-bold flex items-center justify-center gap-2 shrink-0"
        >
          {saving ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />}
          Guardar cambios
        </button>
      </div>

      {/* Lista de cards configurables */}
      <div className="space-y-5">
        {cards.map((card, idx) => {
          const isTopRow = idx < 2;
          const isUploading = uploadingSlug === card.slug;

          return (
            <div
              key={card.id}
              className="card p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              {/* Preview en vivo */}
              <div className="lg:col-span-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wide",
                      isTopRow
                        ? "bg-cyan-50 text-primary border border-cyan-200"
                        : "bg-gray-100 text-gray-600"
                    )}
                  >
                    {isTopRow ? `Fila Superior · C${idx + 1}` : `Fila Inferior · C${idx + 1}`}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveCard(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-30"
                      title="Subir posición"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveCard(idx, 1)}
                      disabled={idx === cards.length - 1}
                      className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-30"
                      title="Bajar posición"
                    >
                      <ArrowDown size={14} />
                    </button>
                  </div>
                </div>

                {/* Card Preview */}
                <div className="relative overflow-hidden rounded-2xl min-h-[200px] flex flex-col justify-between p-5 text-white shadow-sm border border-gray-200">
                  {card.imageUrl ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={card.imageUrl}
                        alt={card.name}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
                    </>
                  ) : (
                    <>
                      <div className={`absolute inset-0 bg-gradient-to-br ${card.gradient}`} />
                      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
                    </>
                  )}

                  <div className="relative z-10">
                    {card.badge.trim() && (
                      <span
                        className="inline-block text-[11px] font-semibold backdrop-blur-md border px-3 py-1 rounded-full"
                        style={{
                          color: card.textColor || "#FFFFFF",
                          backgroundColor: "rgba(255,255,255,0.22)",
                          borderColor: "rgba(255,255,255,0.28)",
                        }}
                      >
                        {card.badge}
                      </span>
                    )}
                  </div>

                  <div className="relative z-10 pt-6" style={{ color: card.textColor || "#FFFFFF" }}>
                    <h3 className="font-heading text-2xl font-extrabold tracking-tight drop-shadow-sm">
                      {card.name}
                    </h3>
                    {card.subtitle.trim() && (
                      <p className="text-xs opacity-90 mt-0.5 line-clamp-1">{card.subtitle}</p>
                    )}
                    <span
                      className="inline-flex items-center gap-1.5 mt-3 px-4 py-1.5 rounded-full backdrop-blur-md border text-xs font-semibold"
                      style={{
                        color: card.textColor || "#FFFFFF",
                        backgroundColor: "rgba(255,255,255,0.18)",
                        borderColor: "rgba(255,255,255,0.28)",
                      }}
                    >
                      Explorar sección <ArrowRight size={13} />
                    </span>
                  </div>
                </div>
              </div>

              {/* Controles de edición */}
              <div className="lg:col-span-7 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Etiqueta superior (opcional)
                    </label>
                    <input
                      type="text"
                      value={card.badge}
                      onChange={(e) => updateCard(idx, { badge: e.target.value })}
                      placeholder="Ej: Nueva Colección"
                      className="input text-sm h-10"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Subtítulo descriptivo
                    </label>
                    <input
                      type="text"
                      value={card.subtitle}
                      onChange={(e) => updateCard(idx, { subtitle: e.target.value })}
                      placeholder="Ej: Trajes de baño, polos UV y shorts"
                      className="input text-sm h-10"
                    />
                  </div>
                </div>

                {/* Color de letra */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                    Color de letra
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="color"
                      value={card.textColor || "#FFFFFF"}
                      onChange={(e) => updateCard(idx, { textColor: e.target.value })}
                      className="w-9 h-9 rounded-lg border border-gray-200 cursor-pointer p-0.5 bg-white"
                      title="Elegir color personalizado"
                    />
                    {[
                      { label: "Blanco", hex: "#FFFFFF" },
                      { label: "Oscuro", hex: "#0F172A" },
                      { label: "Cian", hex: "#11ABC4" },
                    ].map((preset) => (
                      <button
                        key={preset.hex}
                        type="button"
                        onClick={() => updateCard(idx, { textColor: preset.hex })}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all",
                          (card.textColor || "#FFFFFF").toUpperCase() === preset.hex
                            ? "border-primary bg-light/30 text-primary font-bold"
                            : "border-gray-200 text-gray-600 hover:bg-gray-50"
                        )}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-gray-300"
                          style={{ backgroundColor: preset.hex }}
                        />
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Imagen de fondo */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-gray-600">
                    Imagen de fondo (recomendado 1200 × 675 px)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      ref={(el) => {
                        fileInputs.current[card.slug] = el;
                      }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageUpload(idx, file);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputs.current[card.slug]?.click()}
                      disabled={isUploading}
                      className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-semibold text-gray-700 transition-colors shrink-0"
                    >
                      {isUploading ? (
                        <Loader2 size={15} className="animate-spin text-primary" />
                      ) : (
                        <UploadCloud size={15} className="text-primary" />
                      )}
                      {isUploading ? "Subiendo..." : "Subir imagen"}
                    </button>

                    <div className="relative flex-1">
                      <ImageIcon
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                      />
                      <input
                        type="text"
                        value={card.imageUrl || ""}
                        onChange={(e) => updateCard(idx, { imageUrl: e.target.value || null })}
                        placeholder="O pega una URL / ruta (/uploads/sections/...)"
                        className="input pl-9 text-xs h-10 w-full"
                      />
                    </div>

                    {card.imageUrl && (
                      <button
                        type="button"
                        onClick={() => updateCard(idx, { imageUrl: null })}
                        className="inline-flex items-center justify-center gap-1.5 px-3 h-10 rounded-xl text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition-colors shrink-0"
                        title="Quitar imagen"
                      >
                        <Trash2 size={14} /> Quitar
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
