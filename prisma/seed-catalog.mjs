import "dotenv/config";
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const snapshotPath = path.join(process.cwd(), "prisma", "catalog-snapshot.json");
  const data = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));

  console.log("Sincronizando catálogo desde prisma/catalog-snapshot.json...");

  // 1. Categorías
  const categoryMap = new Map();
  for (const cat of data.categories) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, description: cat.description, imageUrl: cat.imageUrl },
      create: { name: cat.name, slug: cat.slug, description: cat.description, imageUrl: cat.imageUrl },
    });
    categoryMap.set(cat.slug, record);
  }

  // 2. Marcas
  const brandMap = new Map();
  for (const b of data.brands) {
    let record = await prisma.brand.findFirst({
      where: { name: { equals: b.name, mode: "insensitive" } },
    });
    if (!record) {
      record = await prisma.brand.create({ data: { name: b.name, logoUrl: b.logoUrl } });
    }
    brandMap.set(b.name.toLowerCase(), record);
  }

  // 3. Secciones
  const sectionMap = new Map();
  for (const s of data.sections) {
    let record = await prisma.section.findFirst({
      where: {
        OR: [
          { name: { equals: s.name, mode: "insensitive" } },
          { slug: { equals: s.slug, mode: "insensitive" } },
        ],
      },
    });
    if (record) {
      record = await prisma.section.update({
        where: { id: record.id },
        data: { name: s.name, slug: s.slug, order: s.order, isActive: s.isActive },
      });
    } else {
      record = await prisma.section.create({
        data: { name: s.name, slug: s.slug, order: s.order, isActive: s.isActive },
      });
    }
    sectionMap.set(s.slug, record);
  }

  // 4. Tallas
  const sizeMap = new Map();
  for (const sz of data.sizes) {
    let record = await prisma.size.findFirst({
      where: { label: { equals: sz.label, mode: "insensitive" } },
    });
    if (!record) {
      record = await prisma.size.create({
        data: { label: sz.label, category: sz.category, sortOrder: sz.sortOrder },
      });
    }
    sizeMap.set(sz.label.toUpperCase(), record);
  }

  // 5. Colores
  const colorMap = new Map();
  for (const col of data.colors) {
    let record = await prisma.color.findFirst({
      where: { name: { equals: col.name, mode: "insensitive" } },
    });
    if (!record) {
      record = await prisma.color.create({
        data: {
          name: col.name,
          hex: col.hex,
          swatchUrl: col.swatchUrl,
          sourceImageUrl: col.sourceImageUrl,
          cropX: col.cropX,
          cropY: col.cropY,
          cropRadius: col.cropRadius,
        },
      });
    }
    colorMap.set(col.name.toLowerCase(), record);
  }

  // 6. Productos, Imágenes y Variantes
  const variantBySku = new Map();
  for (const prod of data.products) {
    const category = categoryMap.get(prod.categorySlug);
    if (!category) continue;
    const brand = prod.brandName ? brandMap.get(prod.brandName.toLowerCase()) : null;

    let product = await prisma.product.findUnique({ where: { code: prod.code } });
    if (!product) {
      product = await prisma.product.create({
        data: {
          code: prod.code,
          title: prod.title,
          slug: prod.slug,
          description: prod.description,
          material: prod.material,
          weight: prod.weight,
          isActive: prod.isActive,
          isFeatured: prod.isFeatured,
          categoryId: category.id,
          brandId: brand?.id || null,
        },
      });
    }

    const imageByUrl = new Map();
    const existingImages = await prisma.productImage.findMany({ where: { productId: product.id } });
    for (const exImg of existingImages) {
      imageByUrl.set(exImg.url, exImg);
    }

    for (const im of prod.images) {
      if (!imageByUrl.has(im.url)) {
        const col = im.colorName ? colorMap.get(im.colorName.toLowerCase()) : null;
        const createdImg = await prisma.productImage.create({
          data: {
            productId: product.id,
            url: im.url,
            alt: im.alt,
            order: im.order,
            colorId: col?.id || null,
          },
        });
        imageByUrl.set(im.url, createdImg);
      }
    }

    for (const v of prod.variants) {
      let variant = await prisma.productVariant.findUnique({ where: { sku: v.sku } });
      if (!variant) {
        const col = v.colorName ? colorMap.get(v.colorName.toLowerCase()) : null;
        const sz = v.sizeLabel ? sizeMap.get(v.sizeLabel.toUpperCase()) : null;
        const pImg = v.productImageUrl ? imageByUrl.get(v.productImageUrl) : null;
        const secConnect = (v.sectionSlugs || [])
          .map((slug) => sectionMap.get(slug))
          .filter(Boolean)
          .map((s) => ({ id: s.id }));

        variant = await prisma.productVariant.create({
          data: {
            productId: product.id,
            sku: v.sku,
            modelo: v.modelo,
            estampado: v.estampado,
            price: v.price,
            oldPrice: v.oldPrice,
            distributorPrice: v.distributorPrice,
            stock: v.stock,
            isActive: v.isActive,
            colorId: col?.id || null,
            sizeId: sz?.id || null,
            productImageId: pImg?.id || null,
            ...(secConnect.length > 0 ? { sections: { connect: secConnect } } : {}),
          },
        });

        for (const vi of v.imageUrls || []) {
          const linkImg = imageByUrl.get(vi.url);
          if (linkImg) {
            await prisma.variantImage.create({
              data: {
                variantId: variant.id,
                productImageId: linkImg.id,
                order: vi.order,
              },
            });
          }
        }
      }
      variantBySku.set(v.sku, variant);
    }
  }

  // 7. Movimientos iniciales de inventario
  let movesCreated = 0;
  for (const m of data.inventoryMoves || []) {
    const existingMove = await prisma.inventoryMove.findUnique({ where: { code: m.code } });
    if (existingMove) continue;
    const variant = variantBySku.get(m.sku);
    if (!variant) continue;
    await prisma.inventoryMove.create({
      data: {
        code: m.code,
        date: new Date(m.date),
        type: m.type,
        quantity: m.quantity,
        stockAfter: m.stockAfter,
        reason: m.reason,
        note: m.note,
        variantId: variant.id,
      },
    });
    movesCreated++;
  }

  console.log("Catálogo sincronizado correctamente:", {
    categories: data.categories.length,
    brands: data.brands.length,
    sections: data.sections.length,
    sizes: data.sizes.length,
    colors: data.colors.length,
    products: data.products.length,
    variants: variantBySku.size,
    movesCreated,
  });
}

main()
  .catch((err) => {
    console.error("Error sincronizando catálogo:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
