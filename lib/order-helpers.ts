import type { OrderStatus } from "@prisma/client";
import { WHATSAPP_SALES_NUMBER } from "@/lib/constants";
import { signPayload, verifyPayload } from "@/lib/signed-token";

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; description: string }
> = {
  PENDIENTE: {
    label: "Pendiente",
    badgeClass: "bg-yellow-100 text-yellow-800 border-yellow-200",
    description: "Pedido registrado pendiente de procesamiento.",
  },
  PENDIENTE_PAGO: {
    label: "Pendiente de pago",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    description:
      "Envía tu pedido por WhatsApp, realiza el pago y sube tu comprobante aquí.",
  },
  POR_CONFIRMAR: {
    label: "Comprobante en revisión",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
    description:
      "Recibimos tu comprobante. Un vendedor está verificando tu pago para confirmar la venta.",
  },
  COMPROBANTE_RECHAZADO: {
    label: "Comprobante observado",
    badgeClass: "bg-orange-100 text-orange-800 border-orange-200",
    description:
      "Tu comprobante anterior fue observado. Por favor sube una nueva captura legible o revisa el motivo.",
  },
  PAGADO: {
    label: "Pago confirmado",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    description:
      "Tu pago fue verificado y tu venta quedó registrada. Estamos preparando tu pedido.",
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

interface ProformaTokenPayload {
  purpose: "order_proforma_pdf";
  code: string;
}

export async function signProformaToken(code: string): Promise<string> {
  // Válido por 30 días para que el enlace de WhatsApp siga abriendo la proforma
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
  return !!payload && payload.purpose === "order_proforma_pdf" && payload.code === code;
}

export interface WhatsAppMessageItem {
  sku: string;
  title: string;
  detail: string;
  quantity: number;
  unitPrice: number;
}

export function buildWhatsAppOrderUrl(params: {
  code: string;
  customerName: string;
  document: string;
  phone: string;
  clientRoleLabel: string;
  deliveryMethod: "SHIPPING" | "PICKUP";
  addressLabel: string;
  items: WhatsAppMessageItem[];
  subtotal: number;
  shippingCost: number;
  total: number;
  proformaUrl: string;
  whatsappNumber?: string;
}): string {
  const phoneDest = params.whatsappNumber || WHATSAPP_SALES_NUMBER;
  const fmt = (n: number) => `S/ ${n.toFixed(2)}`;

  const itemLines = params.items
    .map(
      (item, idx) =>
        `${idx + 1}. [${item.sku}] ${item.title}${item.detail ? ` (${item.detail})` : ""} x${item.quantity} — ${fmt(item.unitPrice * item.quantity)}`
    )
    .join("\n");

  const deliveryText =
    params.deliveryMethod === "PICKUP"
      ? `Recojo en Tienda (${params.addressLabel})`
      : `Envío a Domicilio (${params.addressLabel})`;

  const message = [
    `Hola *TIBURONAZO*, quiero confirmar mi pedido *${params.code}*`,
    ``,
    `*Cliente:* ${params.customerName} (${params.clientRoleLabel})`,
    `*DNI/RUC:* ${params.document}`,
    `*Teléfono:* ${params.phone}`,
    `*Entrega:* ${deliveryText}`,
    ``,
    `*Detalle del pedido:*`,
    itemLines,
    ``,
    `*Subtotal:* ${fmt(params.subtotal)}`,
    `*Envío:* ${params.deliveryMethod === "PICKUP" ? "Gratis" : fmt(params.shippingCost)}`,
    `*TOTAL A PAGAR:* ${fmt(params.total)}`,
    ``,
    `*Proforma PDF:* ${params.proformaUrl}`,
    ``,
    `Quedo atento(a) a los medios de pago para realizar la transferencia y subir mi comprobante en la web.`,
  ].join("\n");

  return `https://wa.me/${phoneDest}?text=${encodeURIComponent(message)}`;
}
