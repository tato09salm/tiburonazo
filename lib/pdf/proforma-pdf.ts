import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { PROFORMA_COMPANY_NAME, PROFORMA_COMPANY_RUC } from "@/lib/constants";

export interface ProformaItemInput {
  sku: string;
  description: string;
  variantDetail: string;
  quantity: number;
  unitPrice: number;
}

export interface ProformaOrderInput {
  code: string;
  createdAt: Date | string;
  customerName: string;
  customerEmail?: string | null;
  clientTypeLabel: string;
  document: string;
  phone: string;
  deliveryMethod: "SHIPPING" | "SHALOM_AGENCY" | "PICKUP";
  deliveryLocation: string;
  shippingCost: number;
  total: number;
  items: ProformaItemInput[];
}

const NAVY: [number, number, number] = [27, 42, 120];
const RED_ACCENT: [number, number, number] = [200, 30, 30];
const TEXT_DARK: [number, number, number] = [30, 41, 59];
const TEXT_MUTED: [number, number, number] = [100, 116, 139];

function formatMoney(value: number): string {
  return `S/ ${(Number(value) || 0).toFixed(2)}`;
}

function formatDateTime(value: Date | string): string {
  const d = new Date(value);
  return d.toLocaleString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function buildOrderProformaPdf(order: ProformaOrderInput): jsPDF {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  // ── 1. Encabezado izquierdo (Razón social ficticia de prueba + RUC) ──
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(...NAVY);
  doc.text(PROFORMA_COMPANY_NAME, margin, 21);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text(`RUC: ${PROFORMA_COMPANY_RUC}`, margin, 27);

  // ── 2. Recuadro superior derecho (PROFORMA DE PEDIDO + Código en rojo) ──
  const boxW = 64;
  const boxH = 16;
  const boxX = pageWidth - margin - boxW;
  const boxY = 12;

  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.7);
  doc.roundedRect(boxX, boxY, boxW, boxH, 2.5, 2.5, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...NAVY);
  doc.text("PROFORMA DE PEDIDO", boxX + boxW / 2, boxY + 6, { align: "center" });

  doc.setFontSize(11);
  doc.setTextColor(...RED_ACCENT);
  doc.text(`N° ${order.code}`, boxX + boxW / 2, boxY + 12.5, { align: "center" });

  // ── 3. Línea divisoria azul marino ──
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.8);
  doc.line(margin, 32, pageWidth - margin, 32);

  // ── 4. Barra de metadatos redondeada gris claro ──
  const metaY = 36;
  const metaH = 22;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, metaY, pageWidth - margin * 2, metaH, 2.5, 2.5, "FD");

  const col1 = margin + 4;
  const col2 = margin + 62;
  const col3 = margin + 128;

  // Fila 1
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...TEXT_MUTED);
  doc.text("Fecha:", col1, metaY + 6);
  doc.setTextColor(...TEXT_DARK);
  doc.text(formatDateTime(order.createdAt), col1 + 12, metaY + 6);

  doc.setTextColor(...TEXT_MUTED);
  doc.text("Cliente:", col2, metaY + 6);
  doc.setTextColor(...TEXT_DARK);
  doc.text(order.customerName.slice(0, 28), col2 + 14, metaY + 6);

  doc.setTextColor(...TEXT_MUTED);
  doc.text("DNI/RUC:", col3, metaY + 6);
  doc.setTextColor(...NAVY);
  doc.text(order.document || "-", col3 + 17, metaY + 6);

  // Fila 2
  doc.setTextColor(...TEXT_MUTED);
  doc.text("Modalidad:", col1, metaY + 12.5);
  doc.setTextColor(...NAVY);
  doc.text(
    order.deliveryMethod === "PICKUP"
      ? "RECOJO EN TIENDA"
      : order.deliveryMethod === "SHALOM_AGENCY"
      ? "AGENCIA SHALOM"
      : "ENVÍO A DOMICILIO",
    col1 + 18,
    metaY + 12.5
  );

  doc.setTextColor(...TEXT_MUTED);
  doc.text("Teléfono:", col2, metaY + 12.5);
  doc.setTextColor(...TEXT_DARK);
  doc.text(order.phone || "-", col2 + 16, metaY + 12.5);

  doc.setTextColor(...TEXT_MUTED);
  doc.text("Tipo:", col3, metaY + 12.5);
  doc.setTextColor(...TEXT_DARK);
  doc.text(order.clientTypeLabel, col3 + 10, metaY + 12.5);

  // Fila 3 (Dirección / Sede)
  doc.setTextColor(...TEXT_MUTED);
  doc.text(
    order.deliveryMethod === "PICKUP"
      ? "Sede de recojo:"
      : order.deliveryMethod === "SHALOM_AGENCY"
      ? "Agencia Shalom:"
      : "Dirección:",
    col1,
    metaY + 18.8
  );
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...TEXT_DARK);
  const maxLocationWidth = pageWidth - margin * 2 - 34;
  const locationText = doc.splitTextToSize(order.deliveryLocation || "-", maxLocationWidth)[0] || "-";
  doc.text(locationText, col1 + 26, metaY + 18.8);

  // ── 5. Tabla de productos (cabecera azul marino estilo imagen de referencia) ──
  const rows = order.items.map((item, idx) => [
    String(idx + 1),
    item.sku,
    item.description.toUpperCase(),
    item.variantDetail || "Estándar",
    String(item.quantity),
    formatMoney(item.unitPrice),
    formatMoney(item.unitPrice * item.quantity),
  ]);

  autoTable(doc, {
    startY: metaY + metaH + 5,
    margin: { left: margin, right: margin },
    head: [
      [
        "N°",
        "CÓDIGO COMPLETO",
        "DESCRIPCIÓN DEL PRODUCTO",
        "TALLA / COLOR",
        "CANT.",
        "P. UNIT.",
        "SUBTOTAL",
      ],
    ],
    body: rows,
    theme: "grid",
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
      halign: "center",
      valign: "middle",
      cellPadding: 3,
    },
    styles: {
      fontSize: 8.5,
      textColor: TEXT_DARK,
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
      cellPadding: 2.8,
      valign: "middle",
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      1: { halign: "center", fontStyle: "bold", cellWidth: 32 },
      2: { halign: "left", fontStyle: "bold" },
      3: { halign: "center", cellWidth: 30 },
      4: { halign: "center", fontStyle: "bold", cellWidth: 14 },
      5: { halign: "right", cellWidth: 23 },
      6: { halign: "right", fontStyle: "bold", cellWidth: 25 },
    },
  });

  // ── 6. Resumen inferior derecho + nota izquierda ──
  const finalY = ((doc as any).lastAutoTable?.finalY || 110) + 7;
  const totalUnits = order.items.reduce((acc, i) => acc + i.quantity, 0);
  const productsSubtotal = order.items.reduce(
    (acc, i) => acc + i.unitPrice * i.quantity,
    0
  );

  // Nota izquierda
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...TEXT_MUTED);
  doc.text(
    [
      "* Documento de proforma para cierre de venta por WhatsApp.",
      "* Los productos seleccionados no son editables una vez generado el pedido.",
      "* Stock reservado temporalmente sujeto a confirmación de pago.",
    ],
    margin,
    finalY + 5
  );

  // Cuadro de totales derecho (estilo imagen de referencia)
  const summaryW = 84;
  const summaryX = pageWidth - margin - summaryW;
  autoTable(doc, {
    startY: finalY,
    margin: { left: summaryX, right: margin },
    tableWidth: summaryW,
    theme: "grid",
    body: [
      [
        {
          content: "TOTAL PRENDAS:",
          styles: {
            fillColor: [232, 238, 250],
            textColor: NAVY,
            fontStyle: "bold",
            fontSize: 8.5,
          },
        },
        {
          content: `${totalUnits} und.`,
          styles: {
            fillColor: [232, 238, 250],
            textColor: NAVY,
            fontStyle: "bold",
            halign: "right",
            fontSize: 8.5,
          },
        },
      ],
      [
        {
          content: "SUBTOTAL:",
          styles: { textColor: TEXT_MUTED, fontStyle: "bold", fontSize: 8.5 },
        },
        {
          content: formatMoney(productsSubtotal),
          styles: { textColor: TEXT_DARK, halign: "right", fontSize: 8.5 },
        },
      ],
      [
        {
          content: "ENVÍO:",
          styles: { textColor: TEXT_MUTED, fontStyle: "bold", fontSize: 8.5 },
        },
        {
          content:
            order.deliveryMethod === "PICKUP"
              ? "GRATIS"
              : formatMoney(order.shippingCost),
          styles: {
            textColor: order.deliveryMethod === "PICKUP" ? [22, 163, 74] : TEXT_DARK,
            fontStyle: "bold",
            halign: "right",
            fontSize: 8.5,
          },
        },
      ],
      [
        {
          content: "TOTAL A PAGAR:",
          styles: { textColor: TEXT_DARK, fontStyle: "bold", fontSize: 10 },
        },
        {
          content: formatMoney(order.total),
          styles: {
            textColor: NAVY,
            fontStyle: "bold",
            halign: "right",
            fontSize: 11,
          },
        },
      ],
    ],
    styles: {
      lineColor: [203, 213, 225],
      lineWidth: 0.3,
      cellPadding: 2.8,
    },
  });

  // ── 7. Pie de página ──
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `${PROFORMA_COMPANY_NAME} · Proforma generada el ${formatDateTime(new Date())}`,
    pageWidth / 2,
    pageHeight - 10,
    { align: "center" }
  );

  return doc;
}
