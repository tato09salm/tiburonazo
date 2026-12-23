import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RECEIPT_UPLOADABLE_STATUSES } from "@/lib/order-helpers";
import { mkdir, writeFile } from "fs/promises";
import { join } from "path";
import { v4 as uuidv4 } from "uuid";
import { revalidatePath } from "next/cache";

const ALLOWED_MIME_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

interface Context {
  params: Promise<{ code: string }>;
}

export async function POST(request: NextRequest, context: Context) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });
  }

  const { code } = await context.params;
  const order = await prisma.order.findUnique({
    where: { code },
    select: { id: true, userId: true, status: true, code: true },
  });

  if (!order) {
    return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
  }

  if (order.userId !== session.user.id) {
    return NextResponse.json({ error: "No autorizado para este pedido" }, { status: 403 });
  }

  if (!RECEIPT_UPLOADABLE_STATUSES.includes(order.status)) {
    return NextResponse.json(
      { error: "Este pedido ya no admite subida de comprobantes en su estado actual." },
      { status: 400 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "Selecciona una imagen o PDF del comprobante." }, { status: 400 });
    }

    const ext = ALLOWED_MIME_MAP[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Formato no permitido. Usa JPG, PNG, WEBP o PDF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "El archivo supera el tamaño máximo de 5 MB." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const fileName = `${order.code}-${uuidv4().slice(0, 8)}.${ext}`;
    const uploadDir = join(process.cwd(), "public", "uploads", "receipts");
    await mkdir(uploadDir, { recursive: true });
    await writeFile(join(uploadDir, fileName), buffer);

    const receiptUrl = `/uploads/receipts/${fileName}`;

    await prisma.order.update({
      where: { id: order.id },
      data: {
        receiptUrl,
        receiptUploadedAt: new Date(),
        receiptRejectionReason: null,
        status: "POR_CONFIRMAR",
        // Pausamos la expiración automática mientras el vendedor valida el comprobante
        expiresAt: null,
      },
    });

    revalidatePath(`/pedido/${order.code}`);
    revalidatePath("/cuenta");
    revalidatePath("/admin/orders");

    return NextResponse.json({
      success: true,
      receiptUrl,
      status: "POR_CONFIRMAR",
    });
  } catch (err) {
    console.error("Error subiendo comprobante:", err);
    return NextResponse.json(
      { error: "Error al guardar el comprobante. Intenta nuevamente." },
      { status: 500 }
    );
  }
}
