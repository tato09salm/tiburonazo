import { Suspense } from "react";
import { ProductGrid } from "@/components/store/product-grid";
import { CatalogFilters } from "@/components/store/CatalogFilters";
import { ProductGridSkeleton } from "@/components/common/Skeleton";
import { getAllCategories } from "@/actions/category.actions";
import { getSections } from "@/actions/section.actions";
import Link from "next/link";
import { X } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Productos" };

interface Props {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}

export default async function ProductsPage({ searchParams }: Props) {
  const params = await searchParams;
  const [categories, sections] = await Promise.all([
    getAllCategories(),
    getSections(),
  ]);

  const activeSectionSlug = params.section || params.gender || params.sectionSlug || "";
  const activeCategorySlug = params.categorySlug || params.category || "";

  const filters = {
    categorySlug: activeCategorySlug || undefined,
    sectionSlug: activeSectionSlug || undefined,
    search: params.search,
    minPrice: params.minPrice ? Number(params.minPrice) : undefined,
    maxPrice: params.maxPrice ? Number(params.maxPrice) : undefined,
    outlet: params.outlet === "true" ? true : undefined,
    featured: params.featured === "true" ? true : undefined,
  };

  const activeSectionName = sections.find(
    (s) =>
      s.slug.toLowerCase() === activeSectionSlug.toLowerCase() ||
      s.name.toLowerCase() === activeSectionSlug.toLowerCase() ||
      s.id.toLowerCase() === activeSectionSlug.toLowerCase()
  )?.name;

  const activeCategoryName = categories.find(
    (c) =>
      c.slug.toLowerCase() === activeCategorySlug.toLowerCase() ||
      c.id.toLowerCase() === activeCategorySlug.toLowerCase()
  )?.name;

  const hasAnyFilter = !!(
    params.search ||
    activeSectionSlug ||
    activeCategorySlug ||
    params.minPrice ||
    params.maxPrice ||
    params.outlet === "true"
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
        <div>
          <h1 className="section-title">
            {params.search ? `Resultados para "${params.search}"` : "Todos los productos"}
          </h1>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        <CatalogFilters
          sections={sections.filter((s) => s.isActive)}
          categories={categories}
          activeSection={activeSectionSlug}
          activeCategory={activeCategorySlug}
          activeSearch={params.search || ""}
          minPrice={params.minPrice || ""}
          maxPrice={params.maxPrice || ""}
          outlet={params.outlet === "true"}
        />

        {/* Products */}
        <div className="flex-1 min-w-0">
          {hasAnyFilter && (
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {activeSectionName && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light/50 text-primary text-xs font-semibold">
                  Sección: {activeSectionName}
                </span>
              )}
              {activeCategoryName && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light/50 text-primary text-xs font-semibold">
                  Categoría: {activeCategoryName}
                </span>
              )}
              {(params.minPrice || params.maxPrice) && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light/50 text-primary text-xs font-semibold">
                  Precio: {params.minPrice ? `S/ ${params.minPrice}` : "S/ 0"} –{" "}
                  {params.maxPrice ? `S/ ${params.maxPrice}` : "∞"}
                </span>
              )}
              <Link
                href="/productos"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs text-gray-500 hover:text-red-500 hover:bg-red-50 transition-colors"
              >
                <X size={12} /> Limpiar filtros
              </Link>
            </div>
          )}

          <Suspense fallback={<ProductGridSkeleton />}>
            <ProductGrid {...filters} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
