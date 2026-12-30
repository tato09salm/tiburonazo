"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getSections() {
  if (!(prisma as any).section) return [];
  return await prisma.section.findMany({
    orderBy: { order: "asc" },
  });
}

export async function getActiveSections() {
  if (!(prisma as any).section) return [];
  
  const sections = await prisma.section.findMany({
    where: { isActive: true },
    include: {
      variants: {
        where: { isActive: true },
        include: {
          productImage: {
            select: { url: true },
          },
          product: {
            select: {
              isActive: true,
              category: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                }
              }
            }
          }
        }
      }
    },
    orderBy: { order: "asc" },
  });

  return sections.map(section => ({
    ...section,
    variants: section.variants.filter(v => v.product?.isActive),
  }));
}

export async function createSection(data: {
  name: string;
  slug: string;
  order: number;
  isActive: boolean;
}) {
  const name = data.name.trim();
  const slug = data.slug.trim().toLowerCase();

  if (!name || !slug) {
    throw new Error("El nombre y el slug de la sección son obligatorios");
  }

  // Verificar unicidad de nombre y slug (sin distinguir mayúsculas/minúsculas)
  const existing = await prisma.section.findFirst({
    where: {
      OR: [
        { name: { equals: name, mode: "insensitive" } },
        { slug: { equals: slug, mode: "insensitive" } }
      ]
    }
  });

  if (existing) {
    throw new Error("El nombre o el slug de la sección ya existen");
  }

  try {
    const section = await prisma.section.create({
      data: {
        ...data,
        name,
        slug,
      },
    });
    revalidatePath("/admin/sections");
    revalidatePath("/");
    return section;
  } catch (error: any) {
    if (error?.code === "P2002") {
      throw new Error("El nombre o el slug de la sección ya existen");
    }
    throw error;
  }
}

export async function updateSection(
  id: string,
  data: {
    name?: string;
    slug?: string;
    order?: number;
    isActive?: boolean;
  }
) {
  const name = data.name !== undefined ? data.name.trim() : undefined;
  const slug = data.slug !== undefined ? data.slug.trim().toLowerCase() : undefined;

  if (name !== undefined && !name) {
    throw new Error("El nombre de la sección es obligatorio");
  }
  if (slug !== undefined && !slug) {
    throw new Error("El slug de la sección es obligatorio");
  }

  // Verificar unicidad si se cambia nombre o slug (sin distinguir mayúsculas/minúsculas)
  if (name || slug) {
    const existing = await prisma.section.findFirst({
      where: {
        id: { not: id },
        OR: [
          ...(name ? [{ name: { equals: name, mode: "insensitive" as const } }] : []),
          ...(slug ? [{ slug: { equals: slug, mode: "insensitive" as const } }] : [])
        ]
      }
    });

    if (existing) {
      throw new Error("El nombre o el slug de la sección ya existen");
    }
  }

  try {
    const section = await prisma.section.update({
      where: { id },
      data: {
        ...data,
        ...(name !== undefined ? { name } : {}),
        ...(slug !== undefined ? { slug } : {}),
      },
    });
    revalidatePath("/admin/sections");
    revalidatePath("/");
    return section;
  } catch (error: any) {
    if (error?.code === "P2002") {
      throw new Error("El nombre o el slug de la sección ya existen");
    }
    throw error;
  }
}

export async function deleteSection(id: string) {
  const variantCount = await prisma.productVariant.count({
    where: {
      sections: {
        some: { id }
      }
    }
  });

  if (variantCount > 0) {
    throw new Error("Esta sección está en uso");
  }

  await prisma.section.delete({
    where: { id },
  });
  revalidatePath("/admin/sections");
  revalidatePath("/");
}

export async function toggleSectionStatus(id: string, currentStatus: boolean) {
  const section = await prisma.section.update({
    where: { id },
    data: { isActive: !currentStatus },
  });
  revalidatePath("/admin/sections");
  revalidatePath("/");
  return section;
}
