import fs from "fs";
import path from "path";

export interface TopBarConfig {
  isActive: boolean;
  promoMessage: string;
  showPhone: boolean;
  phone: string;
  bgColor: string;
  textColor: string;
}

export const DEFAULT_TOPBAR_CONFIG: TopBarConfig = {
  isActive: true,
  promoMessage: "¡Envío GRATIS a todo el Perú por compras mayores a S/ 200!",
  showPhone: true,
  phone: "943-679-570",
  bgColor: "#11ABC4",
  textColor: "#FFFFFF",
};

const TOPBAR_CONFIG_PATH = path.join(process.cwd(), "public", "uploads", "sections", "topbar-config.json");

export function readTopBarConfig(): TopBarConfig {
  try {
    if (fs.existsSync(TOPBAR_CONFIG_PATH)) {
      const raw = fs.readFileSync(TOPBAR_CONFIG_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return {
          isActive: parsed.isActive ?? DEFAULT_TOPBAR_CONFIG.isActive,
          promoMessage: parsed.promoMessage ?? DEFAULT_TOPBAR_CONFIG.promoMessage,
          showPhone: parsed.showPhone ?? DEFAULT_TOPBAR_CONFIG.showPhone,
          phone: parsed.phone ?? DEFAULT_TOPBAR_CONFIG.phone,
          bgColor: parsed.bgColor || DEFAULT_TOPBAR_CONFIG.bgColor,
          textColor: parsed.textColor || DEFAULT_TOPBAR_CONFIG.textColor,
        };
      }
    }
  } catch (err) {
    console.error("Error reading topbar-config.json:", err);
  }
  return DEFAULT_TOPBAR_CONFIG;
}

export function writeTopBarConfig(config: TopBarConfig) {
  const dir = path.dirname(TOPBAR_CONFIG_PATH);
  fs.mkdirSync(dir, { recursive: true });
  const payload: TopBarConfig = {
    isActive: Boolean(config.isActive),
    promoMessage: config.promoMessage.trim(),
    showPhone: Boolean(config.showPhone),
    phone: config.phone.trim(),
    bgColor: config.bgColor || DEFAULT_TOPBAR_CONFIG.bgColor,
    textColor: config.textColor || DEFAULT_TOPBAR_CONFIG.textColor,
  };
  fs.writeFileSync(TOPBAR_CONFIG_PATH, JSON.stringify(payload, null, 2), "utf8");
}
