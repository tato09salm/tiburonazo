import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number): string {
  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    minimumFractionDigits: 2,
  }).format(price);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ñ/g, "n")
    .replace(/[^a-z0-9 -]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

export function generateSKU(
  productCode: string,
  variant: { modelo?: string | null; estampado?: string | null; diseno?: string | null; color?: string | null; size?: string | null }
): string {
  const parts = [productCode.trim()];
  if (variant.modelo) parts.push(variant.modelo);
  const est = variant.estampado || variant.diseno;
  if (est) parts.push(est);
  if (variant.color) parts.push(variant.color);
  if (variant.size) parts.push(String(variant.size));
  return parts
    .filter(Boolean)
    .join("-")
    .toUpperCase()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function getMinMaxPrice(variants: { price: number; isActive: boolean }[]) {
  const active = variants.filter((v) => v.isActive);
  if (!active.length) return { minPrice: 0, maxPrice: 0 };
  const prices = active.map((v) => v.price);
  return { minPrice: Math.min(...prices), maxPrice: Math.max(...prices) };
}

export function generateOrderCode(): string {
  const date = new Date();
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, "");
  const random = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `TIB-${dateStr}-${random}`;
}

/**
 * Devuelve el precio efectivo de una variante según el rol del usuario:
 * - DISTRIBUIDOR: usa distributorPrice (si > 0) sin mostrar oferta minorista.
 * - Comprador común: si hay oferta válida (0 < oldPrice < price), cobra oldPrice y tacha price (precio base).
 */
export function getEffectiveVariantPrice(
  variant: { price: number; oldPrice?: number | null; distributorPrice?: number | null },
  role?: string | null
): { price: number; oldPrice: number | null; isDistributorPrice: boolean } {
  const isDistributor =
    role === "DISTRIBUIDOR" &&
    variant.distributorPrice !== null &&
    variant.distributorPrice !== undefined &&
    variant.distributorPrice > 0;

  if (isDistributor) {
    return {
      price: variant.distributorPrice!,
      oldPrice: null,
      isDistributorPrice: true,
    };
  }

  const hasValidOffer =
    variant.oldPrice !== null &&
    variant.oldPrice !== undefined &&
    variant.oldPrice > 0 &&
    variant.oldPrice < variant.price;

  if (hasValidOffer) {
    return {
      price: variant.oldPrice!,
      oldPrice: variant.price,
      isDistributorPrice: false,
    };
  }

  return {
    price: variant.price,
    oldPrice: null,
    isDistributorPrice: false,
  };
}

/**
 * Si un producto tiene 2 o más modelos distintos en sus variantes,
 * lo divide en una tarjeta por cada modelo con sus propias variantes.
 */
export function splitProductsByModel<
  T extends { id: string; title: string; variants: Array<{ modelo?: string | null }> }
>(products: T[]): Array<T & { modelFilter?: string }> {
  const result: Array<T & { modelFilter?: string }> = [];

  for (const product of products) {
    const models = Array.from(
      new Set(
        product.variants
          .map((v) => (v.modelo || "").trim())
          .filter((m) => m.length > 0)
      )
    );

    if (models.length <= 1) {
      result.push(product);
      continue;
    }

    for (const modelName of models) {
      const modelVariants = product.variants.filter(
        (v) => (v.modelo || "").trim() === modelName
      );
      if (modelVariants.length === 0) continue;
      result.push({
        ...product,
        id: `${product.id}__${modelName}`,
        title: `${product.title} — ${modelName}`,
        variants: modelVariants,
        modelFilter: modelName,
      });
    }
  }

  return result;
}
