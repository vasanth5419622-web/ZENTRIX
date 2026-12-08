import { requireSupabase } from '../../lib/supabase';
import type { Category, Product, ProductImage } from '../../types/database';
import type { CatalogProduct } from '../../components/ProductCard';

export async function getCategories() {
  const { data, error } = await requireSupabase().from('categories').select('*').eq('is_active', true).order('display_order');
  if (error) throw error;
  return data;
}

export async function getProductTypes(categoryId?: string) {
  let query = requireSupabase().from('product_types').select('*').order('name');
  if (categoryId) query = query.eq('category_id', categoryId);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

async function addProductDetails(products: Product[]): Promise<CatalogProduct[]> {
  if (!products.length) return [];
  const client = requireSupabase();
  const ids = products.map((product) => product.id);
  const [{ data: images, error: imageError }, { data: reviews, error: reviewError }] = await Promise.all([
    client.from('product_images').select('*').in('product_id', ids).order('display_order'),
    client.from('product_reviews').select('product_id, rating').in('product_id', ids).eq('is_approved', true),
  ]);
  if (imageError) throw imageError;
  if (reviewError) throw reviewError;

  return products.map((product) => {
    const productReviews = (reviews ?? []).filter((review) => review.product_id === product.id);
    const rating = productReviews.length
      ? productReviews.reduce((sum, review) => sum + review.rating, 0) / productReviews.length
      : null;
    return {
      ...product,
      images: ((images ?? []) as ProductImage[]).filter((image) => image.product_id === product.id),
      rating,
    };
  });
}

export async function getProducts(options: { categoryId?: string; search?: string; productTypeId?: string; sort?: string; featured?: boolean; inStock?: boolean } = {}) {
  let query = requireSupabase().from('products').select('*').eq('is_active', true);
  if (options.categoryId) query = query.eq('category_id', options.categoryId);
  if (options.productTypeId) query = query.eq('product_type_id', options.productTypeId);
  if (options.inStock) query = query.gt('stock_quantity', 0);
  if (options.search?.trim()) query = query.ilike('name', `%${options.search.trim().replace(/[%_]/g, '\\$&')}%`);
  if (options.featured) query = query.eq('is_featured', true);
  if (options.sort === 'price-low') query = query.order('price', { ascending: true });
  else if (options.sort === 'price-high') query = query.order('price', { ascending: false });
  else if (options.sort === 'name') query = query.order('name');
  else query = query.order('created_at', { ascending: false });
  const { data, error } = await query;
  if (error) throw error;
  return addProductDetails(data);
}

export async function getProductBySlug(slug: string): Promise<CatalogProduct | null> {
  const { data, error } = await requireSupabase().from('products').select('*').eq('slug', slug).eq('is_active', true).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return (await addProductDetails([data]))[0] ?? null;
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const { data, error } = await requireSupabase().from('categories').select('*').eq('slug', slug).eq('is_active', true).maybeSingle();
  if (error) throw error;
  return data;
}
