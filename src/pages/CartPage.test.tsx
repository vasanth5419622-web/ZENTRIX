import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartPage } from './CustomerPages';

const cartMocks = vi.hoisted(() => ({
  cartRows: [] as { product_id: string; quantity: number }[],
  deleteCalled: vi.fn(),
  from: vi.fn(),
}));

type QueryResponse = { data: unknown; error: null };
type MockQuery = PromiseLike<QueryResponse> & {
  select: (...args: unknown[]) => MockQuery;
  order: (...args: unknown[]) => MockQuery;
  in: (...args: unknown[]) => MockQuery;
  eq: (...args: unknown[]) => MockQuery;
  delete: (...args: unknown[]) => MockQuery;
};

function makeQuery(data: unknown, onDelete?: () => void): MockQuery {
  let result: QueryResponse = { data, error: null };
  const query = {} as MockQuery;
  Object.assign(query, {
    select: () => query,
    order: () => query,
    in: () => query,
    eq: () => query,
    delete: () => {
      onDelete?.();
      result = { data: null, error: null };
      return query;
    },
    then<TResult1 = QueryResponse, TResult2 = never>(
      onfulfilled?: ((value: QueryResponse) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
    ) {
      return Promise.resolve(result).then(onfulfilled, onrejected);
    },
  });
  return query;
}

vi.mock('../lib/supabase', () => ({
  requireSupabase: () => ({ from: cartMocks.from }),
  supabaseConfigured: true,
  errorMessage: (_error: unknown, fallback: string) => fallback,
}));

describe('CartPage item removal confirmation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    cartMocks.cartRows = [{ product_id: 'product-1', quantity: 1 }];
    cartMocks.from.mockImplementation((table: string) => {
      if (table === 'cart_items') {
        return makeQuery([...cartMocks.cartRows], () => {
          cartMocks.deleteCalled();
          cartMocks.cartRows = [];
        });
      }
      if (table === 'products') {
        return makeQuery([{
          id: 'product-1',
          category_id: 'category-1',
          product_type_id: 'type-1',
          name: 'Mikasa Volleyball',
          slug: 'mikasa-volleyball',
          description: 'Volleyball for training and play.',
          brand: 'Mikasa',
          sku: 'ZTX-VB-BALL-001',
          price: 3893,
          stock_quantity: 100,
          is_active: true,
          is_featured: false,
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
        }]);
      }
      return makeQuery([]);
    });
  });

  it('keeps the item when removal is cancelled', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<MemoryRouter><CartPage /></MemoryRouter>);

    await user.click(await screen.findByRole('button', { name: 'Remove Mikasa Volleyball' }));

    expect(window.confirm).toHaveBeenCalledWith('Remove Mikasa Volleyball from your shopping bag?');
    expect(cartMocks.deleteCalled).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Remove Mikasa Volleyball' })).toBeInTheDocument();
  });

  it('removes the item when removal is confirmed', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<MemoryRouter><CartPage /></MemoryRouter>);

    await user.click(await screen.findByRole('button', { name: 'Remove Mikasa Volleyball' }));

    await waitFor(() => expect(cartMocks.deleteCalled).toHaveBeenCalledOnce());
    expect(await screen.findByText('Your bag is ready for action.')).toBeInTheDocument();
  });
});
