export const SITE_NAME = "Tiburonazo";
export const SITE_DESCRIPTION = "Tu tienda de natación y accesorios acuáticos";
export const SITE_URL = process.env.NEXTAUTH_URL || "http://localhost:3000";

// Feature flag para ocultar sin eliminar la pasarela online (Mercado Pago / Culqi)
export const ENABLE_ONLINE_PAYMENT_GATEWAY =
  process.env.NEXT_PUBLIC_ENABLE_CARD_GATEWAY === "true";

// Normaliza celular peruano (si tiene 9 dígitos, antepone 51)
export function normalizeWhatsAppNumber(raw?: string | null): string {
  const digits = (raw || "").replace(/\D/g, "");
  if (digits.length === 9 && digits.startsWith("9")) {
    return `51${digits}`;
  }
  return digits;
}

export const WHATSAPP_SALES_NUMBER = normalizeWhatsAppNumber(
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER
);

export const ORDER_RESERVATION_HOURS = 2;

export const PROFORMA_COMPANY_NAME =
  process.env.PROFORMA_COMPANY_NAME || "TIBURONAZO AQUATIC STORE S.A.C.";
export const PROFORMA_COMPANY_RUC =
  process.env.PROFORMA_COMPANY_RUC || "20601234567";

export const BRAND_COLORS = {
  primary: "#11ABC4",
  secondary: "#00D4DD",
  light: "#CCECFB",
};

export const CATEGORIES = [
  "Ropa de baño",
  "Jammer",
  "Enterizos",
  "Polos",
  "Atletic",
  "Conjuntos",
  "Traje de agua",
  "Parkas",
  "Vinchas",
  "Lentes",
  "Gorros",
  "Aletas",
  "Personalizados",
  "Peluches",
  "Disfraces",
  "Ponchos",
  "Neceser",
  "Batas",
] as const;

export const GENDERS = [
  { value: "ADULTO", label: "Adulto" },
  { value: "NINO", label: "Niño" },
  { value: "BEBE", label: "Bebé" },
  { value: "UNISEX", label: "Unisex" },
] as const;

export const PAYMENT_METHODS = [
  { value: "EFECTIVO", label: "Efectivo" },
  { value: "YAPE", label: "Yape" },
  { value: "PLIN", label: "Plin" },
  { value: "MERCADO_PAGO", label: "Tarjeta (Mercado Pago)" },
  { value: "CULQI", label: "Tarjeta (Culqi)" },
] as const;

export const PRODUCTS_PER_PAGE = 12;
export const LOW_STOCK_THRESHOLD = 5;

export const NAV_LINKS = [
  { label: "Mujer", href: "/categoria/ropa-de-bano?gender=ADULTO" },
  { label: "Hombre", href: "/categoria/jammer" },
  { label: "Niño", href: "/productos?gender=NINO" },
  { label: "Bebé", href: "/productos?gender=BEBE" },
  { label: "Accesorios", href: "/categoria/lentes" },
  { label: "Outlet", href: "/productos?outlet=true" },
];
