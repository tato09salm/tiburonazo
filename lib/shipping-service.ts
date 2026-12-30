import olvaRates from "@/data/olva.json";
import shalomRates from "@/data/shalom.json";
import {
  ENABLE_OLVA_SHIPPING,
  LOCAL_INDRIVE_AGENCY_FEE,
  TRUJILLO_LOCAL_HOME_DELIVERY_MODE,
} from "@/lib/constants";

const OLVA_DEFAULT_COST = 20.0;
const OLVA_OVERWEIGHT_COST = 65.0;

type WeightTier = "0.5" | "1" | "2" | "3" | "5";
type RateTableEntry = Partial<Record<WeightTier, number>> & {
  overweight?: number;
  dias?: number;
};

const WEIGHT_TIERS: { maxWeight: number; key: WeightTier }[] = [
  { maxWeight: 0.5, key: "0.5" },
  { maxWeight: 1, key: "1" },
  { maxWeight: 2, key: "2" },
  { maxWeight: 3, key: "3" },
  { maxWeight: 5, key: "5" },
];

function getWeightTierKey(weight: number): WeightTier | null {
  for (const tier of WEIGHT_TIERS) {
    if (weight <= tier.maxWeight) return tier.key;
  }
  return null;
}

export type ShippingDeliveryMethod = "SHIPPING" | "SHALOM_AGENCY" | "PICKUP";

export interface ShippingRates {
  totalWeight: number;
  destUbigeo: string;
}

export interface ShippingBreakdownInput {
  deliveryMethod: ShippingDeliveryMethod;
  userRole?: string | null;
  destUbigeo?: string | null;
  totalWeight?: number;
}

export interface ShippingBreakdown {
  /** Costo total de envío que se suma al pedido en web (0 si es gratis o pendiente de cotizar) */
  shippingCost: number;
  /** Vista Sistemas: costo de envío local a agencia (InDrive S/ 7 para normal, 0 para mayorista) */
  localAgencyFee: number;
  /** Vista Sistemas: tarifa nacional de envío a domicilio Shalom (pago previo) */
  nationalShippingFee: number;
  /** Vista Cliente: si debe mostrarse la línea de envío al cliente (false en Tienda y Mayorista Agencia Shalom) */
  showShippingLine: boolean;
  /** Vista Cliente: etiqueta exacta de la línea de envío ("ENVÍO" o "ENVÍO A DOMICILIO") */
  shippingLabel: string;
  /** Indica si el flete interprovincial de agencia Shalom se paga a contraentrega en destino */
  isAgencyContraentrega: boolean;
  /** Indica si la tarifa de Envío a Domicilio está pendiente de confirmar por contabilidad/dueño */
  isQuotePending: boolean;
  /** Nota informativa para Vista Sistemas (solo visible para vendedor/admin) */
  systemNote: string;
  /** Nota discreta para Vista Cliente (si aplica) */
  clientNote: string | null;
  /** Si el destino corresponde a Trujillo local (ubigeo 1301xx) */
  isTrujilloLocal: boolean;
}

/**
 * Tarifario legado de Olva Courier — conservado intacto y oculto (ENABLE_OLVA_SHIPPING = false).
 */
export async function calculateOlvaShippingCost({
  totalWeight,
  destUbigeo,
}: ShippingRates): Promise<number> {
  const entry = olvaRates[destUbigeo as keyof typeof olvaRates];
  if (!entry) return OLVA_DEFAULT_COST;

  const tierKey = getWeightTierKey(totalWeight);
  if (!tierKey) return OLVA_OVERWEIGHT_COST;

  return entry[tierKey] as number;
}

/**
 * Compatibilidad con llamadas existentes; delega al tarifario Olva solo si está habilitado.
 */
export async function calculateShippingCost(rates: ShippingRates): Promise<number> {
  if (ENABLE_OLVA_SHIPPING) {
    return calculateOlvaShippingCost(rates);
  }
  return 0;
}

