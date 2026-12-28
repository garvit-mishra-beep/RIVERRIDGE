import { prisma } from '../apps/api/src/lib/prisma';
import { closeDbPool } from '../apps/api/src/lib/db';

async function main() {
  console.log('--- ENRICHING PHASE 04 CATALOGUE DATA (Media, Collections, Size Guides) ---');

  const products = await prisma.product.findMany({
    include: { category: true, variants: true },
    orderBy: { createdAt: 'asc' },
  });
  const collections = await prisma.collection.findMany();
  const categories = await prisma.category.findMany();

  console.log(`Found ${products.length} products, ${collections.length} collections, ${categories.length} categories.`);

  // 1. Populate Size Guides for Categories
  console.log('Seeding category size guides...');
  await prisma.sizeGuide.deleteMany();

  const shirtCategory = categories.find((c) => c.slug === 'shirts');
  const trouserCategory = categories.find((c) => c.slug === 'trousers');
  const tshirtCategory = categories.find((c) => c.slug === 't-shirts');

  if (shirtCategory) {
    await prisma.sizeGuide.create({
      data: {
        categoryId: shirtCategory.id,
        name: 'Shirts & Tailoring Size Guide',
        unit: 'INCHES',
        measurementsJson: [
          { size: '38 (S)', collar: 15.0, chest: 39.5, waist: 36.0, sleeve: 34.0, length: 30.0 },
          { size: '39 (M)', collar: 15.5, chest: 41.5, waist: 38.0, sleeve: 34.5, length: 30.5 },
          { size: '40 (M-L)', collar: 16.0, chest: 43.5, waist: 40.0, sleeve: 35.0, length: 31.0 },
          { size: '42 (L)', collar: 16.5, chest: 45.5, waist: 42.0, sleeve: 35.5, length: 31.5 },
          { size: '44 (XL)', collar: 17.5, chest: 48.5, waist: 45.0, sleeve: 36.0, length: 32.0 },
        ],
      },
    });
  }

  if (trouserCategory) {
    await prisma.sizeGuide.create({
      data: {
        categoryId: trouserCategory.id,
        name: 'Trousers Tailoring Size Guide',
        unit: 'INCHES',
        measurementsJson: [
          { size: '30', waist: 30.5, hip: 38.0, rise: 10.5, inseam: 32.0, thigh: 24.0, hem: 14.5 },
          { size: '32', waist: 32.5, hip: 40.0, rise: 11.0, inseam: 32.0, thigh: 25.0, hem: 15.0 },
          { size: '34', waist: 34.5, hip: 42.0, rise: 11.5, inseam: 32.5, thigh: 26.0, hem: 15.5 },
          { size: '36', waist: 36.5, hip: 44.0, rise: 12.0, inseam: 33.0, thigh: 27.0, hem: 16.0 },
          { size: '38', waist: 38.5, hip: 46.0, rise: 12.5, inseam: 33.0, thigh: 28.0, hem: 16.5 },
        ],
      },
    });
  }

  if (tshirtCategory) {
    await prisma.sizeGuide.create({
      data: {
        categoryId: tshirtCategory.id,
        name: 'T-Shirts & Polos Size Guide',
        unit: 'INCHES',
        measurementsJson: [
          { size: 'S', chest: 38.0, shoulder: 17.0, length: 27.5, sleeve: 8.5 },
          { size: 'M', chest: 40.5, shoulder: 17.75, length: 28.5, sleeve: 9.0 },
          { size: 'L', chest: 43.0, shoulder: 18.5, length: 29.5, sleeve: 9.5 },
          { size: 'XL', chest: 46.0, shoulder: 19.5, length: 30.5, sleeve: 10.0 },
          { size: 'XXL', chest: 49.0, shoulder: 20.5, length: 31.5, sleeve: 10.5 },
        ],
      },
    });
  }

  // 2. Populate CollectionProducts
  console.log('Seeding collection product relationships...');
  await prisma.collectionProduct.deleteMany();

  const collectionMap = new Map(collections.map((c) => [c.slug, c.id]));
  const collectionProductData: any[] = [];

  // Categorize products: first 20 shirts, next 20 trousers, last 20 tshirts
  const shirts = products.filter((p) => p.category.slug === 'shirts');
  const trousers = products.filter((p) => p.category.slug === 'trousers');
  const tshirts = products.filter((p) => p.category.slug === 't-shirts');

  // Distribution logic:
  // St. James Core Classics: shirts 0..5, trousers 0..5, tshirts 0..5
  const stJamesId = collectionMap.get('st-james-classics');
  if (stJamesId) {
    [...shirts.slice(0, 6), ...trousers.slice(0, 6), ...tshirts.slice(0, 6)].forEach((p, idx) => {
      collectionProductData.push({ collectionId: stJamesId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  // Savile Row Formals: formal shirts & trousers
  const savileId = collectionMap.get('savile-formals');
  if (savileId) {
    [...shirts.slice(0, 8), ...trousers.slice(0, 8)].forEach((p, idx) => {
      collectionProductData.push({ collectionId: savileId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  // Sovereign Collection: regal structured shirts & trousers
  const sovereignId = collectionMap.get('sovereign');
  if (sovereignId) {
    [...shirts.slice(6, 12), ...trousers.slice(6, 12)].forEach((p, idx) => {
      collectionProductData.push({ collectionId: sovereignId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  // Riviera Linen: linen shirts, relaxed trousers, polos
  const rivieraId = collectionMap.get('riviera-linen');
  if (rivieraId) {
    [...shirts.slice(12, 17), ...trousers.slice(12, 17), ...tshirts.slice(0, 5)].forEach((p, idx) => {
      collectionProductData.push({ collectionId: rivieraId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  // Regent Minimalist Leisure: tshirts & polos & casual trousers
  const regentId = collectionMap.get('regent-leisure');
  if (regentId) {
    [...tshirts.slice(0, 12), ...trousers.slice(15, 20)].forEach((p, idx) => {
      collectionProductData.push({ collectionId: regentId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  // Belgrave Monochromes: shirts, trousers, t-shirts
  const belgraveId = collectionMap.get('belgrave-monochrome');
  if (belgraveId) {
    [...shirts.slice(3, 8), ...trousers.slice(3, 8), ...tshirts.slice(3, 8)].forEach((p, idx) => {
      collectionProductData.push({ collectionId: belgraveId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  // Mayfair Autumn Tailoring:
  const mayfairId = collectionMap.get('mayfair-autumn');
  if (mayfairId) {
    [...shirts.slice(8, 14), ...trousers.slice(8, 14)].forEach((p, idx) => {
      collectionProductData.push({ collectionId: mayfairId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  // Deccan Heritage Silks:
  const deccanId = collectionMap.get('deccan-silks');
  if (deccanId) {
    [...shirts.slice(14, 20), ...trousers.slice(14, 20)].forEach((p, idx) => {
      collectionProductData.push({ collectionId: deccanId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  // Kashmir Luxe:
  const kashmirId = collectionMap.get('kashmir-luxe');
  if (kashmirId) {
    [...shirts.slice(5, 11), ...trousers.slice(5, 11)].forEach((p, idx) => {
      collectionProductData.push({ collectionId: kashmirId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  // Imperial Ceremonial:
  const imperialId = collectionMap.get('imperial-ceremonial');
  if (imperialId) {
    [...shirts.slice(16, 20), ...trousers.slice(16, 20)].forEach((p, idx) => {
      collectionProductData.push({ collectionId: imperialId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  // Filter out duplicates per [collectionId, productId]
  const uniqueCPMap = new Map();
  for (const item of collectionProductData) {
    const key = `${item.collectionId}-${item.productId}`;
    if (!uniqueCPMap.has(key)) {
      uniqueCPMap.set(key, item);
    }
  }

  await prisma.collectionProduct.createMany({
    data: Array.from(uniqueCPMap.values()),
  });
  console.log(`Created ${uniqueCPMap.size} collection-product associations across 10 collections.`);

  // 3. Populate ProductMedia (Primary and Detail Images for all 60 Products)
  console.log('Seeding product media records...');
  await prisma.productMedia.deleteMany();

  const mediaData: any[] = [];

  const shirtImages = [
    { primary: '/images/prod-oxford-shirt.jpg', secondary: '/images/cat-shirts.jpg' },
    { primary: '/images/cat-shirts.jpg', secondary: '/images/prod-oxford-shirt.jpg' },
  ];

  const trouserImages = [
    { primary: '/images/prod-pleat-trouser.jpg', secondary: '/images/cat-trousers.jpg' },
    { primary: '/images/cat-trousers.jpg', secondary: '/images/prod-pleat-trouser.jpg' },
  ];

  const tshirtImages = [
    { primary: '/images/prod-heavyweight-tee.jpg', secondary: '/images/cat-tshirts.jpg' },
    { primary: '/images/prod-riviera-polo.jpg', secondary: '/images/cat-tshirts.jpg' },
    { primary: '/images/cat-tshirts.jpg', secondary: '/images/prod-heavyweight-tee.jpg' },
  ];

  for (let i = 0; i < products.length; i++) {
    const prod = products[i];
    let imgPair: { primary: string; secondary: string };

    if (prod.category.slug === 'shirts') {
      imgPair = shirtImages[i % shirtImages.length];
    } else if (prod.category.slug === 'trousers') {
      imgPair = trouserImages[i % trouserImages.length];
    } else {
      imgPair = tshirtImages[i % tshirtImages.length];
    }

    // Primary image
    mediaData.push({
      productId: prod.id,
      url: imgPair.primary,
      altText: `${prod.name} in handcrafted quiet luxury menswear fabric`,
      mediaType: 'IMAGE',
      sortOrder: 0,
      isPrimary: true,
    });

    // Secondary detail image
    mediaData.push({
      productId: prod.id,
      url: imgPair.secondary,
      altText: `${prod.name} fabric and tailoring craftsmanship detail`,
      mediaType: 'IMAGE',
      sortOrder: 1,
      isPrimary: false,
    });
  }

  await prisma.productMedia.createMany({ data: mediaData });
  console.log(`Created ${mediaData.length} media records (2 images per product across 60 products).`);

  await closeDbPool();
  console.log('--- ENRICHMENT COMPLETED SUCCESSFULLY ---');
}

main().catch((err) => {
  console.error('Enrichment failed:', err);
  process.exit(1);
});
