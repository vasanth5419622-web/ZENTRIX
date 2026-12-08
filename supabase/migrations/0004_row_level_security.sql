alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.product_types enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.addresses enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlists enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.product_reviews enable row level security;

create policy "Profiles are visible to their owner and admins"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "Customers insert their own profile"
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and role = 'customer');
create policy "Customers update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));

create policy "Active categories are public"
  on public.categories for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "Admins manage categories"
  on public.categories for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Active category product types are public"
  on public.product_types for select to anon, authenticated
  using (
    (select public.is_admin()) or exists (
      select 1 from public.categories c where c.id = category_id and c.is_active
    )
  );
create policy "Admins manage product types"
  on public.product_types for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Active products are public"
  on public.products for select to anon, authenticated
  using (
    (select public.is_admin()) or (
      is_active and exists (
        select 1 from public.categories c where c.id = category_id and c.is_active
      )
    )
  );
create policy "Admins manage products"
  on public.products for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Active product images are public"
  on public.product_images for select to anon, authenticated
  using (
    (select public.is_admin()) or exists (
      select 1 from public.products p
      join public.categories c on c.id = p.category_id
      where p.id = product_id and p.is_active and c.is_active
    )
  );
create policy "Admins manage product images"
  on public.product_images for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Customers manage their addresses"
  on public.addresses for all to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()))
  with check (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "Customers manage their cart"
  on public.cart_items for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Customers manage their wishlist"
  on public.wishlists for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Customers manage their wishlist items"
  on public.wishlist_items for all to authenticated
  using (exists (
    select 1 from public.wishlists w where w.id = wishlist_id and w.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.wishlists w where w.id = wishlist_id and w.user_id = (select auth.uid())
  ));

create policy "Customers and admins view orders"
  on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "Admins update fulfillment status"
  on public.orders for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "Customers and admins view order items"
  on public.order_items for select to authenticated
  using (
    (select public.is_admin()) or exists (
      select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())
    )
  );

create policy "Approved reviews are public"
  on public.product_reviews for select to anon, authenticated
  using (is_approved or user_id = (select auth.uid()) or (select public.is_admin()));
create policy "Admins moderate reviews"
  on public.product_reviews for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

revoke update on public.profiles from authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
revoke insert, update, delete on public.orders from authenticated;
revoke insert, update, delete on public.order_items from authenticated;
revoke insert, update, delete on public.product_reviews from authenticated;
grant update (status) on public.orders to authenticated;
