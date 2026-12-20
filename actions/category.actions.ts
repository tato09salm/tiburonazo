"use server";

import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";
import { revalidatePath } from "next/cache";

export async function getCategories() {
  return prisma.category.findMany({
    orderBy: { name: "asc" },
    include: {
      children: {
        orderBy: { name: "asc" },
        include: { _count: { select: { products: true } } },
      },
      _count: { select: { products: true } },
    },
    where: { parentId: null },
  });
}

export async function getAllCategories() {
  return prisma.category.findMany({ orderBy: { name: "asc" } });
}

export async function getCategoryBySlug(slug: string) {
  return prisma.category.findUnique({ where: { slug }, include: { children: true } });
}

export async function createCategory(data: {
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
}) {
  const name = data.name.trim();
  const slug = slugify(name);
  try {
    const cat = await prisma.category.create({
      data: {
        name,
        slug,
        description: data.description?.trim() ? data.description.trim() : null,
        imageUrl: data.imageUrl?.trim() ? data.imageUrl.trim() : null,
        parentId: data.parentId?.trim() ? data.parentId.trim() : null,
      },
    });
    revalidatePath("/admin/categories");
    revalidatePath("/admin/products");
    revalidatePath("/productos");
    revalidatePath("/");
    return cat;
  } catch (err: any) {
    if (err?.code === "P2002") {
      throw new Error("Ya existe una categoría con ese nombre.");
    }
    throw err;
  }
}

export async function updateCategory(
  id: string,
  data: Partial<{
    name: string;
    description?: string | null;
    imageUrl?: string | null;
    parentId?: string | null;
  }>
) {
  const updateData: {
    name?: string;
    slug?: string;
    description?: string | null;
    imageUrl?: string | null;
    parentId?: string | null;
  } = {};

  if (data.name !== undefined) {
    const trimmed = data.name.trim();
    if (!trimmed) throw new Error("El nombre no puede estar vacío");
    updateData.name = trimmed;
    updateData.slug = slugify(trimmed);
  }

  if (data.description !== undefined) {
    updateData.description = data.description?.trim() ? data.description.trim() : null;
  }

  if (data.imageUrl !== undefined) {
    updateData.imageUrl = data.imageUrl?.trim() ? data.imageUrl.trim() : null;
  }

  if (data.parentId !== undefined) {
    const pId = data.parentId?.trim() ? data.parentId.trim() : null;
    if (pId === id) {
      throw new Error("Una categoría no puede ser subcategoría de sí misma");
    }
    if (pId) {
      const childCount = await prisma.category.count({ where: { parentId: id } });
      if (childCount > 0) {
        throw new Error("Esta categoría ya tiene subcategorías; no puede convertirse en subcategoría.");
      }
    }
    updateData.parentId = pId;
  }

  try {
    const cat = await prisma.category.update({
      where: { id },
      data: updateData,
    });
    revalidatePath("/admin/categories");
    revalidatePath("/admin/products");
    revalidatePath("/productos");
    revalidatePath("/");
    return cat;
  } catch (err: any) {
    if (err?.code === "P2002") {
      throw new Error("Ya existe una categoría con ese nombre.");
    }
    throw err;
  }
}

export async function deleteCategory(id: string) {
  try {
    // Verificar si tiene productos asociados
    const categoryWithProducts = await prisma.category.findUnique({
      where: { id },
      include: { 
        _count: { select: { products: true } },
        children: { select: { id: true } }
      }
    });

    if (categoryWithProducts && categoryWithProducts._count.products > 0) {
      throw new Error(`No se puede eliminar la categoría porque tiene ${categoryWithProducts._count.products} productos asociados.`);
    }

    if (categoryWithProducts && categoryWithProducts.children.length > 0) {
      throw new Error(`No se puede eliminar la categoría porque tiene subcategorías asociadas.`);
    }

    await prisma.category.delete({ where: { id } });
    revalidatePath("/admin/categories");
    revalidatePath("/admin/products");
    revalidatePath("/productos");
    revalidatePath("/");
  } catch (error) {
    if (error instanceof Error) throw error;
    throw new Error("Error al eliminar la categoría");
  }
}
