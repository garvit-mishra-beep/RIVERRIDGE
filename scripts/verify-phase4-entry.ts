import { prisma } from '../apps/api/src/lib/prisma';
import { closeDbPool } from '../apps/api/src/lib/db';

async function main() {
  const [products, skus, categories, collections, stocks] = await Promise.all([
    prisma.product.count(),
    prisma.productVariant.count(),
    prisma.category.count(),
    prisma.collection.count(),
    prisma.stockPosition.count(),
  ]);

  const categoryDetails = await prisma.category.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      _count: { select: { products: true } },
    },
  });

  const collectionDetails = await prisma.collection.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      _count: { select: { collectionProducts: true } },
    },
  });

  const sampleProducts = await prisma.product.findMany({
    take: 3,
    include: {
      category: true,
      variants: {
        take: 2,
        include: {
          stockPositions: true,
        },
      },
      collectionProducts: {
        include: {
          collection: true,
        },
      },
    },
  });

  console.log('=== PHASE 4 ENTRY VERIFICATION ===');
  console.log(`Total Products: ${products}`);
  console.log(`Total SKUs (Variants): ${skus}`);
  console.log(`Total Categories: ${categories}`);
  console.log(`Total Collections: ${collections}`);
  console.log(`Total Stock Positions: ${stocks}`);
  console.log('\n--- Categories ---');
  console.log(JSON.stringify(categoryDetails, null, 2));
  console.log('\n--- Collections ---');
  console.log(JSON.stringify(collectionDetails, null, 2));
  console.log('\n--- Sample Products & Stock Pools ---');
  console.log(JSON.stringify(sampleProducts, null, 2));

  await closeDbPool();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
