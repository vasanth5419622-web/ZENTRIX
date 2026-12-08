create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  hero_image text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_name_not_blank check (length(trim(name)) > 0),
  constraint categories_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

create table public.product_types (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  name text not null,
  slug text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_types_name_not_blank check (length(trim(name)) > 0),
  constraint product_types_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint product_types_category_slug_unique unique (category_id, slug),
  constraint product_types_id_category_unique unique (id, category_id)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  product_type_id uuid not null,
  name text not null,
  slug text not null unique,
  description text not null default '',
  brand text,
  sku text not null unique,
  price numeric(12, 2) not null check (price >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_active boolean not null default true,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_name_not_blank check (length(trim(name)) > 0),
  constraint products_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint products_type_category_fk foreign key (product_type_id, category_id)
    references public.product_types(id, category_id) on delete restrict
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  image_path text not null,
  alt_text text not null default '',
  display_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  constraint product_images_path_not_blank check (length(trim(image_path)) > 0),
  constraint product_images_local_path check (image_path ~ '^/images/[A-Za-z0-9._/-]+$' and image_path !~ '(^|/)\.\.(/|$)'),
  constraint product_images_order_nonnegative check (display_order >= 0)
);

create index products_category_active_idx on public.products(category_id, is_active, created_at desc);
create index products_type_active_idx on public.products(product_type_id, is_active);
create index products_featured_idx on public.products(is_featured, created_at desc) where is_active;
create index products_name_search_idx on public.products using gin (to_tsvector('simple', name || ' ' || coalesce(brand, '')));
create index products_name_trgm_idx on public.products using gin (name gin_trgm_ops);
create index product_types_category_idx on public.product_types(category_id, name);
create index product_images_product_order_idx on public.product_images(product_id, display_order);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.role is distinct from old.role
     and auth.role() is not null
     and coalesce(auth.role(), '') <> 'service_role'
     and not public.is_admin() then
    raise exception 'Only a trusted administrator may change account roles';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger categories_set_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
create trigger product_types_set_updated_at before update on public.product_types
  for each row execute function public.set_updated_at();
create trigger products_set_updated_at before update on public.products
  for each row execute function public.set_updated_at();

insert into public.categories (name, slug, description, display_order) values
  ('Football', 'football', 'Performance gear for every position and every pitch.', 1),
  ('Cricket', 'cricket', 'Equipment for the crease, the field, and every format.', 2),
  ('Volleyball', 'volleyball', 'Court-ready essentials for every rally.', 3)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  display_order = excluded.display_order;

grant usage on schema public to anon, authenticated;
grant select on public.categories, public.product_types, public.products, public.product_images to anon, authenticated;
grant insert, update, delete on public.categories, public.product_types, public.products, public.product_images to authenticated;
grant select on public.profiles to authenticated;
grant insert (id, full_name, phone) on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
