import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { StorefrontLayout } from '@/components/StorefrontLayout';
import { ProductDetailView } from '@/components/ProductDetailView';
import { getProductBySlug } from '@/lib/api';

export const revalidate = 0;

interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    return {
      title: 'Product Not Found — RIVERRIDGE',
    };
  }

  return {
    title: `${product.name} — RIVERRIDGE Menswear`,
    description: product.description || `Explore ${product.name} crafted in our dedicated workshops.`,
  };
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  return (
    <StorefrontLayout>
      <ProductDetailView product={product} />
    </StorefrontLayout>
  );
}
