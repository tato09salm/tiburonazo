"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getBrands() {
  return prisma.brand.findMany({
    orderBy: { name: "asc" },
  });
}

export async function createBrand(data: { name: string; logoUrl?: string | null }) {
  const name = data.name.trim().toUpperCase();
  if (!name) throw new Error("El nombre de la marca es obligatorio.");
  const existing = await prisma.brand.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
  });
  if (existing) throw new Error("Ya existe una marca con ese nombre.");
  try {
    const brand = await prisma.brand.create({
      data: {
        name,
        logoUrl: data.logoUrl?.trim() || null,
      },
    });
    revalidatePath("/admin", "layout");
    revalidatePath("/admin/products");
    revalidatePath("/productos");
    return brand;
  } catch (err: any) {
    if (err?.code === "P2002") {
      throw new Error("Ya existe una marca con ese nombre.");
    }
    throw err;
  }
}

export async function updateBrand(id: string, data: { name: string; logoUrl?: string | null }) {
  const name = data.name.trim().toUpperCase();
  if (!name) throw new Error("El nombre de la marca es obligatorio.");
  const existing = await prisma.brand.findFirst({
    where: {
      name: { equals: name, mode: "insensitive" },
      NOT: { id },
    },
  });
  if (existing) throw new Error("Ya existe una marca con ese nombre.");
  try {
    const brand = await prisma.brand.update({
      where: { id },
      data: {
        name,
        ...(data.logoUrl !== undefined && { logoUrl: data.logoUrl?.trim() || null }),
      },
    });
    revalidatePath("/admin", "layout");
    revalidatePath("/admin/products");
    revalidatePath("/productos");
    return brand;
  } catch (err: any) {
    if (err?.code === "P2002") {
      throw new Error("Ya existe una marca con ese nombre.");
    }
    throw err;
  }
}

export async function deleteBrand(id: string) {
  try {
    // Verificar si la marca tiene productos asociados
    const brandWithProducts = await prisma.brand.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } }
    });

    if (brandWithProducts && brandWithProducts._count.products > 0) {
      throw new Error(`No se puede eliminar la marca porque tiene ${brandWithProducts._count.products} productos asociados.`);
    }

    await prisma.brand.delete({
      where: { id },
    });
    revalidatePath("/admin", "layout");
    revalidatePath("/admin/products");
    revalidatePath("/productos");
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Error al eliminar la marca");
  }
}
