import { Role, OrderStatus, PaymentMethod, MoveType } from "@prisma/client";

export type { Role, OrderStatus, PaymentMethod, MoveType };

export interface Section {
  id: string;
  name: string;
  slug: string;
}

// ─── Product types ───────────────────────────────────────────────────────────

export interface ProductImage {
  id: string;
  url: string;
  alt: string | null;
  order: number;
  colorId: string | null; 
}

export interface ProductVariant {
  id: string;
  sku: string;
  colorId: string | null; 
  sizeId: string | null;  
  color: { id: string; name: string; hex: string | null; swatchUrl?: string | null; sourceImageUrl?: string | null; cropX?: number | null; cropY?: number | null; cropRadius?: number | null } | null;
  size: { id: string; label: string; category?: string | null; sortOrder?: number } | null;
  modelo?: string | null;
  estampado: string | null;
  diseno?: string | null;
  price: number;
  oldPrice: number | null;
  distributorPrice?: number | null;
  stock: number;
  isActive: boolean;
  sections: Section[];
  productImage?: { id: string; url: string } | null;
  images?: { productImage: { id: string; url: string } }[];
}

export interface ProductCard {
  id: string;
  code: string;
  title: string;
  slug: string;
  category: { name: string; slug: string };
  brand: { name: string } | null;
  images: ProductImage[];
  variants: ProductVariant[];
  minPrice: number;
  maxPrice: number;
  linea?: string | null;
  modelo?: string | null;
  isFeatured?: boolean;
}

export interface ProductDetail extends ProductCard {
  description: string | null;
  material: string | null;
  linea: string | null;
  modelo: string | null;
  weight: number | null;
}

// ─── Cart ────────────────────────────────────────────────────────────────────

export interface CartItem {
  variantId: string;
  productId: string;
  title: string;
  slug: string;
  image: string;
  color: string | null;
  size: string | null;
  estampado?: string | null;
  diseno?: string | null;
  price: number;
  quantity: number;
  stock: number;
}

// ─── Filters ─────────────────────────────────────────────────────────────────

export interface ProductFilters {
  search?: string;
  categorySlug?: string;
  sectionSlug?: string;
  gender?: string;
  minPrice?: number;
  maxPrice?: number;
  brand?: string;
  outlet?: boolean;
  page?: number;
  limit?: number;
}

// ─── Admin ───────────────────────────────────────────────────────────────────

export interface DashboardStats {
  totalProducts: number;
  totalSales: number;
  totalRevenue: number;
  lowStockCount: number;
}
