import { Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { EmptyState, ErrorMessage, Loading } from '../components/Feedback';
import { ProductCard, type CatalogProduct } from '../components/ProductCard';
import { Reveal } from '../components/Reveal';
import { getCategories, getCategoryBySlug, getProductTypes, getProducts } from '../features/catalog/api';
import { errorMessage, supabaseConfigured } from '../lib/supabase';
import type { Category, ProductType } from '../types/database';

export function Catalog() {
  const { categorySlug } = useParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState<Category | null>(null);
  const [types, setTypes] = useState<ProductType[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [search, setSearch] = useState('');
  const [typeId, setTypeId] = useState('');
  const [sort, setSort] = useState('newest');
  const [availability, setAvailability] = useState('all');
  const [loading, setLoading] = useState(supabaseConfigured);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabaseConfigured) return;
    getCategories().then(setCategories).catch((cause: unknown) => setError(errorMessage(cause, 'Unable to load categories.')));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    if (!supabaseConfigured) {
      setLoading(false);
      return () => { active = false; };
    }

    const load = async () => {
      const selectedCategory = categorySlug ? await getCategoryBySlug(categorySlug) : null;
      if (categorySlug && !selectedCategory) {
        if (active) {
          setCategory(null);
          setProducts([]);
          setLoading(false);
        }
        return;
      }
      const nextTypes = selectedCategory ? await getProductTypes(selectedCategory.id) : [];
      const nextProducts = await getProducts({
        categoryId: selectedCategory?.id,
        productTypeId: typeId || undefined,
        search,
        sort,
        inStock: availability === 'in-stock',
      });
      if (!active) return;
      setCategory(selectedCategory);
      setTypes(nextTypes);
      setProducts(nextProducts);
    };

    const timer = window.setTimeout(() => {
      load().catch((cause: unknown) => {
        if (active) setError(errorMessage(cause, 'Unable to load products.'));
      }).finally(() => {
        if (active) setLoading(false);
      });
    }, search ? 180 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [categorySlug, search, typeId, sort, availability]);

  const title = category?.name ?? (categorySlug ? 'Category' : 'All equipment');
  return (
    <section className="catalog-page section-wrap">
      <div className="catalog-heading">
        <div><span className="eyebrow">{category ? 'PLAY YOUR SPORT' : 'THE ZENTRIX COLLECTION'}</span><h1>{title}<em>.</em></h1></div>
        <p>Find the gear that matches your game. Every product, considered.</p>
      </div>
      {categories.length > 0 && !categorySlug && <div className="category-chips">{categories.map((item) => <a href={`/${item.slug}`} key={item.id}>{item.name}</a>)}</div>}
      <div className="catalog-toolbar">
        <label className="search-field"><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search equipment" aria-label="Search products" /></label>
        <div className="catalog-filters">
          {types.length > 0 && <label className="select-field"><SlidersHorizontal size={16} /><select value={typeId} onChange={(event) => setTypeId(event.target.value)} aria-label="Filter by product type"><option value="">All types</option>{types.map((type) => <option value={type.id} key={type.id}>{type.name}</option>)}</select></label>}
          <label className="select-field"><select value={availability} onChange={(event) => setAvailability(event.target.value)} aria-label="Filter by availability"><option value="all">All availability</option><option value="in-stock">In stock</option></select></label>
          <label className="select-field"><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort products"><option value="newest">Latest</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name</option></select></label>
        </div>
      </div>
      {error ? <ErrorMessage message={error} /> : loading ? <Loading label="Finding your gear" /> : products.length ? (
        <div className="product-grid">{products.map((product, index) => <Reveal key={product.id} delay={(index % 4) * 60}><ProductCard product={product} /></Reveal>)}</div>
      ) : <EmptyState title="No gear found." body="Try another search or check back when the collection is updated." />}
    </section>
  );
}
