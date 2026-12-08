create or replace function public.add_to_cart(p_product_id uuid, p_quantity integer default 1)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_stock integer;
  v_current integer;
begin
  if v_user_id is null then
    raise exception 'Sign in to add items to your cart';
  end if;
  if p_quantity < 1 then
    raise exception 'Quantity must be at least one';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || p_product_id::text, 0));
  select stock_quantity into v_stock
  from public.products
  where id = p_product_id and is_active
    and exists (select 1 from public.categories c where c.id = category_id and c.is_active)
  for update;
  if not found then
    raise exception 'This product is unavailable';
  end if;

  select quantity into v_current
  from public.cart_items
  where user_id = v_user_id and product_id = p_product_id;
  if coalesce(v_current, 0) + p_quantity > v_stock then
    raise exception 'The requested quantity exceeds current stock';
  end if;

  insert into public.cart_items (user_id, product_id, quantity)
  values (v_user_id, p_product_id, p_quantity)
  on conflict (user_id, product_id)
  do update set quantity = public.cart_items.quantity + excluded.quantity;
end;
$$;

create or replace function public.place_order(p_address_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_address jsonb;
  v_order_id uuid := gen_random_uuid();
  v_order_number text := 'ZX-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  v_item record;
  v_subtotal numeric(12, 2) := 0;
  v_items_count integer := 0;
begin
  if v_user_id is null then
    raise exception 'Sign in before placing an order';
  end if;

  select jsonb_build_object(
    'recipient_name', recipient_name,
    'phone', phone,
    'address_line1', address_line1,
    'address_line2', address_line2,
    'city', city,
    'state', state,
    'postal_code', postal_code,
    'country', country
  ) into v_address
  from public.addresses
  where id = p_address_id and user_id = v_user_id;
  if v_address is null then
    raise exception 'Choose one of your saved shipping addresses';
  end if;

  for v_item in
    select ci.product_id, ci.quantity, p.name, p.sku, p.price, p.stock_quantity, p.is_active, c.is_active as category_active
    from public.cart_items ci
    join public.products p on p.id = ci.product_id
    join public.categories c on c.id = p.category_id
    where ci.user_id = v_user_id
    order by p.id
    for update of p
  loop
    if not v_item.is_active or not v_item.category_active or v_item.quantity > v_item.stock_quantity then
      raise exception 'One or more cart items are no longer available in the requested quantity';
    end if;
    v_subtotal := v_subtotal + (v_item.price * v_item.quantity);
    v_items_count := v_items_count + 1;
  end loop;

  if v_items_count = 0 then
    raise exception 'Your cart is empty';
  end if;

  insert into public.orders (
    id, user_id, order_number, status, payment_status,
    subtotal_amount, shipping_amount, total_amount, shipping_address
  ) values (
    v_order_id, v_user_id, v_order_number, 'pending', 'unpaid',
    v_subtotal, 0, v_subtotal, v_address
  );

  insert into public.order_items (order_id, product_id, product_name, sku, unit_price, quantity, line_total)
  select v_order_id, p.id, p.name, p.sku, p.price, ci.quantity, p.price * ci.quantity
  from public.cart_items ci
  join public.products p on p.id = ci.product_id
  where ci.user_id = v_user_id;

  delete from public.cart_items where user_id = v_user_id;
  return v_order_id;
end;
$$;

create or replace function public.submit_product_review(
  p_product_id uuid,
  p_order_id uuid,
  p_rating integer,
  p_title text default null,
  p_body text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_review_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to leave a review';
  end if;
  if p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between one and five';
  end if;
  if not exists (
    select 1
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    where o.id = p_order_id
      and o.user_id = auth.uid()
      and o.status = 'delivered'
      and oi.product_id = p_product_id
  ) then
    raise exception 'A delivered order containing this product is required to review it';
  end if;

  insert into public.product_reviews (product_id, user_id, order_id, rating, title, body)
  values (p_product_id, auth.uid(), p_order_id, p_rating, nullif(trim(p_title), ''), nullif(trim(p_body), ''))
  returning id into v_review_id;
  return v_review_id;
end;
$$;

create or replace function public.set_default_address(p_address_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to manage saved addresses';
  end if;
  if not exists (select 1 from public.addresses where id = p_address_id and user_id = auth.uid()) then
    raise exception 'Choose one of your saved addresses';
  end if;
  update public.addresses set is_default = false where user_id = auth.uid() and is_default;
  update public.addresses set is_default = true where id = p_address_id and user_id = auth.uid();
end;
$$;

revoke all on function public.add_to_cart(uuid, integer) from public;
revoke all on function public.place_order(uuid) from public;
revoke all on function public.submit_product_review(uuid, uuid, integer, text, text) from public;
revoke all on function public.set_default_address(uuid) from public;
grant execute on function public.add_to_cart(uuid, integer) to authenticated;
grant execute on function public.set_default_address(uuid) to authenticated;
grant execute on function public.place_order(uuid) to authenticated;
grant execute on function public.submit_product_review(uuid, uuid, integer, text, text) to authenticated;

grant select, insert, update, delete on public.addresses, public.cart_items, public.wishlists, public.wishlist_items to authenticated;

create or replace function public.validate_cart_item_stock()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_stock integer;
begin
  select stock_quantity into v_stock
  from public.products
  where id = new.product_id and is_active
    and exists (select 1 from public.categories c where c.id = category_id and c.is_active)
  for share;
  if not found then
    raise exception 'This product is no longer available';
  end if;
  if new.quantity > v_stock then
    raise exception 'Cart quantity exceeds current stock';
  end if;
  return new;
end;
$$;

create trigger cart_items_validate_stock
  before insert or update of product_id, quantity on public.cart_items
  for each row execute function public.validate_cart_item_stock();
