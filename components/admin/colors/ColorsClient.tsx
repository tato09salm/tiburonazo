"use client";

import { useState, useMemo } from "react";
import { Plus, Pencil, Trash2, Search, Loader2, X, Palette, Filter, AlertCircle } from "lucide-react";
import { createColor, updateColor, deleteColor } from "@/actions/color.actions";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { CustomColorModal } from "@/components/admin/products/CustomColorModal";
import { toast } from "sonner";

interface Color {
  id: string;
  name: string;
  hex?: string | null;
  swatchUrl?: string | null;
  sourceImageUrl?: string | null;
  cropX?: number | null;
  cropY?: number | null;
  cropRadius?: number | null;
}

interface Props {
  initialColors: Color[];
}

export function ColorsClient({ initialColors }: Props) {
  const router = useRouter();
  const [colors, setColors] = useState<Color[]>(initialColors);
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "HEX" | "CUSTOM">("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [editingColor, setEditingColor] = useState<Color | null>(null);
  const [editingCustomColor, setEditingCustomColor] = useState<Color | null>(null);
  const [colorToDelete, setColorToDelete] = useState<Color | null>(null);
  const [name, setName] = useState("");
  const [hex, setHex] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const filteredColors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return colors
      .filter((c) => {
        const matchesSearch =
          !q ||
          c.name.toLowerCase().includes(q) ||
          (c.hex && c.hex.toLowerCase().includes(q));
        const isCustom = !!c.swatchUrl;
        const matchesType =
          typeFilter === "ALL" ||
          (typeFilter === "CUSTOM" ? isCustom : !isCustom);
        return matchesSearch && matchesType;
      })
      .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
  }, [colors, searchTerm, typeFilter]);

  const handleOpenModal = (color?: Color) => {
    setFormError(null);
    if (color?.swatchUrl) {
      setEditingCustomColor(color);
      setIsCustomModalOpen(true);
      return;
    }
    if (color) {
      setEditingColor(color);
      setName(color.name);
      setHex(color.hex || "");
    } else {
      setEditingColor(null);
      setName("");
      setHex("#000000");
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingColor(null);
    setName("");
    setHex("");
    setFormError(null);
  };

  const handleOpenDeleteModal = (color: Color) => {
    setColorToDelete(color);
    setIsDeleteModalOpen(true);
  };

  const handleCloseDeleteModal = () => {
    setIsDeleteModalOpen(false);
    setColorToDelete(null);
    setDeleteError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!name.trim()) return;

    setSubmitting(true);
    setFormError(null);
    try {
      if (editingColor) {
        const isEditingCustom = !!editingColor.swatchUrl;
        const updated = await updateColor(editingColor.id, {
          name: name.trim(),
          ...(isEditingCustom ? {} : { hex: hex.trim() || null }),
        });
        setColors(colors.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
        toast.success("Color actualizado");
      } else {
        const created = await createColor({ name: name.trim(), hex: hex.trim() || null });
        setColors([...colors, created]);
        toast.success("Color creado");
      }
      handleCloseModal();
      router.refresh();
    } catch (error) {
      console.error(error);
      const msg = error instanceof Error ? error.message : "Error al guardar el color";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCustomCreated = (color: Color) => {
    setColors((prev) => [...prev, color]);
  };

  const handleCustomUpdated = (updated: Color) => {
    setColors((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
  };

  const confirmDelete = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!colorToDelete) return;

    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteColor(colorToDelete.id);
      setColors(colors.filter((c) => c.id !== colorToDelete.id));
      toast.success("Color eliminado");
      handleCloseDeleteModal();
      router.refresh();
    } catch (error) {
      console.error(error);
      const msg = error instanceof Error ? error.message : "Error al eliminar el color";
      setDeleteError(msg);
      toast.error(msg);
      handleCloseDeleteModal();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-3xl font-bold text-gray-900">Gestionar Colores</h1>
          <p className="text-gray-500 text-sm mt-1">
            {colors.length} colores registrados · Incluye colores HEX y colores personalizados con muestras de imagen
          </p>
        </div>
      </div>

      {/* Barra superior: Buscador + Filtro Tipo + Botones */}
      <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar color por nombre o código HEX..."
            className="input pl-10 pr-8 text-sm h-10 w-full border-gray-200 focus:border-primary"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              title="Limpiar búsqueda"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="relative min-w-[165px]">
          <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "ALL" | "HEX" | "CUSTOM")}
            className="input pl-9 h-10 text-xs appearance-none cursor-pointer border-gray-200 w-full"
          >
            <option value="ALL">Todos los tipos</option>
            <option value="HEX">Solo HEX</option>
            <option value="CUSTOM">Personalizados</option>
          </select>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => { setEditingCustomColor(null); setIsCustomModalOpen(true); }}
            className="btn-secondary h-10 px-3.5 text-xs sm:text-sm flex items-center justify-center gap-2 border-dashed whitespace-nowrap flex-1 lg:flex-initial"
            title="Color basado en una imagen (estampados, mezclas, cebra, flores, etc.)"
          >
            <Palette size={15} /> + Personalizado
          </button>
          <button
            onClick={() => handleOpenModal()}
            className="btn-primary h-10 px-4 text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap flex-1 lg:flex-initial"
          >
            <Plus size={16} /> Color HEX
          </button>
        </div>
      </div>

      {/* Vista Móvil (< sm): Tarjetas limpias sin scroll horizontal */}
      <div className="sm:hidden space-y-2.5">
        {filteredColors.length === 0 ? (
          <div className="card p-8 text-center text-gray-500 text-sm">
            No se encontraron colores
          </div>
        ) : (
          filteredColors.map((color) => {
            const isCustom = !!color.swatchUrl;
            return (
              <div key={color.id} className="card p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isCustom ? (
                      <div
                        className="w-8 h-8 rounded-full border border-gray-200 bg-cover bg-center shadow-sm shrink-0"
                        style={{ backgroundImage: `url(${color.swatchUrl})` }}
                      />
                    ) : (
                      <div
                        className={cn(
                          "w-8 h-8 rounded-full border border-gray-200 shrink-0",
                          color.name.toLowerCase() === "transparente" &&
                            "bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] bg-gray-100"
                        )}
                        style={{
                          backgroundColor:
                            color.name.toLowerCase() === "transparente"
                              ? undefined
                              : color.hex || "#fff",
                        }}
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-800 text-sm truncate">{color.name}</p>
                      <p className="font-mono text-[11px] text-gray-400 uppercase">
                        {isCustom ? "Swatch imagen" : color.hex || "N/A"}
                      </p>
                    </div>
                  </div>
                  {isCustom ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-100 shrink-0">
                      <Palette size={10} /> Personalizado
                    </span>
                  ) : (
                    <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200 shrink-0">
                      HEX
                    </span>
                  )}
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                  <button
                    onClick={() => handleOpenModal(color)}
                    className="inline-flex items-center gap-1 text-xs text-primary bg-light/40 hover:bg-light px-3 py-1.5 rounded-lg transition-colors font-semibold"
                  >
                    <Pencil size={13} /> Editar
                  </button>
                  <button
                    onClick={() => handleOpenDeleteModal(color)}
                    className="inline-flex items-center gap-1 text-xs text-red-500 bg-red-50/70 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors font-semibold"
                  >
                    <Trash2 size={13} /> Eliminar
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Vista Escritorio (sm+): Tabla */}
      <div className="hidden sm:block card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-6 py-3 text-left">Lista de colores</th>
                <th className="px-6 py-3 text-left">Tipo</th>
                <th className="px-6 py-3 text-left">Muestra</th>
                <th className="px-6 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredColors.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-gray-500">
                    No se encontraron colores
                  </td>
                </tr>
              ) : (
                filteredColors.map((color) => {
                  const isCustom = !!color.swatchUrl;
                  return (
                    <tr key={color.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <span className="font-semibold text-gray-800">{color.name}</span>
                      </td>
                      <td className="px-6 py-4">
                        {isCustom ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-100">
                            <Palette size={11} /> Personalizado
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200">
                            HEX
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {isCustom ? (
                            <div
                              className={cn(
                                "w-6 h-6 rounded-full border border-gray-200 bg-cover bg-center shadow-sm shrink-0"
                              )}
                              style={{
                                backgroundImage: `url(${color.swatchUrl})`,
                              }}
                              title={color.name}
                            />
                          ) : (
                            <div
                              className={cn(
                                "w-6 h-6 rounded-full border border-gray-200 shrink-0",
                                color.name.toLowerCase() === "transparente" && "bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] bg-gray-100"
                              )}
                              style={{
                                backgroundColor:
                                  color.name.toLowerCase() === "transparente"
                                    ? undefined
                                    : (color.hex || "#fff"),
                              }}
                            />
                          )}
                          <span className="font-mono text-xs text-gray-400 uppercase">
                            {isCustom
                              ? "Swatch imagen"
                              : (color.hex || "N/A")}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => handleOpenModal(color)}
                            className="inline-flex items-center gap-1.5 text-xs text-primary hover:bg-light px-3 py-1.5 rounded-lg transition-colors font-semibold"
                          >
                            <Pencil size={14} /> Editar
                          </button>
                          <button
                            onClick={() => handleOpenDeleteModal(color)}
                            className="inline-flex items-center gap-1.5 text-xs text-red-500 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors font-semibold"
                          >
                            <Trash2 size={14} /> Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal for Add/Edit simple HEX color */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-4 border-b flex items-center justify-between bg-gray-50">
              <h2 className="font-heading font-bold text-gray-800">
                {editingColor
                  ? editingColor.swatchUrl
                    ? "Editar Color Personalizado"
                    : "Editar Color"
                  : "Agregar Color"}
              </h2>
              <button onClick={handleCloseModal} className="p-1 hover:bg-gray-200 rounded-lg transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre *</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nombre del color (Ej: Rojo, Azul Marino)"
                  className="input w-full h-10 text-sm"
                  autoFocus
                  required
                />
              </div>
              {editingColor?.swatchUrl ? (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-purple-50/60 border border-purple-100">
                  <div
                    className="w-10 h-10 rounded-full border border-purple-200 bg-cover bg-center flex-shrink-0 shadow-xs"
                    style={{ backgroundImage: `url(${editingColor.swatchUrl})` }}
                  />
                  <div className="text-xs text-purple-800">
                    <p className="font-semibold">Muestra de imagen personalizada</p>
                    <p className="text-[11px] text-purple-600">Se conservará la muestra circular actual al guardar el nombre.</p>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Color (Hex)</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={hex && /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : "#000000"}
                      onChange={(e) => setHex(e.target.value)}
                      className="w-10 h-10 p-0 border-none rounded-lg cursor-pointer bg-transparent"
                    />
                    <input
                      value={hex}
                      onChange={(e) => setHex(e.target.value)}
                      placeholder="#000000"
                      className="input flex-1 h-10 text-sm font-mono uppercase"
                      maxLength={7}
                    />
                  </div>
                </div>
              )}
              {formError && (
                <div className="p-3 bg-red-50 border border-red-100 rounded-xl flex items-start gap-2 text-left">
                  <AlertCircle size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-red-600 font-medium leading-tight">{formError}</p>
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="btn-secondary flex-1 h-11 text-sm font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting || !name.trim()}
                  className="btn-primary flex-1 h-11 text-sm font-semibold flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    "Guardar"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Color Modal (swatch based on image) */}
      <CustomColorModal
        isOpen={isCustomModalOpen}
        onClose={() => { setIsCustomModalOpen(false); setEditingCustomColor(null); }}
        onCreated={handleCustomCreated}
        onUpdated={handleCustomUpdated}
        editingColor={editingCustomColor}
        productImages={[]}
        defaultNamePrefix=""
      />

      {/* Modal for Delete Confirmation */}
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={handleCloseDeleteModal}
        onConfirm={() => confirmDelete()}
        title="Eliminar Color"
        message={`¿Estás seguro de eliminar el color "${colorToDelete?.name}"?`}
        confirmText="Eliminar"
        cancelText="Cancelar"
        type="danger"
        loading={deleting}
      />
    </div>
  );
}
