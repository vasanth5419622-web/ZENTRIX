import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Heart, MapPin, Minus, Plus, Trash2 } from 'lucide-react';
import { EmptyState, ErrorMessage, Loading } from '../components/Feedback';
import { ProductCard, type CatalogProduct } from '../components/ProductCard';
import { useAuth } from '../features/auth/AuthProvider';
import { requireSupabase, supabaseConfigured } from '../lib/supabase';
import type { Address, Order } from '../types/database';

type CartLine = { product: CatalogProduct; quantity: number };
type OrderLine = { id: string; order_id: string; product_id: string | null; product_name: string; sku: string; unit_price: number; quantity: number; line_total: number };

function PageHeading({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) {
  return <div className="page-heading"><span className="eyebrow">{eyebrow}</span><h1>{title}<em>.</em></h1><p>{copy}</p></div>;
}

function money(value: number) {
  return `₹${Number(value).toLocaleString('en-IN')}`;
}

async function loadCart(): Promise<CartLine[]> {
  const client = requireSupabase();
  const { data: rows, error } = await client.from('cart_items').select('product_id, quantity').order('created_at');
  if (error) throw error;
  if (!rows?.length) return [];
  const ids = rows.map((row) => row.product_id);
  const { data: products, error: productError } = await client.from('products').select('*').in('id', ids).eq('is_active', true);
  if (productError) throw productError;
  const productMap = new Map((products ?? []).map((product) => [product.id, product]));
  const [{ data: images, error: imageError }, { data: reviews, error: reviewError }] = await Promise.all([
    client.from('product_images').select('*').in('product_id', ids).order('display_order'),
    client.from('product_reviews').select('product_id, rating').in('product_id', ids).eq('is_approved', true),
  ]);
  if (imageError) throw imageError;
  if (reviewError) throw reviewError;
  return rows.flatMap((row) => {
    const product = productMap.get(row.product_id);
    if (!product) return [];
    const productReviews = (reviews ?? []).filter((review) => review.product_id === product.id);
    const rating = productReviews.length ? productReviews.reduce((sum, review) => sum + review.rating, 0) / productReviews.length : null;
    return [{
      quantity: row.quantity,
      product: {
        ...product,
        images: (images ?? []).filter((image) => image.product_id === product.id),
        rating,
      },
    }];
  });
}

export function CartPage() {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddressId] = useState('');
  const [loading, setLoading] = useState(supabaseConfigured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  async function refresh() {
    const client = requireSupabase();
    const [nextLines, addressResult] = await Promise.all([
      loadCart(),
      client.from('addresses').select('*').order('is_default', { ascending: false }).order('created_at'),
    ]);
    if (addressResult.error) throw addressResult.error;
    setLines(nextLines);
    setAddresses(addressResult.data ?? []);
    setAddressId((current) => current || addressResult.data?.[0]?.id || '');
  }

  useEffect(() => {
    if (!supabaseConfigured) return;
    refresh().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load your cart.'))
      .finally(() => setLoading(false));
  }, []);

  async function setQuantity(productId: string, quantity: number) {
    setError('');
    try {
      if (quantity < 1) {
        const { error: deleteError } = await requireSupabase().from('cart_items').delete().eq('product_id', productId);
        if (deleteError) throw deleteError;
      } else {
        const { error: updateError } = await requireSupabase().from('cart_items').update({ quantity }).eq('product_id', productId);
        if (updateError) throw updateError;
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update this cart item.');
    }
  }

  async function checkout() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { data, error: orderError } = await requireSupabase().rpc('place_order', { p_address_id: addressId });
      if (orderError) throw orderError;
      setMessage('Order submitted as unpaid. No payment was collected and stock was not reserved.');
      await refresh();
      navigate('/orders', { state: { createdOrderId: data } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to submit your order.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <section className="section-wrap"><Loading label="Loading your cart" /></section>;
  const subtotal = lines.reduce((sum, line) => sum + Number(line.product.price) * line.quantity, 0);

  return (
    <section className="section-wrap account-page">
      <PageHeading eyebrow="YOUR PICKS" title="Shopping bag" copy="Review your gear before placing an unpaid order." />
      {error && <ErrorMessage message={error} />}
      {message && <p className="success-message">{message}</p>}
      {!lines.length ? <EmptyState title="Your bag is ready for action." body="Products you add to your cart will show up here." /> : (
        <div className="cart-layout">
          <div className="cart-lines">
            {lines.map(({ product, quantity }) => (
              <article className="cart-line" key={product.id}>
                <Link to={`/products/${product.slug}`} className="cart-image">{product.images[0] ? <img src={product.images[0].image_path} alt={product.images[0].alt_text || product.name} /> : <span>Z</span>}</Link>
                <div className="cart-line-info"><Link to={`/products/${product.slug}`}><h2>{product.name}</h2></Link><span>{product.sku}</span><strong>{money(product.price)}</strong>
                  {quantity > product.stock_quantity && <span className="warning-text">Only {product.stock_quantity} currently available.</span>}
                  <div className="quantity-control"><button aria-label={`Decrease ${product.name} quantity`} onClick={() => setQuantity(product.id, quantity - 1)}><Minus size={14} /></button><span>{quantity}</span><button aria-label={`Increase ${product.name} quantity`} disabled={quantity >= product.stock_quantity} onClick={() => setQuantity(product.id, quantity + 1)}><Plus size={14} /></button></div>
                </div>
                <button className="icon-button remove-button" aria-label={`Remove ${product.name}`} onClick={() => setQuantity(product.id, 0)}><Trash2 size={17} /></button>
              </article>
            ))}
          </div>
          <aside className="order-summary">
            <span className="eyebrow">ORDER SUMMARY</span><div className="summary-row"><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
            <div className="summary-row"><span>Shipping</span><span>Not calculated</span></div>
            <div className="summary-row summary-total"><strong>Order total</strong><strong>{money(subtotal)}</strong></div>
            <label className="checkout-address"><span>Ship to</span>
              {addresses.length ? <select value={addressId} onChange={(event) => setAddressId(event.target.value)}>{addresses.map((address) => <option value={address.id} key={address.id}>{address.recipient_name} — {address.city}</option>)}</select>
                : <Link to="/profile">Add an address to continue <ArrowRight size={14} /></Link>}
            </label>
            <p className="checkout-note">This creates an unpaid order only. No payment is collected and stock is not reserved; availability may change before fulfillment.</p>
            <button className="button button-dark full-width" disabled={busy || !addresses.length} onClick={checkout}>{busy ? 'Submitting…' : 'Place unpaid order'} <ArrowRight size={17} /></button>
          </aside>
        </div>
      )}
    </section>
  );
}

export function WishlistPage() {
  const { user } = useAuth();
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [error, setError] = useState('');

  async function refresh() {
    if (!user) return;
    const client = requireSupabase();
    const { data: wishlist, error: wishlistError } = await client.from('wishlists').select('id').eq('user_id', user.id).maybeSingle();
    if (wishlistError) throw wishlistError;
    if (!wishlist) {
      setProducts([]);
      return;
    }
    const { data: items, error: itemError } = await client.from('wishlist_items').select('product_id').eq('wishlist_id', wishlist.id);
    if (itemError) throw itemError;
    if (!items?.length) {
      setProducts([]);
      return;
    }
    const ids = items.map((item) => item.product_id);
    const { data: rows, error: productError } = await client.from('products').select('*').in('id', ids).eq('is_active', true);
    if (productError) throw productError;
    const [{ data: images, error: imageError }, { data: reviews, error: reviewError }] = await Promise.all([
      client.from('product_images').select('*').in('product_id', ids).order('display_order'),
      client.from('product_reviews').select('product_id, rating').in('product_id', ids).eq('is_approved', true),
    ]);
    if (imageError) throw imageError;
    if (reviewError) throw reviewError;
    setProducts((rows ?? []).map((product) => {
      const matched = (reviews ?? []).filter((review) => review.product_id === product.id);
      return { ...product, images: (images ?? []).filter((image) => image.product_id === product.id), rating: matched.length ? matched.reduce((sum, review) => sum + review.rating, 0) / matched.length : null };
    }));
  }

  useEffect(() => {
    if (!supabaseConfigured) return;
    refresh().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load your wishlist.'))
      .finally(() => setLoading(false));
  }, [user]);

  async function remove(productId: string) {
    try {
      const { data: wishlist, error: wishlistError } = await requireSupabase().from('wishlists').select('id').eq('user_id', user?.id ?? '').single();
      if (wishlistError) throw wishlistError;
      const { error: deleteError } = await requireSupabase().from('wishlist_items').delete().eq('wishlist_id', wishlist.id).eq('product_id', productId);
      if (deleteError) throw deleteError;
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to remove the item.');
    }
  }

  if (loading) return <section className="section-wrap"><Loading label="Loading your wishlist" /></section>;
  return <section className="section-wrap account-page"><PageHeading eyebrow="SAVED FOR LATER" title="Wishlist" copy="Your shortlist, ready when you are." />
    {error && <ErrorMessage message={error} />}
    {!products.length ? <EmptyState title="Nothing saved yet." body="Tap the heart on a product to keep it close." /> : <div className="product-grid">{products.map((product) => <div className="wishlist-card" key={product.id}><ProductCard product={product} /><button className="text-button" onClick={() => remove(product.id)}><Trash2 size={14} /> Remove</button></div>)}</div>}
  </section>;
}

export function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [loading, setLoading] = useState(supabaseConfigured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function refreshAddresses() {
    const { data, error: addressError } = await requireSupabase().from('addresses').select('*').order('is_default', { ascending: false });
    if (addressError) throw addressError;
    setAddresses(data ?? []);
  }

  useEffect(() => {
    if (!supabaseConfigured) return;
    refreshAddresses().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load your profile.'))
      .finally(() => setLoading(false));
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { error: updateError } = await requireSupabase().from('profiles').update({ full_name: fullName.trim(), phone: phone.trim() || null }).eq('id', user.id);
      if (updateError) throw updateError;
      await refreshProfile();
      setMessage('Profile updated.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update your profile.');
    } finally {
      setBusy(false);
    }
  }

  async function addAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setError('');
    try {
      const { error: insertError } = await requireSupabase().from('addresses').insert({
        user_id: user.id,
        recipient_name: String(form.get('recipient_name')).trim(),
        phone: String(form.get('address_phone')).trim(),
        address_line1: String(form.get('address_line1')).trim(),
        address_line2: String(form.get('address_line2')).trim() || null,
        city: String(form.get('city')).trim(),
        state: String(form.get('state')).trim(),
        postal_code: String(form.get('postal_code')).trim(),
        country: String(form.get('country')).trim(),
        is_default: addresses.length === 0,
      });
      if (insertError) throw insertError;
      formElement.reset();
      await refreshAddresses();
      setMessage('Shipping address saved.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save this address.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteAddress(id: string) {
    setError('');
    try {
      const { error: deleteError } = await requireSupabase().from('addresses').delete().eq('id', id);
      if (deleteError) throw deleteError;
      await refreshAddresses();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to remove this address.');
    }
  }

  async function setDefaultAddress(id: string) {
    setError('');
    try {
      const { error: defaultError } = await requireSupabase().rpc('set_default_address', { p_address_id: id });
      if (defaultError) throw defaultError;
      await refreshAddresses();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to set the default address.');
    }
  }

  if (loading) return <section className="section-wrap"><Loading label="Loading your profile" /></section>;
  return (
    <section className="section-wrap account-page">
      <PageHeading eyebrow="YOUR ZENTRIX" title="Account profile" copy="Keep your details current and checkout ready." />
      {error && <ErrorMessage message={error} />}{message && <p className="success-message">{message}</p>}
      <div className="profile-grid">
        <form className="account-panel stacked-form" onSubmit={saveProfile}>
          <h2>Personal details</h2><label>Full name<input required minLength={2} value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
          <label>Email address<input disabled value={user?.email ?? ''} /></label><label>Phone<input value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
          <button className="button button-dark" disabled={busy}>Save profile</button>
        </form>
        <div className="account-panel">
          <div className="panel-heading"><h2>Shipping addresses</h2><MapPin size={19} /></div>
          {addresses.map((address) => <div className="address-card" key={address.id}><div><strong>{address.recipient_name}</strong>{address.is_default && <span className="default-tag">DEFAULT</span>}</div><p>{address.address_line1}{address.address_line2 ? `, ${address.address_line2}` : ''}<br />{address.city}, {address.state} {address.postal_code}<br />{address.country}</p><div className="address-actions">{!address.is_default && <button className="text-button" onClick={() => setDefaultAddress(address.id)}>Make default</button>}<button className="text-button" onClick={() => deleteAddress(address.id)}><Trash2 size={14} /> Remove</button></div></div>)}
          <form className="stacked-form address-form" onSubmit={addAddress}>
            <h3>Add an address</h3>
            <label>Recipient name<input name="recipient_name" required /></label><label>Phone<input name="address_phone" required /></label>
            <label>Address line 1<input name="address_line1" required /></label><label>Address line 2<input name="address_line2" /></label>
            <div className="form-row"><label>City<input name="city" required /></label><label>State<input name="state" required /></label></div>
            <div className="form-row"><label>Postal code<input name="postal_code" required /></label><label>Country<input name="country" defaultValue="India" required /></label></div>
            <button className="button button-outline" disabled={busy}>Save address</button>
          </form>
        </div>
      </div>
      <div className="account-shortcuts"><Link to="/orders">View my orders <ArrowRight size={15} /></Link><Link to="/wishlist">Open wishlist <Heart size={15} /></Link></div>
    </section>
  );
}

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [items, setItems] = useState<OrderLine[]>([]);
  const [reviewedItems, setReviewedItems] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(supabaseConfigured);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabaseConfigured) return;
    const client = requireSupabase();
    (async () => {
      const { data, error: orderError } = await client.from('orders').select('*').order('created_at', { ascending: false });
      if (orderError) throw orderError;
      const orderRows = data ?? [];
      setOrders(orderRows);
      if (!orderRows.length) return;
      const orderIds = orderRows.map((order) => order.id);
      const [{ data: itemRows, error: itemError }, { data: reviewRows, error: reviewError }] = await Promise.all([
        client.from('order_items').select('*').in('order_id', orderIds),
        client.from('product_reviews').select('product_id, order_id').in('order_id', orderIds),
      ]);
      if (itemError) throw itemError;
      if (reviewError) throw reviewError;
      setItems(itemRows ?? []);
      setReviewedItems(new Set((reviewRows ?? []).map((review) => `${review.order_id}:${review.product_id}`)));
    })()
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load your orders.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <section className="section-wrap"><Loading label="Loading your orders" /></section>;
  return <section className="section-wrap account-page"><PageHeading eyebrow="EVERY PLAY, TRACKED" title="My orders" copy="Check your order status and payment state." />
    {error && <ErrorMessage message={error} />}
    {!orders.length ? <EmptyState title="Your order history starts here." body="Orders you submit will be listed here. Initial orders remain unpaid; no payment is processed." /> : (
      <div className="orders-list">{orders.map((order) => (
        <article className="order-card" key={order.id}>
          <div className="order-card-header"><div><span className="eyebrow">{order.order_number}</span><p>{new Date(order.created_at).toLocaleDateString()}</p></div><div className="order-statuses"><span className={`status-pill status-${order.status}`}>{order.status}</span><span className="status-pill status-unpaid">{order.payment_status}</span></div></div>
          <div className="order-items">{items.filter((item) => item.order_id === order.id).map((item) => (
            <div className="order-item-wrap" key={item.id}>
              <div className="order-item"><span>{item.product_name} × {item.quantity}</span><span>{money(item.line_total)}</span></div>
              {order.status === 'delivered' && item.product_id && (
                reviewedItems.has(`${order.id}:${item.product_id}`)
                  ? <span className="review-submitted">Review submitted for moderation</span>
                  : <ReviewForm productId={item.product_id} orderId={order.id} onSubmitted={() => setReviewedItems((current) => new Set(current).add(`${order.id}:${item.product_id}`))} />
              )}
            </div>
          ))}</div>
          <div className="order-total"><span>Total</span><strong>{money(order.total_amount)}</strong></div>
          <p className="checkout-note">No payment was collected for this order.</p>
        </article>
      ))}</div>
    )}
  </section>;
}

function ReviewForm({ productId, orderId, onSubmitted }: { productId: string; orderId: string; onSubmitted: () => void }) {
  const [rating, setRating] = useState('5');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { error: reviewError } = await requireSupabase().rpc('submit_product_review', {
        p_product_id: productId,
        p_order_id: orderId,
        p_rating: Number(rating),
        p_title: title.trim() || null,
        p_body: body.trim() || null,
      });
      if (reviewError) throw reviewError;
      onSubmitted();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to submit your review.');
    } finally {
      setBusy(false);
    }
  }

  return <form className="review-form" onSubmit={submit}>
    <label>Rate this product<select value={rating} onChange={(event) => setRating(event.target.value)}>{[5, 4, 3, 2, 1].map((value) => <option value={value} key={value}>{value} / 5</option>)}</select></label>
    <input aria-label="Review title" placeholder="Review title (optional)" maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} />
    <textarea aria-label="Review details" placeholder="Share your experience (optional)" maxLength={1000} rows={2} value={body} onChange={(event) => setBody(event.target.value)} />
    {error && <span className="warning-text">{error}</span>}
    <button className="text-button" disabled={busy}>{busy ? 'Submitting…' : 'Submit review'}</button>
  </form>;
}
