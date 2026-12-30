import fs from "fs";
import path from "path";

export interface ExploreCardConfig {
  slug: string;
  badge: string;
  subtitle: string;
  imageUrl: string | null;
  gradient: string;
  textColor?: string;
  order: number;
}

export const GRADIENT_PRESETS = [
  { label: "Océano", value: "from-sky-500 via-cyan-600 to-slate-900" },
  { label: "Turquesa", value: "from-teal-500 via-cyan-700 to-blue-950" },
  { label: "Índigo", value: "from-indigo-500 via-blue-700 to-slate-900" },
  { label: "Cian Profundo", value: "from-cyan-500 via-sky-700 to-indigo-950" },
  { label: "Noche", value: "from-slate-700 via-cyan-800 to-slate-950" },
];

export const DEFAULT_EXPLORE_CARDS: Record<string, Omit<ExploreCardConfig, "slug">> = {
  hombre: {
    badge: "Nueva Colección",
    subtitle: "Trajes de baño, polos UV y shorts",
    imageUrl: null,
    gradient: "from-sky-500 via-cyan-600 to-slate-900",
    order: 1,
  },
  mujer: {
    badge: "Más Vendidos",
    subtitle: "Enterizos, bikinis y polos con protección",
    imageUrl: null,
    gradient: "from-indigo-500 via-blue-700 to-slate-900",
    order: 2,
  },
  nino: {
    badge: "Protección UV50+",
    subtitle: "Trajes de baño, polos UV y shorts",
    imageUrl: null,
    gradient: "from-cyan-500 via-sky-700 to-indigo-950",
    order: 3,
  },
  nina: {
    badge: "Favoritos de temporada",
    subtitle: "Bañadores, rashguards y conjuntos UV",
    imageUrl: null,
    gradient: "from-teal-500 via-cyan-700 to-blue-950",
    order: 4,
  },
  accesorios: {
    badge: "Esenciales",
    subtitle: "Lentes, gorros, toallas y más",
    imageUrl: null,
    gradient: "from-slate-700 via-cyan-800 to-slate-950",
    order: 5,
  },
};

const CONFIG_PATH = path.join(process.cwd(), "public", "uploads", "sections", "explore-config.json");

function findStaticBannerUrl(slug: string): string | null {
  const dir = path.join(process.cwd(), "public", "uploads", "sections");
  for (const ext of ["webp", "jpg", "jpeg", "png"]) {
    if (fs.existsSync(path.join(dir, `${slug}.${ext}`))) {
      return `/uploads/sections/${slug}.${ext}`;
    }
  }
  return null;
}

export function readExploreConfigFile(): Record<string, ExploreCardConfig> {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    }
  } catch (err) {
    console.error("Error reading explore-config.json:", err);
  }
  return {};
}

export function writeExploreConfigFile(cards: ExploreCardConfig[]) {
  const dir = path.dirname(CONFIG_PATH);
  fs.mkdirSync(dir, { recursive: true });
  const map: Record<string, ExploreCardConfig> = {};
  cards.forEach((c, idx) => {
    const key = c.slug.toLowerCase();
    map[key] = {
      slug: key,
      badge: c.badge,
      subtitle: c.subtitle,
      imageUrl: c.imageUrl || null,
      gradient: c.gradient || GRADIENT_PRESETS[idx % GRADIENT_PRESETS.length].value,
      textColor: c.textColor || "#FFFFFF",
      order: idx + 1,
    };
  });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(map, null, 2), "utf8");
}

export function resolveCardConfig(slug: string, fallbackIndex: number, savedMap: Record<string, ExploreCardConfig>): ExploreCardConfig {
  const key = slug.toLowerCase();
  const saved = savedMap[key];
  const def = DEFAULT_EXPLORE_CARDS[key];

  return {
    slug: key,
    badge: saved?.badge ?? def?.badge ?? "",
    subtitle: saved?.subtitle ?? def?.subtitle ?? "",
    imageUrl: saved?.imageUrl !== undefined ? saved.imageUrl : findStaticBannerUrl(key),
    gradient: saved?.gradient ?? def?.gradient ?? GRADIENT_PRESETS[fallbackIndex % GRADIENT_PRESETS.length].value,
    textColor: saved?.textColor ?? "#FFFFFF",
    order: saved?.order ?? def?.order ?? 50 + fallbackIndex,
  };
}
