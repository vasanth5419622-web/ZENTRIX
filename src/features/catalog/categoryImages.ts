import type { Category } from '../../types/database';

const categoryImageFallbacks: Record<string, string> = {
  football: '/images/football/football_adidas.png',
  cricket: '/images/cricket/cricket_ball.png',
  volleyball: '/images/volleyball/volleyball_mikasa.png',
};

export function categoryImageFor(category: Pick<Category, 'hero_image' | 'slug'> | null | undefined) {
  if (!category) return null;
  return category.hero_image || categoryImageFallbacks[category.slug] || null;
}
