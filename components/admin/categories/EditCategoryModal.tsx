"use client";

import { useState, useEffect } from "react";
import { updateCategory } from "@/actions/category.actions";
import { useRouter } from "next/navigation";
import { Pencil, X, Loader2, Save } from "lucide-react";
import { CategoryImageUpload } from "./CategoryImageUpload";

interface Props {
  id: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
  parentCategories?: Array<{ id: string; name: string }>;
  hasChildren?: boolean;
}

export function EditCategoryModal({
  id,
  name: initialName,
  description: initialDescription = "",
  imageUrl: initialImageUrl = "",
  parentId: initialParentId = "",
  parentCategories = [],
  hasChildren = false,
}: Props) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription || "");
  const [imageUrl, setImageUrl] = useState(initialImageUrl || "");
  const [parentId, setParentId] = useState(initialParentId || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync state whenever modal opens or props change
  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setDescription(initialDescription || "");
      setImageUrl(initialImageUrl || "");
      setParentId(initialParentId || "");
      setError(null);
    }
  }, [isOpen, initialName, initialDescription, initialImageUrl, initialParentId]);

  // Candidates for parent category (exclude current category)
  const availableParents = parentCategories.filter((c) => c.id !== id);

  const hasChanges =
    name.trim() !== initialName ||
    description.trim() !== (initialDescription || "").trim() ||
    (imageUrl || "") !== (initialImageUrl || "") ||
    (parentId || "") !== (initialParentId || "");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    setError(null);
    try {
      await updateCategory(id, {
        name: name.trim(),
        description: description.trim() || null,
        imageUrl: imageUrl.trim() || null,
        parentId: parentId ? parentId : null,
      });
      setIsOpen(false);
      router.refresh();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Error al actualizar la categoría");
    } finally {
      setLoading(false);
    }
  }

  function handleCancel() {
    setIsOpen(false);
    setError(null);
    setName(initialName);
    setDescription(initialDescription || "");
    setImageUrl(initialImageUrl || "");
    setParentId(initialParentId || "");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="text-gray-300 hover:text-blue-500 transition-colors p-1.5 rounded-lg hover:bg-blue-50"
        title="Editar categoría"
      >
        <Pencil size={15} />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in duration-200 max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="p-4 border-b flex items-center justify-between bg-gray-50 flex-shrink-0">
              <div>
                <h3 className="font-heading font-bold text-gray-800">Editar Categoría</h3>
                <p className="text-xs text-gray-400 mt-0.5">Modifica el nombre, imagen, descripción y jerarquía</p>
              </div>
              <button
                type="button"
                onClick={handleCancel}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-200 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
              {/* Nombre */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wider">
                  Nombre de la Categoría *
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Ropa Deportiva, Accesorios..."
                  className="input w-full h-11 text-sm"
                  autoFocus
                  required
                />
              </div>

              {/* Categoría Padre */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wider">
                  Categoría Padre (Jerarquía)
                </label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  disabled={hasChildren}
                  className="input w-full h-11 text-sm bg-white disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                >
                  <option value="">Ninguna (Categoría principal)</option>
                  {availableParents.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-gray-400 mt-1">
                  {hasChildren
                    ? "Esta categoría ya tiene subcategorías, por lo que debe mantenerse como categoría principal."
                    : "Si seleccionas una categoría padre, esta categoría pasará a ser una subcategoría."}
                </p>
              </div>

              {/* Descripción */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wider">
                  Descripción
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Breve resumen o descripción de la categoría..."
                  className="input w-full text-sm resize-none py-2.5"
                />
              </div>

              {/* Imagen con subida de archivo y URL */}
              <CategoryImageUpload
                value={imageUrl}
                onChange={(url) => setImageUrl(url)}
                disabled={loading}
              />

              {/* Error */}
              {error && (
                <div className="p-3 bg-red-50 border border-red-100 rounded-xl flex items-start gap-2 text-left">
                  <X size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-red-600 font-medium leading-tight">
                    {error}
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="btn-secondary flex-1 h-11 text-sm font-semibold"
                  disabled={loading}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading || !name.trim() || !hasChanges}
                  className="btn-primary flex-1 h-11 text-sm font-semibold flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <Save size={18} />
                  )}
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
