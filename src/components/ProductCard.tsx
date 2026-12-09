import { Heart, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Product, ProductImage } from '../types/database';

export type CatalogProduct = Product & { images: ProductImage[]; rating: number | null };

export function ProductCard({ product, onWishlist }: { product: CatalogProduct; onWishlist?: (productId: string) => void }) {
  const image = product.images[0];
  return (
    <article className="product-card">
      <Link to={`/products/${product.slug}`} className="product-image">
        {image
          ? <img src={image.image_path} alt={image.alt_text || product.name} loading="lazy" />
          : <div className="image-placeholder">Z</div>}
        {product.stock_quantity < 1 && <span className="stock-tag">OUT OF STOCK</span>}
      </Link>
      {onWishlist && <button className="icon-button wishlist-toggle" aria-label={`Add ${product.name} to wishlist`} onClick={() => onWishlist(product.id)}><Heart size={18} /></button>}
      <div className="product-info">
        <div className="product-title-line"><Link to={`/products/${product.slug}`}><h3>{product.name}</h3></Link></div>
        <div className="product-meta">
          <span>{product.brand || 'ZENTRIX SELECT'}</span>
          {product.rating !== null && <span className="rating"><Star size={13} fill="currentColor" />{product.rating.toFixed(1)}</span>}
        </div>
        <div className="product-price-tag"><span>PRICE</span><strong>₹{Number(product.price).toLocaleString('en-IN')}</strong></div>
      </div>
    </article>
  );
}
