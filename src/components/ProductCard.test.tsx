import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ProductCard, type CatalogProduct } from './ProductCard';

const product: CatalogProduct = {
  id: 'product-1',
  category_id: 'category-1',
  product_type_id: 'type-1',
  name: 'Match ball',
  slug: 'match-ball',
  description: 'Training and match play.',
  brand: 'ZENTRIX',
  sku: 'FB-001',
  price: 2499,
  stock_quantity: 4,
  is_active: true,
  is_featured: false,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  images: [],
  rating: null,
};

function renderCard(rating: number | null) {
  render(
    <MemoryRouter>
      <ProductCard product={{ ...product, rating }} />
    </MemoryRouter>,
  );
}

describe('ProductCard', () => {
  it('does not imply a rating when there are no approved reviews', () => {
    renderCard(null);
    expect(screen.getByRole('heading', { name: 'Match ball' })).toBeInTheDocument();
    expect(screen.queryByText('5.0')).not.toBeInTheDocument();
  });

  it('shows the aggregate rating provided by approved reviews', () => {
    renderCard(4.5);
    expect(screen.getByText('4.5')).toBeInTheDocument();
  });
});
