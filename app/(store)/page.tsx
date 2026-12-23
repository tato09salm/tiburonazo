import { Suspense } from "react";
import { getProducts } from "@/actions/product.actions";
import { getActiveHeroSlides } from "@/actions/hero.actions";
import { ProductCardComponent } from "@/components/store/product-card";
import { ProductGridSkeleton } from "@/components/common/Skeleton";
import { HeroSlider } from "@/components/hero/HeroSlider";
import Link from "next/link";
import { ArrowRight, Zap, Truck, RotateCcw, ShieldCheck } from "lucide-react";
import { splitProductsByModel } from "@/lib/utils";

import { getCategories } from "@/actions/category.actions";

const FEATURES = [
  { icon: Truck, label: "Envíos a todo el Perú" },
  { icon: RotateCcw, label: "Devoluciones fáciles" },
  { icon: ShieldCheck, label: "Compra segura" },
  { icon: Zap, label: "Atención rápida" },
];

const FALLBACK_GRADIENTS = [
  "from-blue-600 via-primary to-indigo-800",
  "from-cyan-600 via-teal-600 to-blue-800",
  "from-indigo-600 via-purple-600 to-primary",
  "from-blue-700 via-sky-600 to-cyan-500",
  "from-slate-800 via-blue-900 to-primary",
  "from-primary via-blue-600 to-teal-700",
];

async function FeaturedProducts() {
  const { products } = await getProducts({ featured: true, limit: 8 });
  const cards = splitProductsByModel(products);
  if (!cards.length) return null;
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {cards.map((p) => (
        <ProductCardComponent key={p.id} product={p} />
      ))}
    </div>
  );
}

async function NewArrivals() {
  const { products } = await getProducts({ limit: 4 });
  const cards = splitProductsByModel(products);
  if (!cards.length) return null;
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {cards.map((p) => (
        <ProductCardComponent key={p.id} product={p} />
      ))}
    </div>
  );
}

export default async function HomePage() {
  const [heroSlides, categories] = await Promise.all([
    getActiveHeroSlides(),
    getCategories(),
  ]);

  return (
    <div>
      {/* Hero Banner */}
      <HeroSlider slides={heroSlides as any} />

      {/* Features strip */}
      <section className="bg-bg py-6 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {FEATURES.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-3 justify-center md:justify-start">
                <div className="w-10 h-10 rounded-xl bg-light flex items-center justify-center text-primary flex-shrink-0">
                  <Icon size={20} />
                </div>
                <span className="text-sm font-semibold text-gray-700">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Category grid */}
      {categories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 py-12">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="section-title">Explora por categoría</h2>
              <p className="text-gray-500 text-sm mt-1">Encuentra el equipamiento perfecto para tus entrenamientos</p>
            </div>
            <Link
              href="/productos"
              className="text-primary text-sm font-semibold hover:underline flex items-center gap-1"
            >
              Ver todo el catálogo <ArrowRight size={14} />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-4 md:gap-6">
            {categories.map((cat, idx) => {
              const fallbackGradient = FALLBACK_GRADIENTS[idx % FALLBACK_GRADIENTS.length];
              const productCount = (cat as { _count?: { products: number } })._count?.products ?? 0;

              return (
                <Link
                  key={cat.id}
                  href={`/categoria/${cat.slug}`}
                  className="group relative overflow-hidden rounded-2xl min-h-[150px] md:min-h-[190px] flex flex-col justify-end p-5 md:p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-slate-200/50"
                >
                  {cat.imageUrl ? (
                    <>
                      {/* Real Category Image */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={cat.imageUrl}
                        alt={cat.name}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      {/* Gradient overlay for text contrast */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15 group-hover:via-black/50 transition-colors" />
                    </>
                  ) : (
                    /* Fallback gradient */
                    <div className={`absolute inset-0 bg-gradient-to-br ${fallbackGradient} opacity-95 group-hover:opacity-100 transition-opacity`} />
                  )}

                  {/* Card Content */}
                  <div className="relative z-10 text-white">
                    {productCount > 0 && (
                      <span className="inline-block text-[11px] font-medium bg-white/20 backdrop-blur-md px-2 py-0.5 rounded-full mb-1.5 text-white/90">
                        {productCount} {productCount === 1 ? "producto" : "productos"}
                      </span>
                    )}
                    <h3 className="font-heading text-lg md:text-2xl font-bold tracking-tight text-white drop-shadow-sm group-hover:text-cyan-200 transition-colors">
                      {cat.name}
                    </h3>
                    <span className="text-xs text-white/80 flex items-center gap-1 mt-1 font-medium group-hover:translate-x-1 transition-transform">
                      Ver productos <ArrowRight size={13} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured products */}
      <section className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="section-title">Destacados</h2>
          <Link href="/productos?featured=true" className="text-primary text-sm font-semibold hover:underline flex items-center gap-1">
            Ver todos <ArrowRight size={14} />
          </Link>
        </div>
        <Suspense fallback={<ProductGridSkeleton count={8} />}>
          <FeaturedProducts />
        </Suspense>
      </section>

      {/* Promo banner */}
      <section className="bg-gradient-to-r from-primary to-secondary text-white py-12 my-8">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-4xl font-bold">¿Buscas algo personalizado?</h2>
            <p className="mt-2 text-white/80">Uniformes de equipo, bordados, sublimados y más.</p>
          </div>
          <Link href="/categoria/personalizados" className="bg-white text-primary font-bold px-8 py-3 rounded-xl hover:shadow-lg transition-shadow flex-shrink-0">
            Cotizar ahora
          </Link>
        </div>
      </section>

      {/* New arrivals */}
      <section className="max-w-7xl mx-auto px-4 py-8 pb-16">
        <div className="flex items-center justify-between mb-6">
          <h2 className="section-title">Recién llegados</h2>
          <Link href="/productos" className="text-primary text-sm font-semibold hover:underline flex items-center gap-1">
            Ver todos <ArrowRight size={14} />
          </Link>
        </div>
        <Suspense fallback={<ProductGridSkeleton count={4} />}>
          <NewArrivals />
        </Suspense>
      </section>
    </div>
  );
}
