"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getColors() {
  return prisma.color.findMany({
    orderBy: { name: "asc" },
  });
}

export async function createColor(data: {
  name: string;
  hex?: string | null;
  swatchUrl?: string | null;
  sourceImageUrl?: string | null;
  cropX?: number | null;
  cropY?: number | null;
  cropRadius?: number | null;
}) {
  const name = data.name.trim();
  if (!name) throw new Error("El nombre del color es obligatorio.");
  try {
    const color = await prisma.color.create({
      data: {
        ...data,
        name,
        hex: data.hex?.trim() || null,
      },
    });
    revalidatePath("/admin", "layout");
    revalidatePath("/admin/products");
    revalidatePath("/productos");
    return color;
  } catch (err: any) {
    if (err?.code === "P2002") {
      throw new Error("Ya existe un color con ese nombre.");
    }
    throw err;
  }
}

export async function updateColor(
  id: string,
  data: {
    name: string;
    hex?: string | null;
    swatchUrl?: string | null;
    sourceImageUrl?: string | null;
    cropX?: number | null;
    cropY?: number | null;
    cropRadius?: number | null;
  }
) {
  const name = data.name.trim();
  if (!name) throw new Error("El nombre del color es obligatorio.");
  try {
    const updatePayload: any = {
      ...data,
      name,
    };
    if (data.hex !== undefined) {
      updatePayload.hex = data.hex?.trim() || null;
    }
    const color = await prisma.color.update({
      where: { id },
      data: updatePayload,
    });
    revalidatePath("/admin", "layout");
    revalidatePath("/admin/products");
    revalidatePath("/productos");
    return color;
  } catch (err: any) {
    if (err?.code === "P2002") {
      throw new Error("Ya existe un color con ese nombre.");
    }
    throw err;
  }
}

export async function deleteColor(id: string) {
  try {
    const colorWithVariants = await prisma.color.findUnique({
      where: { id },
      include: { _count: { select: { variants: true } } },
    });

    if (colorWithVariants && colorWithVariants._count.variants > 0) {
      throw new Error(
        `No se puede eliminar el color porque tiene ${colorWithVariants._count.variants} variantes de productos asociadas.`
      );
    }

    await prisma.color.delete({
      where: { id },
    });
    revalidatePath("/admin", "layout");
    revalidatePath("/admin/products");
    revalidatePath("/productos");
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Error al eliminar el color");
  }
}
