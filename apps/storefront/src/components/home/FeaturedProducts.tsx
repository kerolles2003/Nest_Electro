'use client';

import { ProductCard, ProductCardSkeleton } from '@/components/ProductCard';
import { SectionHeading } from '@/components/home/SectionHeading';
import type { ProductCardDTO } from '@nest/types';

interface FeaturedProductsProps {
  products: ProductCardDTO[];
}

export function FeaturedProducts({ products }: FeaturedProductsProps) {
  if (!products.length) return null;

  return (
    <section className="container-nest section-gap">
      <SectionHeading
        kicker="Popular for Robotics & Graduation Projects"
        title="Featured components"
        href="/products?sort=featured"
        linkLabel="Shop more"
      />

      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-8">
        {products.map((product, index) => (
          <div 
            key={product.id} 
            className="animate-impeccable-reveal" 
            style={{ animationDelay: `${index * 100}ms` }}
          >
            <ProductCard
              product={product}
              variant="grid"
              className="h-full"
            />
          </div>
        ))}
      </div>
    </section>
  );
}

export function FeaturedProductsSkeleton() {
  return (
    <section className="container-nest section-gap">
      <div className="flex justify-between items-center mb-5">
        <div className="h-6 w-40 bg-[var(--color-border)] animate-pulse rounded" />
        <div className="h-4 w-16 bg-[var(--color-border)] animate-pulse rounded" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-8">
        {Array.from({ length: 10 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </section>
  );
}
