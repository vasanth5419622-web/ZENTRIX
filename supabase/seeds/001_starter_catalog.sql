-- Starter catalog based on the local image files.
-- Prices are estimates from comparable Indian retail listings, not verified exact models.
-- Confirm product authenticity, exact specifications, and actual inventory before accepting real orders.

begin;

insert into public.product_types (category_id, name, slug)
select c.id, t.name, t.slug
from (values
  ('football', 'Football', 'balls'),
  ('football', 'Football Apparel', 'apparel'),
  ('football', 'Football Boots', 'boots'),
  ('cricket', 'Cricket', 'balls'),
  ('cricket', 'Cricket Bats', 'bats'),
  ('cricket', 'Cricket Kits', 'kits'),
  ('volleyball', 'Volleyball', 'balls'),
  ('volleyball', 'Court Shoes', 'court-shoes')
) as t(category_slug, name, slug)
join public.categories c on c.slug = t.category_slug
on conflict (category_id, slug) do nothing;

with catalog (
  category_slug, type_slug, name, slug, description, brand, sku, price, image_path
) as (
  values
    ('football', 'balls', 'Adidas Football', 'adidas-football', 'Football for training and match play. Confirm the exact model and size before sale.', 'Adidas', 'ZTX-FB-BALL-001', 2499.00, '/images/football/football_adidas.png'),
    ('football', 'apparel', 'Argentina Home Football Kit', 'argentina-home-football-kit', 'Argentina-inspired shirt and shorts set. Confirm the edition, included items, and available sizes before sale.', 'Adidas', 'ZTX-FB-KIT-001', 8898.00, '/images/football/football_kit.png'),
    ('football', 'boots', 'Adidas Football Boots', 'adidas-football-boots', 'Football boots. Confirm the exact model, playing surface, and available sizes before sale.', 'Adidas', 'ZTX-FB-ADIDAS-BOOTS-001', 5999.00, '/images/football/football_shoes_adidas.png'),
    ('football', 'boots', 'Nike Football Boots', 'nike-football-boots', 'Football boots. Confirm the exact model, playing surface, and available sizes before sale.', 'Nike', 'ZTX-FB-NIKE-BOOTS-001', 8495.00, '/images/football/football_shoes_nike.png'),
    ('football', 'boots', 'Puma Football Boots', 'puma-football-boots', 'Football boots. Confirm the exact model, playing surface, and available sizes before sale.', 'Puma', 'ZTX-FB-PUMA-BOOTS-001', 4499.00, '/images/football/football_shoes_puma.png'),
    ('cricket', 'balls', 'MRF Leather Cricket Ball', 'mrf-leather-cricket-ball', 'Leather cricket ball. Confirm weight and exact model before sale.', 'MRF', 'ZTX-CK-BALL-001', 1030.00, '/images/cricket/cricket_ball.png'),
    ('cricket', 'bats', 'CEAT Cricket Bat', 'ceat-cricket-bat', 'Cricket bat. Confirm willow type, size, and exact model before sale.', 'CEAT', 'ZTX-CK-CEAT-BAT-001', 5900.00, '/images/cricket/cricket_bat_ceat.png'),
    ('cricket', 'bats', 'MRF Cricket Bat', 'mrf-cricket-bat', 'Cricket bat. Confirm willow type, size, and exact model before sale.', 'MRF', 'ZTX-CK-MRF-BAT-001', 7400.00, '/images/cricket/cricket_bat_mrf.png'),
    ('cricket', 'bats', 'SS Cricket Bat', 'ss-cricket-bat', 'Cricket bat. Confirm willow type, size, and exact model before sale.', 'SS', 'ZTX-CK-SS-BAT-001', 5600.00, '/images/cricket/cricket_bat_ss.png'),
    ('cricket', 'kits', 'SS Cricket Kit Pack', 'ss-cricket-kit-pack', 'Cricket equipment kit. Confirm the included items, sizes, and exact model before sale.', 'SS', 'ZTX-CK-KIT-001', 7179.00, '/images/cricket/cricket_kit_pack.png'),
    ('volleyball', 'balls', 'Mikasa Volleyball', 'mikasa-volleyball', 'Volleyball for training and play. Confirm the exact model and size before sale.', 'Mikasa', 'ZTX-VB-BALL-001', 3893.00, '/images/volleyball/volleyball_mikasa.png'),
    ('volleyball', 'court-shoes', 'ASICS Court Shoes', 'asics-volleyball-court-shoes', 'Indoor court shoes. Confirm the exact model and available sizes before sale.', 'ASICS', 'ZTX-VB-ASICS-SHOES-001', 7499.00, '/images/volleyball/volleyball_shoes.png')
)
insert into public.products (
  category_id, product_type_id, name, slug, description, brand, sku, price, stock_quantity, is_active
)
select
  c.id, t.id, catalog.name, catalog.slug, catalog.description, catalog.brand,
  catalog.sku, catalog.price, 100, true
from catalog
join public.categories c on c.slug = catalog.category_slug
join public.product_types t
  on t.category_id = c.id and t.slug = catalog.type_slug
on conflict do nothing;

with catalog (sku, name, image_path) as (
  values
    ('ZTX-FB-BALL-001', 'Adidas Football', '/images/football/football_adidas.png'),
    ('ZTX-FB-KIT-001', 'Argentina Home Football Kit', '/images/football/football_kit.png'),
    ('ZTX-FB-ADIDAS-BOOTS-001', 'Adidas Football Boots', '/images/football/football_shoes_adidas.png'),
    ('ZTX-FB-NIKE-BOOTS-001', 'Nike Football Boots', '/images/football/football_shoes_nike.png'),
    ('ZTX-FB-PUMA-BOOTS-001', 'Puma Football Boots', '/images/football/football_shoes_puma.png'),
    ('ZTX-CK-BALL-001', 'MRF Leather Cricket Ball', '/images/cricket/cricket_ball.png'),
    ('ZTX-CK-CEAT-BAT-001', 'CEAT Cricket Bat', '/images/cricket/cricket_bat_ceat.png'),
    ('ZTX-CK-MRF-BAT-001', 'MRF Cricket Bat', '/images/cricket/cricket_bat_mrf.png'),
    ('ZTX-CK-SS-BAT-001', 'SS Cricket Bat', '/images/cricket/cricket_bat_ss.png'),
    ('ZTX-CK-KIT-001', 'SS Cricket Kit Pack', '/images/cricket/cricket_kit_pack.png'),
    ('ZTX-VB-BALL-001', 'Mikasa Volleyball', '/images/volleyball/volleyball_mikasa.png'),
    ('ZTX-VB-ASICS-SHOES-001', 'ASICS Court Shoes', '/images/volleyball/volleyball_shoes.png')
)
insert into public.product_images (product_id, image_path, alt_text, display_order)
select p.id, catalog.image_path, catalog.name, 0
from catalog
join public.products p on p.sku = catalog.sku
where not exists (
  select 1
  from public.product_images existing
  where existing.product_id = p.id and existing.image_path = catalog.image_path
);

commit;