function lookupShalomHomeRate(
  destUbigeo?: string | null,
  totalWeight = 0.5
): number | null {
  if (!destUbigeo || destUbigeo.length < 2) return null;

  const byUbigeo = (shalomRates.byUbigeo || {}) as Record<string, RateTableEntry>;
  const byDepartment = (shalomRates.byDepartment || {}) as Record<string, RateTableEntry>;

  const entry = byUbigeo[destUbigeo] || byDepartment[destUbigeo.substring(0, 2)];
  if (!entry) return null;

  const tierKey = getWeightTierKey(totalWeight);
  if (tierKey && typeof entry[tierKey] === "number") {
    return entry[tierKey]!;
  }
  if (typeof entry.overweight === "number") {
    return entry.overweight;
  }
  if (typeof entry["5"] === "number") {
    return entry["5"];
  }
  return null;
}

/**
 * Regla oficial de envíos según matriz (Vista Sistemas vs. Vista Cliente):
 * - Cliente Normal (Minorista):
 *   - RECOJO EN AGENCIA SHALOM: local InDrive S/ 7 ("ENVÍO") + nacional Shalom contraentrega (no cobrado en web)
 *   - ENVÍO A DOMICILIO: local InDrive S/ 7 + tarifario Shalom domicilio (pago previo) unificados como "ENVÍO A DOMICILIO"
 *   - RECOJO EN TIENDA TIBURONAZO: S/ 0 (solo costo producto)
 * - Cliente Mayorista (DISTRIBUIDOR):
 *   - RECOJO EN AGENCIA SHALOM: local InDrive GRATIS (NO aparece al cliente) + nacional Shalom contraentrega
 *   - ENVÍO A DOMICILIO: local InDrive GRATIS (NO aparece) + tarifario Shalom domicilio (pago previo) como "ENVÍO A DOMICILIO"
 *   - RECOJO EN TIENDA TIBURONAZO: S/ 0 (solo costo producto)
 */
