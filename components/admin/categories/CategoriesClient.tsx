"use client";

import { useState, useMemo } from "react";
import { CategoryForm } from "./CategoryForm";
import { DeleteCategoryButton } from "./DeleteCategoryButton";
import { EditCategoryModal } from "./EditCategoryModal";
import { FolderOpen, Plus, Search, Tag, X } from "lucide-react";

interface CategoryChild {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  parentId: string | null;
  _count?: { products: number };
}

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  parentId: string | null;
  children: CategoryChild[];
  _count?: { products: number };
}

interface Props {
  categories: CategoryItem[];
}

export function CategoriesClient({ categories }: Props) {
  const [search, setSearch] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const totalCount = useMemo(
    () => categories.reduce((acc, c) => acc + 1 + (c.children?.length || 0), 0),
    [categories]
  );

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;

    return categories
      .map((cat) => {
        const parentMatches =
          cat.name.toLowerCase().includes(q) ||
          cat.slug.toLowerCase().includes(q) ||
          (cat.description || "").toLowerCase().includes(q);

        const matchingChildren = (cat.children || []).filter(
          (ch) =>
            ch.name.toLowerCase().includes(q) ||
            ch.slug.toLowerCase().includes(q) ||
            (ch.description || "").toLowerCase().includes(q)
        );

        if (parentMatches) return cat;
        if (matchingChildren.length > 0) return { ...cat, children: matchingChildren };
        return null;
      })
      .filter((c): c is CategoryItem => c !== null);
  }, [categories, search]);

  const formatProdCount = (count: number) =>
    `${count} ${count === 1 ? "producto" : "productos"}`;

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold text-gray-900">Categorías</h1>
          <p className="text-gray-500 text-sm mt-1">
            {categories.length} principales · {totalCount} en total
          </p>
        </div>
      </div>

      {/* Barra superior: Buscador + Botón Crear */}
      <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar categoría por nombre, slug o descripción..."
            className="input pl-10 pr-8 h-10 text-sm w-full border-gray-200 focus:border-primary"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              title="Limpiar búsqueda"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="btn-primary h-10 px-4 text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <Plus size={16} /> Crear categoría
        </button>
      </div>

      {/* Lista de categorías a ancho completo */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-heading text-lg font-bold">Lista de categorías</h2>
          <span className="text-xs text-gray-400 font-medium">
            Mostrando {filteredCategories.length} de {categories.length} principales
          </span>
        </div>

        <div className="divide-y divide-gray-100">
          {filteredCategories.length === 0 ? (
            <div className="px-6 py-12 text-center text-gray-400">
              <FolderOpen size={36} className="mx-auto mb-2 opacity-30" />
              <p className="font-medium text-gray-500">
                {search ? "No se encontraron categorías con esa búsqueda" : "No hay categorías registradas"}
              </p>
              <p className="text-xs mt-1">
                {search
                  ? "Prueba con otro término o limpia el buscador."
                  : "Haz clic en \"Crear categoría\" para agregar la primera."}
              </p>
            </div>
          ) : (
            filteredCategories.map((cat) => {
              const prodCount = cat._count?.products ?? 0;
              return (
                <div key={cat.id} className="px-6 py-4 hover:bg-gray-50/50 transition-colors">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-gray-100 border border-gray-200/80 overflow-hidden flex items-center justify-center text-primary flex-shrink-0">
                        {cat.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={cat.imageUrl}
                            alt={cat.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <FolderOpen size={18} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-gray-900 truncate">{cat.name}</p>
                          <span className="text-[11px] text-gray-400 font-mono bg-gray-100 px-1.5 py-0.5 rounded">
                            {cat.slug}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {formatProdCount(prodCount)}
                          {cat.children?.length > 0 &&
                            ` · ${cat.children.length} ${cat.children.length === 1 ? "subcategoría" : "subcategorías"}`}
                        </p>
                        {cat.description && (
                          <p className="text-xs text-gray-400 truncate max-w-2xl mt-0.5">
                            {cat.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <EditCategoryModal
                        id={cat.id}
                        name={cat.name}
                        description={cat.description}
                        imageUrl={cat.imageUrl}
                        parentId={cat.parentId}
                        parentCategories={categories}
                        hasChildren={(cat.children?.length ?? 0) > 0}
                      />
                      <DeleteCategoryButton id={cat.id} name={cat.name} />
                    </div>
                  </div>

                  {cat.children?.length > 0 && (
                    <div className="ml-8 pl-6 border-l-2 border-gray-100 mt-3 space-y-2">
                      {cat.children.map((child) => {
                        const childCount = child._count?.products ?? 0;
                        return (
                          <div
                            key={child.id}
                            className="flex items-center justify-between py-1 px-2 rounded-lg hover:bg-white transition-colors group"
                          >
                            <div className="flex items-center gap-2.5 text-sm text-gray-600 min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center text-gray-400 flex-shrink-0">
                                {child.imageUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={child.imageUrl}
                                    alt={child.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <FolderOpen size={13} />
                                )}
                              </div>
                              <div className="min-w-0">
                                <span className="font-medium text-gray-800 truncate">{child.name}</span>
                                <span className="text-xs text-gray-400 font-mono ml-1.5">
                                  ({child.slug})
                                </span>
                                <span className="text-xs text-gray-400 ml-2">
                                  · {formatProdCount(childCount)}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex-shrink-0">
                              <EditCategoryModal
                                id={child.id}
                                name={child.name}
                                description={child.description}
                                imageUrl={child.imageUrl}
                                parentId={child.parentId}
                                parentCategories={categories}
                              />
                              <DeleteCategoryButton id={child.id} name={child.name} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Modal: Crear Categoría */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in duration-200 max-h-[90vh] flex flex-col">
            <div className="p-4 border-b flex items-center justify-between bg-gray-50 flex-shrink-0">
              <div className="flex items-center gap-2">
                <Tag size={18} className="text-primary" />
                <div>
                  <h3 className="font-heading font-bold text-gray-800">Nueva categoría</h3>
                  <p className="text-xs text-gray-400">Agrega una categoría para organizar tu catálogo</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-200 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              <CategoryForm
                parentCategories={categories}
                onSuccess={() => setIsCreateOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
