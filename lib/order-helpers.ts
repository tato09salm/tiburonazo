import type { OrderStatus } from "@prisma/client";
import { normalizeWhatsAppNumber, WHATSAPP_SALES_NUMBER } from "@/lib/constants";
import { signPayload, verifyPayload } from "@/lib/signed-token";

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; description: string }
> = {
  PENDIENTE: {
    label: "Pendiente",
    badgeClass: "bg-yellow-100 text-yellow-800 border-yellow-200",
    description: "Pedido registrado pendiente de confirmación.",
  },
  PENDIENTE_PAGO: {
    label: "Pendiente de pago",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    description:
      "Envía tu mensaje por WhatsApp y coordina el pago con el vendedor dentro de las 24 horas de reserva.",
  },
  POR_CONFIRMAR: {
    label: "En revisión",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
    description:
      "Un vendedor está verificando tu pago para registrar tu venta.",
  },
  COMPROBANTE_RECHAZADO: {
    label: "Pago observado",
    badgeClass: "bg-orange-100 text-orange-800 border-orange-200",
    description:
      "Tu pago fue observado. Coordina con nuestro vendedor por WhatsApp.",
  },
  PAGADO: {
    label: "Compra confirmada",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    description:
      "Tu pago fue validado y tu compra quedó registrada. Estamos preparando tu pedido.",
  },
  ENVIADO: {
    label: "Enviado / Listo",
    badgeClass: "bg-purple-100 text-purple-800 border-purple-200",
    description: "Tu pedido ya fue despachado o está listo para recojo.",
  },
  ENTREGADO: {
    label: "Entregado",
    badgeClass: "bg-green-100 text-green-800 border-green-200",
    description: "Pedido entregado satisfactoriamente.",
  },
  EXPIRADO: {
    label: "Sin confirmar (+24h)",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
    description:
      "El plazo de 24 horas venció sin registro de pago y el stock fue liberado.",
  },
  CANCELADO: {
    label: "Cancelado",
    badgeClass: "bg-red-100 text-red-700 border-red-200",
    description: "El pedido fue cancelado y el stock fue liberado.",
  },
};

export const CANCELLABLE_BY_CLIENT_STATUSES: OrderStatus[] = [
  "PENDIENTE",
  "PENDIENTE_PAGO",
  "POR_CONFIRMAR",
  "COMPROBANTE_RECHAZADO",
];

export const RECEIPT_UPLOADABLE_STATUSES: OrderStatus[] = [
  "PENDIENTE",
  "PENDIENTE_PAGO",
  "POR_CONFIRMAR",
  "COMPROBANTE_RECHAZADO",
];

export const CONFIRMED_PURCHASE_STATUSES: OrderStatus[] = [
  "PAGADO",
  "ENVIADO",
  "ENTREGADO",
];

export function getDeliveryMethodLabel(
  method: "SHIPPING" | "SHALOM_AGENCY" | "PICKUP",
  pickupStoreName?: string | null,
  shalomAgency?: string | null
): string {
  if (method === "PICKUP") {
    return pickupStoreName
      ? `Recojo en Tienda (${pickupStoreName})`
      : "Recojo en Tienda Tiburonazo";
  }
  if (method === "SHALOM_AGENCY") {
    return shalomAgency
      ? `Recojo en Agencia Shalom (${shalomAgency})`
      : "Recojo en Agencia Shalom";
  }
  return "Envío a Domicilio";
}

interface ProformaTokenPayload {
  purpose: "order_proforma_pdf";
  code: string;
}

export async function signProformaToken(code: string): Promise<string> {
  return signPayload<ProformaTokenPayload>(
    { purpose: "order_proforma_pdf", code },
    60 * 60 * 24 * 30
  );
}

export async function verifyProformaToken(
  token: string | null | undefined,
  code: string
): Promise<boolean> {
  const payload = await verifyPayload<ProformaTokenPayload>(token);
  return (
    !!payload &&
    payload.purpose === "order_proforma_pdf" &&
    payload.code === code
  );
}

export interface WhatsAppMessageItem {
  title: string;
  detail?: string;
  quantity: number;
  unitPrice: number;
}

/**
 * Construye el mensaje simple de WhatsApp sin datos personales ni sensibles:
 * - Solo código del pedido, lista simple de productos y resumen de costos (Vista Cliente).
 * - Nunca incluye nombre del cliente, DNI/RUC, dirección, teléfono ni enlaces internos.
 */
export function buildWhatsAppOrderUrl(params: {
  code: string;
  items: WhatsAppMessageItem[];
  subtotal: number;
  shippingCost: number;
  showShippingLine: boolean;
  shippingLabel?: string;
  isQuotePending?: boolean;
  total: number;
  whatsappNumber?: string;
}): string {
  const phoneDest = normalizeWhatsAppNumber(
    params.whatsappNumber || WHATSAPP_SALES_NUMBER
  );
  const fmt = (n: number) => `S/ ${(Number(n) || 0).toFixed(2)}`;

  const itemLines = params.items
    .map(
      (item) =>
        `• ${item.title}${item.detail ? ` (${item.detail})` : ""} x${item.quantity} — ${fmt(item.unitPrice * item.quantity)}`
    )
    .join("\n");

  const lines: string[] = [
    `Hola TIBURONAZO, envío mi pedido:`,
    ``,
    `*Código:* ${params.code}`,
    ``,
    `*Productos:*`,
    itemLines,
    ``,
    `*Costo productos:* ${fmt(params.subtotal)}`,
  ];

  if (params.showShippingLine) {
    const label =
      params.shippingLabel === "ENVÍO A DOMICILIO"
        ? "Envío a domicilio"
        : "Envío";
    if (params.isQuotePending) {
      lines.push(`*${label}:* Por confirmar`);
    } else {
      lines.push(`*${label}:* ${fmt(params.shippingCost)}`);
    }
  }

  if (params.isQuotePending) {
    lines.push(`*Total (sin envío):* ${fmt(params.subtotal)}`);
  } else {
    lines.push(`*Total:* ${fmt(params.total)}`);
  }

  const message = lines.join("\n");
  return phoneDest
    ? `https://wa.me/${phoneDest}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/**
 * Enlace de WhatsApp para que el vendedor haga seguimiento comercial a un pedido sin confirmar (+24h).
 */
export function buildSellerFollowUpWhatsAppUrl(params: {
  clientPhone: string;
  firstName?: string | null;
  code: string;
  productTitles: string[];
}): string {
  const phoneDest = normalizeWhatsAppNumber(params.clientPhone);
  const greeting = params.firstName?.trim()
    ? `Hola ${params.firstName.trim()}`
    : "Hola";
  const topProducts = params.productTitles.slice(0, 3).join(", ");
  const message = `${greeting}, te escribimos de *TIBURONAZO*. Vimos que reservaste el pedido *${params.code}*${topProducts ? ` (${topProducts})` : ""} y quedó pendiente de pago. ¿Deseas que te ayudemos a completarlo?`;
  return `https://wa.me/${phoneDest}?text=${encodeURIComponent(message)}`;
}
