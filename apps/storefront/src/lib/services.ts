import 'server-only';

import { cache } from 'react';
import { createClient } from './supabase';
import { ProductService } from '@nest/services';
import { SupabaseProductProvider, SupabaseCategoryProvider, SupabaseBrandProvider, PostgresSearchProvider } from '@nest/providers';
import { SearchService } from '@nest/services';
import { CartService } from '@nest/services';
import { BlogService } from '@nest/services';
import { SupabaseCartProvider } from '@nest/providers';

// Helper to get all initialized services for Server Components
export async function getServices() {
  const supabase = await createClient();

  const productRepo = new SupabaseProductProvider(supabase);
  const categoryRepo = new SupabaseCategoryProvider(supabase);
  const brandRepo = new SupabaseBrandProvider(supabase);
  const searchRepo = new PostgresSearchProvider(supabase);
  const cartRepo = new SupabaseCartProvider(supabase);

  const productService = new ProductService(productRepo, categoryRepo, brandRepo);
  const searchService = new SearchService(searchRepo);
  const cartService = new CartService(cartRepo);
  const blogService = new BlogService(supabase);

  return {
    productService,
    searchService,
    cartService,
    blogService,
  };
}

// Cached lookup to prevent duplicate queries between generateMetadata and page components.
// (The category/brand/product wrappers that used to sit here were deleted
// under F-SF-03: the catalogue pages moved to the NestJS API in F-SF-02 and
// nothing called them any more. The blog wrapper stays — the blog is still
// Supabase-backed, and blog/[slug] calls it from both generateMetadata and
// the page.)
export const getCachedBlogPostBySlug = cache(async (slug: string) => {
  const { blogService } = await getServices();
  return blogService.getPostBySlug(slug);
});
