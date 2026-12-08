import { useEffect, useState, type FormEvent } from 'react';
import { BarChart3, Check, Package, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { EmptyState, ErrorMessage, Loading } from '../components/Feedback';
import { requireSupabase, supabaseConfigured } from '../lib/supabase';
import type { Category, Json, Order, Product, ProductImage, ProductType } from '../types/database';

type Review = { id: string; product_id: string; rating: number; title: string | null; body: string | null; is_approved: boolean; created_at: string };
type AdminProfile = { id: string; full_name: string };
type OrderLine = { id: string; order_id: string; product_name: string; sku: string; quantity: number; unit_price: number; line_total: number };

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function requiredSlug(value: string) {
  const slug = slugify(value);
  if (!slug) throw new Error('Use at least one English letter or number in the name.');
  return slug;
}

function localImagePath(value: string) {
  const path = value.trim();
  if (path && (!path.startsWith('/images/') || path.includes('..') || /[?#\\]/.test(path))) {
    throw new Error('Use an image path inside public/images, such as /images/football/ball.png.');
  }
  return path;
}

function formatPrice(value: number) {
  return `₹${Number(value).toLocaleString('en-IN')}`;
}

function shippingAddressText(value: Json) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return 'Shipping address unavailable';
  const address = value as Record<string, Json | undefined>;
  const fields = ['recipient_name', 'phone', 'address_line1', 'address_line2', 'city', 'state', 'postal_code', 'country']
    .map((key) => address[key])
    .filter((field): field is string => typeof field === 'string' && field.length > 0);
  return fields.length ? fields.join(', ') : 'Shipping address unavailable';
}

export function AdminDashboard() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [types, setTypes] = useState<ProductType[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderItems, setOrderItems] = useState<OrderLine[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [imagePaths, setImagePaths] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(supabaseConfigured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [newCategory, setNewCategory] = useState({ name: '', description: '' });
  const [newType, setNewType] = useState({ name: '', category_id: '' });
  const [newProduct, setNewProduct] = useState({
    name: '', category_id: '', product_type_id: '', sku: '', price: '', stock_quantity: '0',
    brand: '', description: '', image_path: '',
  });

  async function refresh() {
    const client = requireSupabase();
    const [categoryResult, typeResult, productResult, orderResult, reviewResult, profileResult] = await Promise.all([
      client.from('categories').select('*').order('display_order'),
      client.from('product_types').select('*').order('name'),
      client.from('products').select('*').order('created_at', { ascending: false }),
      client.from('orders').select('*').order('created_at', { ascending: false }),
      client.from('product_reviews').select('*').order('created_at', { ascending: false }),
      client.from('profiles').select('id, full_name'),
    ]);
    const results = [categoryResult, typeResult, productResult, orderResult, reviewResult, profileResult];
    const failed = results.find((result) => result.error);
    if (failed?.error) throw failed.error;
    const orderIds = (orderResult.data ?? []).map((order) => order.id);
    const { data: itemRows, error: itemError } = orderIds.length
      ? await client.from('order_items').select('*').in('order_id', orderIds)
      : { data: [], error: null };
    if (itemError) throw itemError;
    const { data: imageRows, error: imageError } = await client.from('product_images').select('*').order('display_order');
    if (imageError) throw imageError;
    const nextImagePaths: Record<string, string> = {};
    for (const image of (imageRows ?? []) as ProductImage[]) {
      if (!nextImagePaths[image.product_id]) nextImagePaths[image.product_id] = image.image_path;
    }
    setCategories(categoryResult.data ?? []);
    setTypes(typeResult.data ?? []);
    setProducts(productResult.data ?? []);
    setOrders(orderResult.data ?? []);
    setOrderItems(itemRows ?? []);
    setReviews(reviewResult.data ?? []);
    setProfiles(profileResult.data ?? []);
    setImagePaths(nextImagePaths);
    setNewProduct((current) => ({
      ...current,
      category_id: current.category_id || categoryResult.data?.[0]?.id || '',
      product_type_id: current.product_type_id || typeResult.data?.[0]?.id || '',
    }));
    setNewType((current) => ({ ...current, category_id: current.category_id || categoryResult.data?.[0]?.id || '' }));
  }

  useEffect(() => {
    if (!supabaseConfigured) return;
    refresh().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load admin data.'))
      .finally(() => setLoading(false));
  }, []);

  async function runAction(action: () => Promise<void>, success: string) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      await refresh();
      setMessage(success);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The requested change could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  async function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction(async () => {
      const { error: insertError } = await requireSupabase().from('categories').insert({
        name: newCategory.name.trim(),
        slug: requiredSlug(newCategory.name),
        description: newCategory.description.trim(),
        display_order: categories.length + 1,
        is_active: true,
        hero_image: null,
      });
      if (insertError) throw insertError;
      setNewCategory({ name: '', description: '' });
    }, 'Category created.');
  }

  async function saveCategory(category: Category, name: string, description: string) {
    await runAction(async () => {
      const { error: updateError } = await requireSupabase().from('categories').update({
        name: name.trim(), slug: requiredSlug(name), description: description.trim(),
      }).eq('id', category.id);
      if (updateError) throw updateError;
    }, 'Category updated.');
  }

  async function deleteCategory(id: string) {
    await runAction(async () => {
      const { error: deleteError } = await requireSupabase().from('categories').delete().eq('id', id);
      if (deleteError) throw deleteError;
    }, 'Category deleted.');
  }

  async function createType(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction(async () => {
      const { error: insertError } = await requireSupabase().from('product_types').insert({
        category_id: newType.category_id,
        name: newType.name.trim(),
        slug: requiredSlug(newType.name),
      });
      if (insertError) throw insertError;
      setNewType((current) => ({ ...current, name: '' }));
    }, 'Product type created.');
  }

  async function deleteType(id: string) {
    await runAction(async () => {
      const { error: deleteError } = await requireSupabase().from('product_types').delete().eq('id', id);
      if (deleteError) throw deleteError;
    }, 'Product type deleted.');
  }

  async function createProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction(async () => {
      const client = requireSupabase();
      const imagePath = localImagePath(newProduct.image_path);
      const productPayload = {
        category_id: newProduct.category_id,
        product_type_id: newProduct.product_type_id,
        name: newProduct.name.trim(),
        slug: requiredSlug(newProduct.name),
        description: newProduct.description.trim(),
        brand: newProduct.brand.trim() || null,
        sku: newProduct.sku.trim(),
        price: Number(newProduct.price),
        stock_quantity: Number(newProduct.stock_quantity),
        is_active: true,
        is_featured: false,
      };
      const { data: product, error: insertError } = await client.from('products').insert(productPayload).select('id').single();
      if (insertError) throw insertError;
      if (imagePath) {
        const { error: imageError } = await client.from('product_images').insert({
          product_id: product.id,
          image_path: imagePath,
          alt_text: newProduct.name.trim(),
          display_order: 0,
        });
        if (imageError) {
          await refresh();
          throw new Error(`Product was created, but its image could not be saved: ${imageError.message}`);
        }
      }
      setNewProduct((current) => ({
        ...current,
        name: '', sku: '', price: '', stock_quantity: '0', brand: '', description: '', image_path: '',
      }));
    }, 'Product created.');
  }

  async function updateProduct(product: Product, changes: Partial<Pick<Product, 'price' | 'stock_quantity' | 'is_active' | 'is_featured'>>) {
    await runAction(async () => {
      const { error: updateError } = await requireSupabase().from('products').update(changes).eq('id', product.id);
      if (updateError) throw updateError;
    }, 'Product updated.');
  }

  async function updateProductDetails(product: Product, details: {
    name: string;
    category_id: string;
    product_type_id: string;
    brand: string;
    description: string;
    image_path: string;
  }) {
    await runAction(async () => {
      const client = requireSupabase();
      const imagePath = localImagePath(details.image_path);
      const { error: updateError } = await client.from('products').update({
        name: details.name.trim(),
        slug: requiredSlug(details.name),
        category_id: details.category_id,
        product_type_id: details.product_type_id,
        brand: details.brand.trim() || null,
        description: details.description.trim(),
      }).eq('id', product.id);
      if (updateError) throw updateError;

      try {
        if (imagePath) {
          const { data: existingImage, error: lookupError } = await client.from('product_images').select('id').eq('product_id', product.id).order('display_order').limit(1).maybeSingle();
          if (lookupError) throw lookupError;
          const imageResult = existingImage
            ? await client.from('product_images').update({ image_path: imagePath, alt_text: details.name.trim() }).eq('id', existingImage.id)
            : await client.from('product_images').insert({ product_id: product.id, image_path: imagePath, alt_text: details.name.trim(), display_order: 0 });
          if (imageResult.error) throw imageResult.error;
        }
      } catch (cause) {
        await refresh();
        throw cause;
      }
    }, 'Product details updated.');
  }

  async function deleteProduct(id: string) {
    await runAction(async () => {
      const { error: deleteError } = await requireSupabase().from('products').delete().eq('id', id);
      if (deleteError) throw deleteError;
    }, 'Product deleted.');
  }

  async function updateOrder(order: Order, status: Order['status']) {
    await runAction(async () => {
      const { error: updateError } = await requireSupabase().from('orders').update({ status }).eq('id', order.id);
      if (updateError) throw updateError;
    }, 'Order status updated. Payment state was not changed.');
  }

  async function moderateReview(review: Review, approved: boolean) {
    await runAction(async () => {
      const { error: updateError } = await requireSupabase().from('product_reviews').update({ is_approved: approved }).eq('id', review.id);
      if (updateError) throw updateError;
    }, approved ? 'Review published.' : 'Review hidden.');
  }

  if (loading) return <section className="section-wrap"><Loading label="Loading admin dashboard" /></section>;
  const paidSales = orders.filter((order) => order.payment_status === 'paid').reduce((total, order) => total + Number(order.total_amount), 0);

  return (
    <section className="section-wrap admin-page">
      <div className="admin-heading"><div><span className="eyebrow">ZENTRIX CONTROL ROOM</span><h1>Admin <em>dashboard.</em></h1><p>Manage the live catalog and fulfillment. Payment status is intentionally read-only here.</p></div><span className="admin-badge">ADMIN ACCESS</span></div>
      {error && <ErrorMessage message={error} />}{message && <p className="success-message">{message}</p>}

      <div className="stat-grid">
        <div className="stat-card"><Package /><span>Catalog products</span><strong>{products.length}</strong></div>
        <div className="stat-card"><ShoppingCart /><span>Total orders</span><strong>{orders.length}</strong></div>
        <div className="stat-card"><BarChart3 /><span>Verified paid sales</span><strong>{formatPrice(paidSales)}</strong></div>
        <div className="stat-card"><span>Categories</span><strong>{categories.length}</strong></div>
      </div>

      <section className="admin-section">
        <div className="admin-section-heading"><div><span className="eyebrow">CATALOG</span><h2>Products</h2></div></div>
        <form className="admin-product-form" onSubmit={createProduct}>
          <h3><Plus size={17} /> Add a product</h3>
          <div className="admin-form-grid">
            <label>Product name<input required value={newProduct.name} onChange={(event) => setNewProduct({ ...newProduct, name: event.target.value })} /></label>
            <label>SKU<input required value={newProduct.sku} onChange={(event) => setNewProduct({ ...newProduct, sku: event.target.value })} /></label>
            <label>Price (INR)<input required type="number" min="0" step="0.01" value={newProduct.price} onChange={(event) => setNewProduct({ ...newProduct, price: event.target.value })} /></label>
            <label>Stock<input required type="number" min="0" step="1" value={newProduct.stock_quantity} onChange={(event) => setNewProduct({ ...newProduct, stock_quantity: event.target.value })} /></label>
            <label>Category<select required value={newProduct.category_id} onChange={(event) => {
              const nextCategory = event.target.value;
              setNewProduct({ ...newProduct, category_id: nextCategory, product_type_id: types.find((type) => type.category_id === nextCategory)?.id ?? '' });
            }}><option value="">Choose category</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select></label>
            <label>Product type<select required value={newProduct.product_type_id} onChange={(event) => setNewProduct({ ...newProduct, product_type_id: event.target.value })}><option value="">Choose type</option>{types.filter((type) => type.category_id === newProduct.category_id).map((type) => <option value={type.id} key={type.id}>{type.name}</option>)}</select></label>
            <label>Brand<input value={newProduct.brand} onChange={(event) => setNewProduct({ ...newProduct, brand: event.target.value })} /></label>
            <label>Image path<input placeholder="/images/football/example.png" value={newProduct.image_path} onChange={(event) => setNewProduct({ ...newProduct, image_path: event.target.value })} /></label>
            <label className="admin-wide">Description<textarea rows={3} value={newProduct.description} onChange={(event) => setNewProduct({ ...newProduct, description: event.target.value })} /></label>
          </div>
          <button className="button button-dark" disabled={busy || !categories.length || !types.some((type) => type.category_id === newProduct.category_id)}>Create product <Plus size={16} /></button>
        </form>

        {!products.length ? <EmptyState title="No products yet." body="Add the first product above using a real price, stock count, and image path." /> : (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Product</th><th>SKU</th><th>Price</th><th>Stock</th><th>Visibility</th><th>Actions</th></tr></thead><tbody>
            {products.map((product) => <ProductAdminRow key={product.id} product={product} imagePath={imagePaths[product.id] ?? ''} categories={categories} types={types} busy={busy} onSave={updateProduct} onSaveDetails={updateProductDetails} onDelete={deleteProduct} />)}
          </tbody></table></div>
        )}
      </section>

      <section className="admin-section admin-two-col">
        <div>
          <div className="admin-section-heading"><div><span className="eyebrow">SPORTS</span><h2>Categories</h2></div></div>
          <form className="inline-admin-form" onSubmit={createCategory}>
            <label>New category<input required value={newCategory.name} onChange={(event) => setNewCategory({ ...newCategory, name: event.target.value })} /></label>
            <label>Description<input value={newCategory.description} onChange={(event) => setNewCategory({ ...newCategory, description: event.target.value })} /></label>
            <button className="button button-dark" disabled={busy}><Plus size={15} /> Add</button>
          </form>
          <div className="admin-list">{categories.map((category) => <CategoryAdminRow key={category.id} category={category} busy={busy} onSave={saveCategory} onDelete={deleteCategory} />)}</div>
        </div>
        <div>
          <div className="admin-section-heading"><div><span className="eyebrow">PRODUCT GROUPS</span><h2>Product types</h2></div></div>
          <form className="inline-admin-form" onSubmit={createType}>
            <label>Type name<input required value={newType.name} onChange={(event) => setNewType({ ...newType, name: event.target.value })} /></label>
            <label>For category<select required value={newType.category_id} onChange={(event) => setNewType({ ...newType, category_id: event.target.value })}><option value="">Choose</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select></label>
            <button className="button button-dark" disabled={busy || !categories.length}><Plus size={15} /> Add</button>
          </form>
          <div className="admin-list">{types.map((type) => <ProductTypeAdminRow key={type.id} type={type} categoryName={categories.find((category) => category.id === type.category_id)?.name ?? ''} busy={busy} onSave={async (name) => {
            await runAction(async () => {
              const { error: updateError } = await requireSupabase().from('product_types').update({ name: name.trim(), slug: requiredSlug(name) }).eq('id', type.id);
              if (updateError) throw updateError;
            }, 'Product type updated.');
          }} onDelete={deleteType} />)}</div>
        </div>
      </section>

      <section className="admin-section">
        <div className="admin-section-heading"><div><span className="eyebrow">FULFILLMENT</span><h2>Orders</h2></div></div>
        {!orders.length ? <EmptyState title="No orders yet." body="Customer orders will appear here with payment status shown separately." /> : (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Fulfillment</th></tr></thead><tbody>
            {orders.map((order) => <tr key={order.id}>
              <td><strong>{order.order_number}</strong><small>{new Date(order.created_at).toLocaleDateString()}</small>
                <details className="order-detail-disclosure"><summary>Items & shipping</summary><div>
                  {orderItems.filter((item) => item.order_id === order.id).map((item) => <p key={item.id}>{item.product_name} × {item.quantity} <span>{formatPrice(item.line_total)}</span></p>)}
                  <p className="admin-shipping-address">{shippingAddressText(order.shipping_address)}</p>
                </div></details>
              </td>
              <td>{profiles.find((profile) => profile.id === order.user_id)?.full_name || order.user_id.slice(0, 8)}</td>
              <td>{formatPrice(order.total_amount)}</td>
              <td><span className="status-pill status-unpaid">{order.payment_status}</span></td>
              <td><select aria-label={`Update status for ${order.order_number}`} value={order.status} disabled={busy} onChange={(event) => updateOrder(order, event.target.value as Order['status'])}>{['pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((status) => <option key={status} value={status}>{status}</option>)}</select></td>
            </tr>)}
          </tbody></table></div>
        )}
      </section>

      <section className="admin-section">
        <div className="admin-section-heading"><div><span className="eyebrow">COMMUNITY</span><h2>Product reviews</h2></div></div>
        {!reviews.length ? <EmptyState title="No customer reviews yet." body="Verified buyers can review items after their order is marked delivered." /> : <div className="admin-list">{reviews.map((review) => <div className="review-admin-row" key={review.id}><div><strong>{review.rating}/5 · {products.find((product) => product.id === review.product_id)?.name ?? 'Removed product'}</strong><p>{review.title || ''} {review.body || ''}</p><small>{review.is_approved ? 'Published' : 'Awaiting moderation'}</small></div><button className="button button-outline" disabled={busy} onClick={() => moderateReview(review, !review.is_approved)}>{review.is_approved ? 'Hide' : <><Check size={15} /> Approve</>}</button></div>)}</div>}
      </section>
    </section>
  );
}

function CategoryAdminRow({ category, busy, onSave, onDelete }: {
  category: Category;
  busy: boolean;
  onSave: (category: Category, name: string, description: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [name, setName] = useState(category.name);
  const [description, setDescription] = useState(category.description);
  return <form className="category-admin-row" onSubmit={(event) => { event.preventDefault(); void onSave(category, name, description); }}>
    <label>Name<input required value={name} onChange={(event) => setName(event.target.value)} /></label>
    <label>Description<input value={description} onChange={(event) => setDescription(event.target.value)} /></label>
    <div><button className="text-button" type="submit" disabled={busy}>Save</button><button className="icon-button" type="button" aria-label={`Delete ${category.name}`} disabled={busy} onClick={() => onDelete(category.id)}><Trash2 size={15} /></button></div>
  </form>;
}

function ProductAdminRow({ product, imagePath, categories, types, busy, onSave, onSaveDetails, onDelete }: {
  product: Product;
  imagePath: string;
  categories: Category[];
  types: ProductType[];
  busy: boolean;
  onSave: (product: Product, changes: Partial<Pick<Product, 'price' | 'stock_quantity' | 'is_active' | 'is_featured'>>) => Promise<void>;
  onSaveDetails: (product: Product, details: { name: string; category_id: string; product_type_id: string; brand: string; description: string; image_path: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [price, setPrice] = useState(String(product.price));
  const [stock, setStock] = useState(String(product.stock_quantity));
  const [name, setName] = useState(product.name);
  const [brand, setBrand] = useState(product.brand ?? '');
  const [description, setDescription] = useState(product.description);
  const [categoryId, setCategoryId] = useState(product.category_id);
  const [typeId, setTypeId] = useState(product.product_type_id);
  const [image, setImage] = useState(imagePath);

  useEffect(() => {
    setPrice(String(product.price));
    setStock(String(product.stock_quantity));
    setName(product.name);
    setBrand(product.brand ?? '');
    setDescription(product.description);
    setCategoryId(product.category_id);
    setTypeId(product.product_type_id);
    setImage(imagePath);
  }, [product, imagePath]);

  return <>
    <tr>
      <td><strong>{product.name}</strong><small>{product.brand || 'Unbranded'}{product.is_featured ? ' · Featured' : ''}</small></td>
      <td>{product.sku}</td>
      <td><input aria-label={`Price for ${product.name}`} type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} /></td>
      <td><input aria-label={`Stock for ${product.name}`} type="number" min="0" step="1" value={stock} onChange={(event) => setStock(event.target.value)} /></td>
      <td><select aria-label={`Visibility for ${product.name}`} value={product.is_active ? 'active' : 'hidden'} disabled={busy} onChange={(event) => { void onSave(product, { is_active: event.target.value === 'active' }); }}><option value="active">Active</option><option value="hidden">Hidden</option></select></td>
      <td className="table-actions"><button className="text-button" disabled={busy} onClick={() => { void onSave(product, { price: Number(price), stock_quantity: Number(stock) }); }}>Save</button><button className="text-button" disabled={busy} onClick={() => { void onSave(product, { is_featured: !product.is_featured }); }}>{product.is_featured ? 'Unfeature' : 'Feature'}</button><button className="icon-button" aria-label={`Delete ${product.name}`} disabled={busy} onClick={() => { void onDelete(product.id); }}><Trash2 size={15} /></button></td>
    </tr>
    <tr className="product-edit-row"><td colSpan={6}>
      <details>
        <summary>Edit name, category, description & image</summary>
        <form className="admin-form-grid product-edit-form" onSubmit={(event) => {
          event.preventDefault();
          void onSaveDetails(product, { name, brand, description, category_id: categoryId, product_type_id: typeId, image_path: image });
        }}>
          <label>Name<input required value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label>Brand<input value={brand} onChange={(event) => setBrand(event.target.value)} /></label>
          <label>Category<select required value={categoryId} onChange={(event) => {
            const nextId = event.target.value;
            setCategoryId(nextId);
            setTypeId(types.find((type) => type.category_id === nextId)?.id ?? '');
          }}>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select></label>
          <label>Product type<select required value={typeId} onChange={(event) => setTypeId(event.target.value)}>{types.filter((type) => type.category_id === categoryId).map((type) => <option value={type.id} key={type.id}>{type.name}</option>)}</select></label>
          <label className="admin-wide">Description<textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
          <label className="admin-wide">Image path<input placeholder="/images/football/example.png" value={image} onChange={(event) => setImage(event.target.value)} /></label>
          <div className="admin-wide"><button className="button button-outline" disabled={busy || !types.some((type) => type.id === typeId)}>Save details</button></div>
        </form>
      </details>
    </td></tr>
  </>;
}

function ProductTypeAdminRow({ type, categoryName, busy, onSave, onDelete }: {
  type: ProductType;
  categoryName: string;
  busy: boolean;
  onSave: (name: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [name, setName] = useState(type.name);
  useEffect(() => setName(type.name), [type.name]);
  return <form className="admin-list-row type-admin-row" onSubmit={(event) => { event.preventDefault(); void onSave(name); }}>
    <label className="type-name-edit"><span>{categoryName}</span><input aria-label={`Product type name for ${type.name}`} required value={name} onChange={(event) => setName(event.target.value)} /></label>
    <div><button className="text-button" type="submit" disabled={busy}>Save</button><button className="icon-button" type="button" aria-label={`Delete ${type.name}`} disabled={busy} onClick={() => { void onDelete(type.id); }}><Trash2 size={16} /></button></div>
  </form>;
}
