import { ArrowDown, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ProductCard, type CatalogProduct } from '../components/ProductCard';
import { EmptyState, ErrorMessage, Loading } from '../components/Feedback';
import { Reveal } from '../components/Reveal';
import { getCategories, getProducts } from '../features/catalog/api';
import { errorMessage, supabaseConfigured } from '../lib/supabase';
import type { Category } from '../types/database';

export function Home() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabaseConfigured) return;
    Promise.all([getCategories(), getProducts({ featured: true })])
      .then(([nextCategories, nextProducts]) => {
        setCategories(nextCategories);
        setProducts(nextProducts);
      })
      .catch((cause: unknown) => setError(errorMessage(cause, 'Unable to load the storefront.')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow eyebrow-light">THE NEXT PLAY STARTS HERE</span>
          <h1>GEAR UP.<br /><span>GO BEYOND.</span></h1>
          <p>Equipment for the ones who show up, put in the work, and raise the bar.</p>
          <Link className="button button-lime" to="/shop">Explore the collection <ArrowRight size={17} /></Link>
          <a className="hero-scroll" href="#sports"><ArrowDown size={16} /> SCROLL TO EXPLORE</a>
        </div>
        <div className="hero-mark" aria-hidden="true"><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><span>Z</span></div>
        <div className="hero-bottom"><span>01 / PERFORMANCE</span><span>FOOTBALL · CRICKET · VOLLEYBALL</span></div>
      </section>

      <section className="section-wrap category-section" id="sports">
        <div className="section-heading">
          <div><span className="eyebrow">FIND YOUR GAME</span><h2>Built for <em>every arena.</em></h2></div>
          <Link className="text-link" to="/shop">Shop all gear <ArrowRight size={16} /></Link>
        </div>
        {categories.length ? (
          <div className="category-grid">
            {categories.map((category, index) => (
              <Reveal key={category.id} delay={index * 70}>
                <Link to={`/${category.slug}`} className={`category-tile category-tone-${index % 3}`}>
                  {category.hero_image && <img src={category.hero_image} alt="" loading="lazy" />}
                  <span className="category-index">0{index + 1} / SPORT</span>
                  <h3>{category.name}</h3>
                  <span className="category-arrow"><ArrowRight size={18} /></span>
                  <p>{category.description}</p>
                </Link>
              </Reveal>
            ))}
          </div>
        ) : <EmptyState title="Your next game is waiting." body="Sports categories will appear after the Supabase database migrations are applied." />}
      </section>

      <section className="feature-band" id="story">
        <div><span className="eyebrow eyebrow-light">MADE FOR MOMENTUM</span><h2>Show up ready.<br /><em>Leave a mark.</em></h2></div>
        <p>Every session counts. Find the equipment that keeps up with your ambition—selected for performance, built for the long run.</p>
      </section>

      <section className="section-wrap featured-section">
        <div className="section-heading">
          <div><span className="eyebrow">THE SHORTLIST</span><h2>In the <em>spotlight.</em></h2></div>
          <Link className="text-link" to="/shop">View all products <ArrowRight size={16} /></Link>
        </div>
        {loading ? <Loading label="Loading featured gear" /> : error ? <ErrorMessage message={error} /> : products.length ? (
          <div className="product-grid">{products.slice(0, 4).map((product, index) => <Reveal key={product.id} delay={index * 60}><ProductCard product={product} /></Reveal>)}</div>
        ) : <EmptyState title="Curating the first collection." body="Featured products added in the admin dashboard will appear here. No sample prices or ratings are shown." />}
      </section>
    </>
  );
}
