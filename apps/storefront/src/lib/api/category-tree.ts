import * as api from '@/lib/api/endpoints';
import { flattenCategoryTree } from '@/lib/api/view-model';
import type { Category } from '@nest/types';

/**
 * The category tree, or an empty list if the API cannot be reached.
 *
 * ## Why this one swallows its error when the pages do not
 *
 * Because of WHERE it is used. The navbar lives in the root layout, so an
 * unhandled rejection here does not fail a category menu — it fails every page
 * on the site, including `/shop`, checkout and the order pages, none of which
 * need a category tree to do their job. Trading a menu for the whole storefront
 * is the wrong trade at any level of API availability.
 *
 * The failure is not hidden: it is logged with its cause, and the header renders
 * WITHOUT the browse menu rather than rendering a menu that lies. A page's own
 * data still throws normally — `/categories` with no categories is a broken
 * page and should say so.
 *
 * ## Why the layout fetches it instead of the Navbar
 *
 * The layout also has to `readViewer()` before it can render, and the two
 * fetches are independent — awaiting them one after the other cost two
 * sequential API round-trips before first paint on every route. The layout
 * starts both with one `Promise.all` and hands the tree to the Navbar as a
 * prop. The tree is `revalidate: 300` on a public endpoint, so inside five
 * minutes the second render costs nothing either way; the parallel start is
 * what the first render (and the first render after expiry) saves.
 */
export async function categoryTree(): Promise<Category[]> {
  try {
    const response = await api.getCategoryTree();

    return flattenCategoryTree(response.data);
  } catch (error) {
    console.error(
      'Navbar: the category tree could not be loaded; rendering the header without it.',
      error,
    );

    return [];
  }
}