export function calculateShippingBreakdown({
  deliveryMethod,
  userRole,
  destUbigeo,
  totalWeight = 0.5,
}: ShippingBreakdownInput): ShippingBreakdown {
  const isWholesale = userRole === "DISTRIBUIDOR";
  const isTrujilloLocal = Boolean(destUbigeo && destUbigeo.startsWith("1301"));

  // 1. RECOJO EN TIENDA TIBURONAZO
  if (deliveryMethod === "PICKUP") {
    return {
      shippingCost: 0,
      localAgencyFee: 0,
      nationalShippingFee: 0,
      showShippingLine: false,
      shippingLabel: "",
      isAgencyContraentrega: false,
      isQuotePending: false,
      systemNote: "Recojo en Tienda Tiburonazo — sin costo de envío.",
      clientNote: null,
      isTrujilloLocal: true,
    };
  }

  // 2. RECOJO EN AGENCIA SHALOM
  if (deliveryMethod === "SHALOM_AGENCY") {
    const localAgencyFee = isWholesale ? 0 : LOCAL_INDRIVE_AGENCY_FEE;
    return {
      shippingCost: localAgencyFee,
      localAgencyFee,
      nationalShippingFee: 0,
      showShippingLine: !isWholesale, // Mayorista: NO aparezca línea de S/ 7
      shippingLabel: "ENVÍO",
      isAgencyContraentrega: true,
      isQuotePending: false,
      systemNote: isWholesale
        ? "Mayorista · InDrive a agencia: GRATIS (oculto al cliente) · Flete Shalom interprovincial: Pago a contraentrega."
        : `Normal · InDrive a agencia: S/ ${LOCAL_INDRIVE_AGENCY_FEE.toFixed(2)} · Flete Shalom interprovincial: Pago a contraentrega.`,
      clientNote: null,
      isTrujilloLocal,
    };
  }

  // 3. ENVÍO A DOMICILIO
  const localAgencyFee = isWholesale ? 0 : LOCAL_INDRIVE_AGENCY_FEE;

  // Caso especial aislado: Envío a domicilio local en Trujillo (pendiente de confirmar con el dueño)
  if (isTrujilloLocal) {
    if (TRUJILLO_LOCAL_HOME_DELIVERY_MODE === "INDRIVE_ONLY") {
      return {
        shippingCost: localAgencyFee,
        localAgencyFee,
        nationalShippingFee: 0,
        showShippingLine: !isWholesale || localAgencyFee > 0,
        shippingLabel: "ENVÍO A DOMICILIO",
        isAgencyContraentrega: false,
        isQuotePending: false,
        systemNote: isWholesale
          ? "Domicilio local Trujillo (Mayorista): envío local gratis."
          : `Domicilio local Trujillo (Normal): InDrive S/ ${LOCAL_INDRIVE_AGENCY_FEE.toFixed(2)}.`,
        clientNote: null,
        isTrujilloLocal: true,
      };
    }

    if (TRUJILLO_LOCAL_HOME_DELIVERY_MODE === "PENDING_CONFIRMATION") {
      return {
        shippingCost: 0,
        localAgencyFee,
        nationalShippingFee: 0,
        showShippingLine: true,
        shippingLabel: "ENVÍO A DOMICILIO",
        isAgencyContraentrega: false,
        isQuotePending: true,
        systemNote:
          "Domicilio local Trujillo — tarifa local pendiente de confirmación por vendedor/contabilidad.",
        clientNote: null,
        isTrujilloLocal: true,
      };
    }
  }

  // Si en el futuro se activara explícitamente Olva (oculto por defecto)
  if (ENABLE_OLVA_SHIPPING && destUbigeo) {
    const entry = olvaRates[destUbigeo as keyof typeof olvaRates];
    const tierKey = getWeightTierKey(totalWeight);
    const olvaCost = entry
      ? tierKey
        ? (entry[tierKey] as number)
        : OLVA_OVERWEIGHT_COST
      : OLVA_DEFAULT_COST;

    return {
      shippingCost: localAgencyFee + olvaCost,
      localAgencyFee,
      nationalShippingFee: olvaCost,
      showShippingLine: true,
      shippingLabel: "ENVÍO A DOMICILIO",
      isAgencyContraentrega: false,
      isQuotePending: false,
      systemNote: `Envío a domicilio (tarifario legado activo) · Local: S/ ${localAgencyFee.toFixed(2)} + Domicilio: S/ ${olvaCost.toFixed(2)}.`,
      clientNote: null,
      isTrujilloLocal,
    };
  }

  // Tarifario Shalom a domicilio (pago previo según data/shalom.json)
  const shalomHomeFee = lookupShalomHomeRate(destUbigeo, totalWeight);

  if (shalomHomeFee === null) {
    return {
      shippingCost: 0,
      localAgencyFee,
      nationalShippingFee: 0,
      showShippingLine: true,
      shippingLabel: "ENVÍO A DOMICILIO",
      isAgencyContraentrega: false,
      isQuotePending: true,
      systemNote: isWholesale
        ? "Mayorista · InDrive a agencia: GRATIS (oculto) · Tarifario Shalom domicilio: Por confirmar por contabilidad/vendedor (pago previo)."
        : `Normal · InDrive a agencia: S/ ${LOCAL_INDRIVE_AGENCY_FEE.toFixed(2)} · Tarifario Shalom domicilio: Por confirmar por contabilidad/vendedor (pago previo).`,
      clientNote: null,
      isTrujilloLocal,
    };
  }

  return {
    shippingCost: localAgencyFee + shalomHomeFee,
    localAgencyFee,
    nationalShippingFee: shalomHomeFee,
    showShippingLine: true,
    shippingLabel: "ENVÍO A DOMICILIO",
    isAgencyContraentrega: false,
    isQuotePending: false,
    systemNote: isWholesale
      ? `Mayorista · InDrive a agencia: GRATIS (oculto) + Tarifa Shalom domicilio: S/ ${shalomHomeFee.toFixed(2)} (pago previo).`
      : `Normal · InDrive a agencia: S/ ${LOCAL_INDRIVE_AGENCY_FEE.toFixed(2)} + Tarifa Shalom domicilio: S/ ${shalomHomeFee.toFixed(2)} (pago previo).`,
    clientNote: null,
    isTrujilloLocal,
  };
}
