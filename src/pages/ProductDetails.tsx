import { ArrowLeft, Heart, ShoppingBag, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorMessage, Loading } from '../components/Feedback';
import { getProductBySlug } from '../features/catalog/api';
import { useAuth } from '../features/auth/AuthProvider';
import { requireSupabase, supabaseConfigured } from '../lib/supabase';
import type { CatalogProduct } from '../components/ProductCard';

export function ProductDetails() {
  const { slug = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [product, setProduct] = useState<CatalogProduct | null>(null);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured) return;
    getProductBySlug(slug).then(setProduct)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load this product.'))
      .finally(() => setLoading(false));
  }, [slug]);

  async function addToCart() {
    if (!user) {
      navigate('/login', { state: { from: `/products/${slug}` } });
      return;
    }
    if (!product) return;
    setBusy(true);
    setMessage('');
    try {
      const { error: rpcError } = await requireSupabase().rpc('add_to_cart', { p_product_id: product.id, p_quantity: 1 });
      if (rpcError) throw rpcError;
      setMessage('Added to your cart.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to add this product to your cart.');
    } finally {
      setBusy(false);
    }
  }

  async function addToWishlist() {
    if (!user) {
      navigate('/login', { state: { from: `/products/${slug}` } });
      return;
    }
    if (!product) return;
    setBusy(true);
    setMessage('');
    try {
      const client = requireSupabase();
      const { data: wishlist, error: wishlistError } = await client.from('wishlists').upsert({ user_id: user.id }, { onConflict: 'user_id' }).select('id').single();
      if (wishlistError) throw wishlistError;
      const { error: itemError } = await client.from('wishlist_items').upsert({ wishlist_id: wishlist.id, product_id: product.id }, { onConflict: 'wishlist_id,product_id' });
      if (itemError) throw itemError;
      setMessage('Saved to your wishlist.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update your wishlist.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <section className="section-wrap"><Loading label="Loading product" /></section>;
  if (error && !product) return <section className="section-wrap"><ErrorMessage message={error} /></section>;
  if (!product) return <section className="section-wrap product-not-found"><h1>That product isn't here.</h1><Link className="button button-dark" to="/shop">Back to shop</Link></section>;

  return (
    <section className="section-wrap product-detail">
      <Link to="/shop" className="back-link"><ArrowLeft size={16} /> Back to shop</Link>
      <div className="product-detail-grid">
        <div className="detail-gallery">
          {product.images.length ? product.images.map((image) => <img src={image.image_path} alt={image.alt_text || product.name} key={image.id} />) : <div className="detail-placeholder">Z</div>}
        </div>
        <div className="detail-copy">
          <span className="eyebrow">{product.brand || 'ZENTRIX SELECT'} / PERFORMANCE</span>
          <h1>{product.name}</h1>
          {product.rating !== null && <span className="rating detail-rating"><Star size={15} fill="currentColor" />{product.rating.toFixed(1)} verified rating</span>}
          <strong className="detail-price">₹{Number(product.price).toLocaleString('en-IN')}</strong>
          <p className="detail-description">{product.description}</p>
          <div className="availability">{product.stock_quantity > 0 ? `${product.stock_quantity} in stock` : 'Currently out of stock'}</div>
          {message && <p className="success-message" role="status">{message}</p>}
          {error && <ErrorMessage message={error} />}
          <div className="detail-actions">
            <button className="button button-lime" onClick={addToCart} disabled={busy || product.stock_quantity < 1}>{busy ? 'Please wait…' : 'Add to bag'} <ShoppingBag size={17} /></button>
            <button className="button button-outline" onClick={addToWishlist} disabled={busy} aria-label="Add to wishlist"><Heart size={18} /></button>
          </div>
          <div className="product-promise"><span>01 / Performance selected</span><span>02 / Secure account checkout</span><span>03 / Payment integration coming later</span></div>
        </div>
      </div>
    </section>
  );
}
