import { products } from './site.mjs';
import { services } from './catalog.mjs';
import { serviceSlug } from './customer-first.mjs';
const catalog = services.map(([id, title, summary]) => ({
  slug: serviceSlug(id),
  title,
  summary,
  description: title + '. ' + summary,
}));
export const solutions = [
  ...catalog,
  ...products.filter((p) => !catalog.some((item) => item.slug === p.slug)),
];
