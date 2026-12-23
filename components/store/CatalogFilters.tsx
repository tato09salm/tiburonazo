"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal, X, Search } from "lucide-react";
import { cn } from "@/lib/utils";

interface SectionItem {
  id: string;
  name: string;
  slug: string;
}

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
}

interface Props {
  sections: SectionItem[];
  categories: CategoryItem[];
  activeSection?: string;
  activeCategory?: string;
  activeSearch?: string;
  minPrice?: string;
  maxPrice?: string;
  outlet?: boolean;
}

export function CatalogFilters({
  sections,
  categories,
  activeSection = "",
  activeCategory = "",
  activeSearch = "",
  minPrice = "",
  maxPrice = "",
  outlet = false,
}: Props) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const [search, setSearch] = useState(activeSearch);
  const [section, setSection] = useState(activeSection);
  const [categorySlug, setCategorySlug] = useState(activeCategory);
  const [minP, setMinP] = useState(minPrice);
  const [maxP, setMaxP] = useState(maxPrice);

  useEffect(() => {
    setSearch(activeSearch);
    setSection(activeSection);
    setCategorySlug(activeCategory);
    setMinP(minPrice);
    setMaxP(maxPrice);
  }, [activeSearch, activeSection, activeCategory, minPrice, maxPrice]);

  function buildAndPush(overrides?: Partial<{
    search: string;
    section: string;
    categorySlug: string;
    minP: string;
    maxP: string;
  }>) {
    const next = {
      search: overrides?.search ?? search,
      section: overrides?.section ?? section,
      categorySlug: overrides?.categorySlug ?? categorySlug,
      minP: overrides?.minP ?? minP,
      maxP: overrides?.maxP ?? maxP,
    };

    const qs = new URLSearchParams();
    if (next.search.trim()) qs.set("search", next.search.trim());
    if (next.section) qs.set("section", next.section);
    if (next.categorySlug) qs.set("categorySlug", next.categorySlug);
    if (next.minP) qs.set("minPrice", next.minP);
    if (next.maxP) qs.set("maxPrice", next.maxP);

    const query = qs.toString();
    router.push(query ? `/productos?${query}` : "/productos");
  }

  function handleReset() {
    setSearch("");
    setSection("");
    setCategorySlug("");
    setMinP("");
    setMaxP("");
    setMobileOpen(false);
    router.push("/productos");
  }

  const activeCount =
    (activeSearch ? 1 : 0) +
    (activeSection ? 1 : 0) +
    (activeCategory ? 1 : 0) +
    (minPrice || maxPrice ? 1 : 0) +
    (outlet ? 1 : 0);

  const isSectionSelected = (s: SectionItem) =>
    activeSection.toLowerCase() === s.slug.toLowerCase() ||
    activeSection.toLowerCase() === s.name.toLowerCase() ||
    activeSection.toLowerCase() === s.id.toLowerCase();

  const filterFormContent = (isMobile: boolean) => (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        buildAndPush();
        if (isMobile) setMobileOpen(false);
      }}
      className="space-y-6"
    >
      {/* Buscar */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">Buscar</label>
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nombre del producto..."
            className="input pl-9 pr-8 text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                if (!isMobile) buildAndPush({ search: "" });
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Sección */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">Sección</label>
        <div className="space-y-1.5">
          <label className="flex items-center gap-2 cursor-pointer py-0.5">
            <input
              type="radio"
              name={isMobile ? "section-mobile" : "section-desktop"}
              checked={!section}
              onChange={() => {
                setSection("");
                if (!isMobile) buildAndPush({ section: "" });
              }}
              className="accent-primary"
            />
            <span className={cn("text-sm", !section && "font-semibold text-primary")}>Todas</span>
          </label>
          {sections.map((s) => {
            const selected =
              section.toLowerCase() === s.slug.toLowerCase() ||
              section.toLowerCase() === s.name.toLowerCase() ||
              section.toLowerCase() === s.id.toLowerCase();
            return (
              <label key={s.id} className="flex items-center gap-2 cursor-pointer py-0.5">
                <input
                  type="radio"
                  name={isMobile ? "section-mobile" : "section-desktop"}
                  checked={selected}
                  onChange={() => {
                    setSection(s.slug);
                    if (!isMobile) buildAndPush({ section: s.slug });
                  }}
                  className="accent-primary"
                />
                <span className={cn("text-sm", selected && "font-semibold text-primary")}>
                  {s.name}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Categoría */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">Categoría</label>
        <select
          value={categorySlug}
          onChange={(e) => {
            const val = e.target.value;
            setCategorySlug(val);
            if (!isMobile) buildAndPush({ categorySlug: val });
          }}
          className="input text-sm"
        >
          <option value="">Todas</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Precio */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">Precio (S/.)</label>
        <div className="flex gap-2">
          <input
            type="number"
            placeholder="Mín"
            value={minP}
            onChange={(e) => setMinP(e.target.value)}
            className="input text-sm w-1/2"
            min={0}
          />
          <input
            type="number"
            placeholder="Máx"
            value={maxP}
            onChange={(e) => setMaxP(e.target.value)}
            className="input text-sm w-1/2"
            min={0}
          />
        </div>
      </div>

      <button type="submit" className="btn-primary w-full flex items-center justify-center gap-2">
        <SlidersHorizontal size={16} /> {isMobile ? "Aplicar filtros" : "Filtrar"}
      </button>

      {activeCount > 0 && (
        <button
          type="button"
          onClick={handleReset}
          className="block w-full text-center text-sm text-gray-400 hover:text-primary"
        >
          Limpiar filtros
        </button>
      )}
    </form>
  );

  return (
    <>
      {/* Barra móvil (< md): Botón Filtros + Pills rápidas de Sección */}
      <div className="md:hidden mb-4 space-y-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 shadow-xs shrink-0"
          >
            <SlidersHorizontal size={15} className="text-primary" />
            Filtros
            {activeCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-primary text-white">
                {activeCount}
              </span>
            )}
          </button>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={() => buildAndPush({ section: "" })}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors",
                !activeSection
                  ? "bg-primary text-white border-primary"
                  : "bg-white text-gray-600 border-gray-200"
              )}
            >
              Todas
            </button>
            {sections.map((s) => {
              const selected = isSectionSelected(s);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => buildAndPush({ section: s.slug })}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors",
                    selected
                      ? "bg-primary text-white border-primary"
                      : "bg-white text-gray-600 border-gray-200"
                  )}
                >
                  {s.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Drawer móvil */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative ml-auto w-80 max-w-[85vw] bg-white h-full p-5 overflow-y-auto shadow-2xl z-10">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-gray-100">
              <h2 className="font-bold text-gray-900">Filtros</h2>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>
            {filterFormContent(true)}
          </div>
        </div>
      )}

      {/* Sidebar Escritorio (md+) */}
      <aside className="hidden md:block w-60 flex-shrink-0">
        <div className="sticky top-24">{filterFormContent(false)}</div>
      </aside>
    </>
  );
}
