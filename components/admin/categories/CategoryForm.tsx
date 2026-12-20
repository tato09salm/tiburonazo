"use client";

import { useState } from "react";
import { createCategory } from "@/actions/category.actions";
import { useRouter } from "next/navigation";
import { Loader2, PlusCircle, AlertCircle } from "lucide-react";
import { CategoryImageUpload } from "./CategoryImageUpload";

interface Cat {
  id: string;
  name: string;
}

interface CategoryFormProps {
  parentCategories: Cat[];
  onSuccess?: () => void;
}

export function CategoryForm({ parentCategories, onSuccess }: CategoryFormProps) {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", description: "", imageUrl: "", parentId: "" });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;

    setLoading(true);
    setError(null);
    try {
      await createCategory({
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        imageUrl: form.imageUrl.trim() || undefined,
        parentId: form.parentId.trim() || undefined,
      });
      setSuccess(true);
      setForm({ name: "", description: "", imageUrl: "", parentId: "" });
      setTimeout(() => {
        setSuccess(false);
        router.refresh();
        onSuccess?.();
      }, 900);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Error al crear la categoría");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Nombre */}
      <div>
        <label className="block text-xs font-semibold text-gray-700 mb-1 uppercase tracking-wider">
          Nombre *
        </label>
        <input
          value={form.name}
          onChange={update("name")}
          required
          className="input text-sm w-full"
          placeholder="Ej: Ropa de baño"
        />
      </div>

      {/* Descripción */}
      <div>
        <label className="block text-xs font-semibold text-gray-700 mb-1 uppercase tracking-wider">
          Descripción
        </label>
        <textarea
          value={form.description}
          onChange={update("description")}
          className="input text-sm w-full resize-none py-2"
          rows={2}
          placeholder="Descripción breve..."
        />
      </div>

      {/* Subida o URL de imagen */}
      <CategoryImageUpload
        value={form.imageUrl}
        onChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
        disabled={loading}
      />

      {/* Error */}
      {error && (
        <div className="p-3 bg-red-50 border border-red-100 rounded-xl flex items-start gap-2 text-left">
          <AlertCircle size={16} className="text-red-500 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-red-600 font-medium leading-tight">
            {error}
          </p>
        </div>
      )}

      {/* Botón Submit */}
      <button
        type="submit"
        disabled={loading || !form.name.trim()}
        className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-semibold text-sm transition-all ${
          success ? "bg-green-500 text-white" : "btn-primary"
        }`}
      >
        {loading ? (
          <Loader2 size={16} className="animate-spin" />
        ) : success ? (
          "✓ Creada con éxito"
        ) : (
          <>
            <PlusCircle size={16} />
            Crear categoría
          </>
        )}
      </button>
    </form>
  );
}
