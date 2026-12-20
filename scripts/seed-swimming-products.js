const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log("Iniciando población de productos de natación...");

  // 1. Obtener o verificar marcas
  let winner = await prisma.brand.findUnique({ where: { name: "WINNER" } });
  if (!winner) winner = await prisma.brand.create({ data: { name: "WINNER" } });

  let tiburonazo = await prisma.brand.findUnique({ where: { name: "TIBURONAZO" } });
  if (!tiburonazo) tiburonazo = await prisma.brand.create({ data: { name: "TIBURONAZO" } });

  let protex = await prisma.brand.findUnique({ where: { name: "PROTEX" } });
  if (!protex) protex = await prisma.brand.create({ data: { name: "PROTEX" } });

  // 2. Obtener o verificar colores
  let colorNegro = await prisma.color.findUnique({ where: { name: "NEGRO" } });
  if (!colorNegro) colorNegro = await prisma.color.create({ data: { name: "NEGRO", hex: "#000000" } });

  let colorAzul = await prisma.color.findUnique({ where: { name: "AZUL" } });
  if (!colorAzul) colorAzul = await prisma.color.create({ data: { name: "AZUL", hex: "#0055FF" } });

  // 3. Obtener o verificar tallas
  let sizeUnico = await prisma.size.findUnique({ where: { label: "Unico" } });
  if (!sizeUnico) sizeUnico = await prisma.size.create({ data: { label: "Unico", sortOrder: 0 } });

  let sizeM = await prisma.size.findUnique({ where: { label: "M" } });
  if (!sizeM) sizeM = await prisma.size.create({ data: { label: "M", sortOrder: 2 } });

  let sizeS = await prisma.size.findUnique({ where: { label: "S" } });
  if (!sizeS) sizeS = await prisma.size.create({ data: { label: "S", sortOrder: 1 } });

  let sizeL = await prisma.size.findUnique({ where: { label: "L" } });
  if (!sizeL) sizeL = await prisma.size.create({ data: { label: "L", sortOrder: 3 } });

  // 4. Obtener categorías
  const catAccesorios = await prisma.category.findFirst({ where: { slug: "accesorios" } });
  const catRopaBano = await prisma.category.findFirst({ where: { slug: "ropa-de-bano" } });
  const catEnterizos = await prisma.category.findFirst({ where: { slug: "enterizos" } });
  const catEquipamiento = await prisma.category.findFirst({
    where: { OR: [{ slug: "equipamiento-" }, { slug: "equipamiento" }] }
  });

  if (!catAccesorios || !catRopaBano || !catEnterizos) {
    throw new Error("Faltan categorías base en la base de datos.");
  }

  // Asignar imágenes atractivas a las categorías si están vacías
  if (!catAccesorios.imageUrl) {
    await prisma.category.update({
      where: { id: catAccesorios.id },
      data: {
        imageUrl: "https://images.unsplash.com/photo-1576610616656-d3aa5d1f4534?w=800&q=80",
        description: "Lentes, gorros, tapones y accesorios esenciales de natación"
      }
    });
    console.log("✓ Imagen asignada a categoría Accesorios");
  }

  if (!catRopaBano.imageUrl) {
    await prisma.category.update({
      where: { id: catRopaBano.id },
      data: {
        imageUrl: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=800&q=80",
        description: "Bañadores, jammers y trajes para entrenamiento y competición"
      }
    });
    console.log("✓ Imagen asignada a categoría Ropa de baño");
  }

  if (!catEnterizos.imageUrl) {
    await prisma.category.update({
      where: { id: catEnterizos.id },
      data: {
        imageUrl: "https://images.unsplash.com/photo-1582845512747-e42001c95638?w=800&q=80",
        description: "Trajes de baño de una pieza con máxima comodidad y soporte"
      }
    });
    console.log("✓ Imagen asignada a categoría Enterizos");
  }

  if (catEquipamiento && !catEquipamiento.imageUrl) {
    await prisma.category.update({
      where: { id: catEquipamiento.id },
      data: {
        imageUrl: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=800&q=80",
        description: "Aletas, tablas, pullbuoys y equipo técnico de entrenamiento"
      }
    });
    console.log("✓ Imagen asignada a categoría Equipamiento");
  }

  // 5. Obtener secciones para vincular las variantes
  const secAccesorios = await prisma.section.findFirst({ where: { slug: "accesorios" } });
  const secHombre = await prisma.section.findFirst({ where: { slug: "hombre" } });
  const secMujer = await prisma.section.findFirst({ where: { slug: "mujer" } });

  // Lista de 5 productos
  const productsToSeed = [
    {
      code: "LNT-001",
      title: "Lentes de Natación Hidrodinámicos Anti-Fog Pro",
      slug: "lentes-natacion-hidrodinamicos-anti-fog-pro",
      description: "Lentes de natación de alto rendimiento con protección UV y recubrimiento antivaho duradero. Correa doble de silicona ajustable y puente nasal intercambiable para un ajuste ergonómico y sellado estanco perfecto.",
      material: "Policarbonato y Silicona Hipoalergénica",
      categoryId: catAccesorios.id,
      brandId: winner.id,
      isFeatured: true,
      imageUrl: "https://images.unsplash.com/photo-1576610616656-d3aa5d1f4534?w=800&q=80",
      variant: {
        sku: "LNT-001-NEG-UNI",
        price: 69.00,
        oldPrice: 89.00,
        stock: 30,
        colorId: colorNegro.id,
        sizeId: sizeUnico.id,
        sectionId: secAccesorios?.id,
      }
    },
    {
      code: "GOR-001",
      title: "Gorro de Natación Silicona Competición Tiburón",
      slug: "gorro-natacion-silicona-competicion-tiburon",
      description: "Gorro de natación 100% silicona elástica premium de alta densidad. Diseño anatómico 3D que reduce la fricción y resistencia en el agua, protegiendo el cabello contra el cloro.",
      material: "100% Silicona Elástica Premium",
      categoryId: catAccesorios.id,
      brandId: tiburonazo.id,
      isFeatured: true,
      imageUrl: "https://images.unsplash.com/photo-1530549387789-4c1017266635?w=800&q=80",
      variant: {
        sku: "GOR-001-AZL-UNI",
        price: 35.00,
        oldPrice: 45.00,
        stock: 50,
        colorId: colorAzul.id,
        sizeId: sizeUnico.id,
        sectionId: secAccesorios?.id,
      }
    },
    {
      code: "JAM-001",
      title: "Bañador Jammer de Competición FastSkin",
      slug: "banador-jammer-de-competicion-fastskin",
      description: "Bañador tipo Jammer con tecnología de compresión muscular para entrenamientos intensos y competencias. Tejido de secado ultra rápido con máxima resistencia al cloro y al desgaste.",
      material: "80% Poliamida, 20% Elastano (Resistente al Cloro)",
      categoryId: catRopaBano.id,
      brandId: tiburonazo.id,
      isFeatured: true,
      imageUrl: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=800&q=80",
      variant: {
        sku: "JAM-001-NEG-M",
        price: 89.00,
        oldPrice: 110.00,
        stock: 20,
        colorId: colorNegro.id,
        sizeId: sizeM.id,
        sectionId: secHombre?.id,
      }
    },
    {
      code: "ENT-001",
      title: "Traje de Baño Enterizo Espalda Cruzada Training",
      slug: "traje-de-bano-enterizo-espalda-cruzada-training",
      description: "Traje de baño enterizo con espalda ergonómica en tirantes cruzados, diseñado para ofrecer soporte seguro y libertad total de movimiento en cada estilo de natación. Protección UV 50+.",
      material: "Poliéster PBT Endurance de Alta Resistencia",
      categoryId: catEnterizos.id,
      brandId: protex.id,
      isFeatured: true,
      imageUrl: "https://images.unsplash.com/photo-1582845512747-e42001c95638?w=800&q=80",
      variant: {
        sku: "ENT-001-AZL-S",
        price: 95.00,
        oldPrice: 125.00,
        stock: 18,
        colorId: colorAzul.id,
        sizeId: sizeS.id,
        sectionId: secMujer?.id,
      }
    },
    {
      code: "ALT-001",
      title: "Aletas Cortas de Natación PowerFin Training",
      slug: "aletas-cortas-de-natacion-powerfin-training",
      description: "Aletas de pala corta creadas para desarrollar potencia de patada, velocidad y mejorar la postura hidrodinámica en el agua. Fabricadas en silicona suave con talón abierto para evitar calambres.",
      material: "100% Silicona Moldeada Hipoalergénica",
      categoryId: catEquipamiento ? catEquipamiento.id : catAccesorios.id,
      brandId: winner.id,
      isFeatured: true,
      imageUrl: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=800&q=80",
      variant: {
        sku: "ALT-001-AZL-L",
        price: 129.00,
        oldPrice: 159.00,
        stock: 15,
        colorId: colorAzul.id,
        sizeId: sizeL.id,
        sectionId: secAccesorios?.id,
      }
    },
  ];

  for (const item of productsToSeed) {
    // Verificar si el producto ya existe por código o slug
    let product = await prisma.product.findFirst({
      where: {
        OR: [{ code: item.code }, { slug: item.slug }]
      }
    });

    if (product) {
      console.log(`- Producto ya existe: ${item.title} (Código: ${item.code})`);
      continue;
    }

    // 1. Crear el producto
    product = await prisma.product.create({
      data: {
        code: item.code,
        title: item.title,
        slug: item.slug,
        description: item.description,
        material: item.material,
        categoryId: item.categoryId,
        brandId: item.brandId,
        isActive: true,
        isFeatured: item.isFeatured,
      }
    });

    // 2. Crear la imagen principal del producto
    const prodImage = await prisma.productImage.create({
      data: {
        productId: product.id,
        url: item.imageUrl,
        alt: item.title,
        order: 0,
        colorId: item.variant.colorId,
      }
    });

    // 3. Crear la variante del producto
    const variantData = {
      productId: product.id,
      sku: item.variant.sku,
      price: item.variant.price,
      oldPrice: item.variant.oldPrice,
      stock: item.variant.stock,
      colorId: item.variant.colorId,
      sizeId: item.variant.sizeId,
      productImageId: prodImage.id,
      isActive: true,
    };

    if (item.variant.sectionId) {
      variantData.sections = {
        connect: [{ id: item.variant.sectionId }]
      };
    }

    const variant = await prisma.productVariant.create({
      data: variantData
    });

    // 4. Vincular imagen de variante
    await prisma.variantImage.create({
      data: {
        variantId: variant.id,
        productImageId: prodImage.id,
        order: 0,
      }
    });

    console.log(`✓ Creado producto: ${item.title} con variante SKU: ${item.variant.sku}`);
  }

  console.log("¡Población completada con éxito!");
}

main()
  .catch((e) => {
    console.error("Error al poblar productos:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
