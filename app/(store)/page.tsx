import { Suspense } from "react";
import { getProducts } from "@/actions/product.actions";
import { getActiveHeroSlides } from "@/actions/hero.actions";
import { ProductCardComponent } from "@/components/store/product-card";
import { ProductGridSkeleton } from "@/components/common/Skeleton";
import { HeroSlider } from "@/components/hero/HeroSlider";
import Link from "next/link";
import { ArrowRight, Zap, Truck, RotateCcw, ShieldCheck } from "lucide-react";
import { splitProductsByModel } from "@/lib/utils";
import { getExploreSettings } from "@/actions/settings.actions";

const FEATURES = [
  { icon: Truck, label: "Envíos a todo el Perú" },
  { icon: RotateCcw, label: "Devoluciones fáciles" },
  { icon: ShieldCheck, label: "Compra segura" },
  { icon: Zap, label: "Atención rápida" },
];

export const dynamic = "force-dynamic";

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
  const [heroSlides, sections] = await Promise.all([
    getActiveHeroSlides(),
    getExploreSettings(),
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

      {/* Sections grid: C1 C2 arriba / C3 C4 C5 abajo */}
      {sections.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 py-12">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="section-title">Explora por sección</h2>
              <p className="text-gray-500 text-sm mt-1">Encuentra la colección ideal según tu categoría</p>
            </div>
            <Link
              href="/productos"
              className="text-primary text-sm font-semibold hover:underline flex items-center gap-1"
            >
              Ver todo el catálogo <ArrowRight size={14} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4 md:gap-5">
            {sections.map((sec, idx) => {
              const isTopRow = idx < 2;
              const isLastOddMobile = idx === sections.length - 1 && sections.length % 2 !== 0;

              return (
                <Link
                  key={sec.id}
                  href={`/productos?section=${sec.slug}`}
                  className={`group relative overflow-hidden rounded-2xl flex flex-col justify-between p-5 md:p-6 shadow-sm hover:shadow-xl transition-all duration-500 border border-white/15 ${
                    isTopRow
                      ? "md:col-span-3 min-h-[250px] md:min-h-[320px]"
                      : "md:col-span-2 min-h-[210px] md:min-h-[250px]"
                  } ${isLastOddMobile ? "sm:col-span-2 md:col-span-2" : ""}`}
                >
                  {sec.imageUrl ? (
                    <>
                      {/* Imagen de sección full-bleed sin sombreado gris */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={sec.imageUrl}
                        alt={sec.name}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                      />
                      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 via-black/20 to-transparent pointer-events-none" />
                    </>
                  ) : (
                    <>
                      {/* Fondo elegante listo para reemplazar con imagen */}
                      <div className={`absolute inset-0 bg-gradient-to-br ${sec.gradient} transition-transform duration-700 group-hover:scale-105`} />
                      <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-white/10 blur-2xl pointer-events-none group-hover:bg-cyan-300/20 transition-colors duration-500" />
                      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />
                    </>
                  )}

                  {/* Pill superior izquierda */}
                  <div className="relative z-10">
                    {sec.badge.trim() && (
                      <span
                        className="inline-block text-[11px] font-semibold backdrop-blur-md border px-3 py-1 rounded-full shadow-xs"
                        style={{
                          color: sec.textColor || "#FFFFFF",
                          backgroundColor: "rgba(255,255,255,0.22)",
                          borderColor: "rgba(255,255,255,0.28)",
                        }}
                      >
                        {sec.badge}
                      </span>
                    )}
                  </div>

                  {/* Contenido inferior */}
                  <div className="relative z-10 pt-6" style={{ color: sec.textColor || "#FFFFFF" }}>
                    <h3 className="font-heading text-2xl md:text-[26px] font-extrabold tracking-tight drop-shadow-sm transition-colors">
                      {sec.name}
                    </h3>
                    {sec.subtitle.trim() && (
                      <p className="text-xs md:text-sm opacity-90 mt-0.5 line-clamp-1">
                        {sec.subtitle}
                      </p>
                    )}
                    <span
                      className="inline-flex items-center gap-1.5 mt-3 px-4 py-1.5 rounded-full backdrop-blur-md border text-xs font-semibold group-hover:translate-x-0.5 transition-all"
                      style={{
                        color: sec.textColor || "#FFFFFF",
                        backgroundColor: "rgba(255,255,255,0.18)",
                        borderColor: "rgba(255,255,255,0.28)",
                      }}
                    >
                      Explorar sección <ArrowRight size={13} />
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
