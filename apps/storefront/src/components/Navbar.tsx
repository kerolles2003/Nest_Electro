import { TopBar } from "./layout/header/top-bar";
import { MainHeader } from "./layout/header/main-header";
import { CategoryNav } from "./layout/header/category-nav";
import type { Category } from "@nest/types";

/**
 * The site header, on the API.
 *
 * ## What changed, and what did not
 *
 * The data source. `TopBar`, `MainHeader` and `CategoryNav` are untouched, and
 * they still receive the same flat `Category[]` — `flattenCategoryTree` reshapes
 * the API's nested tree into it. That is the T1 rule: move the reads, leave the
 * design alone, so any visual difference has exactly one possible cause.
 *
 * ## This removes a Supabase query from EVERY page render
 *
 * The navbar lives in the root layout, so its `getServices()` call ran on every
 * request to every page — including `/shop`, which is otherwise entirely
 * API-backed. That one import is why the "no Supabase on the API-backed pages"
 * claim was not yet true anywhere.
 *
 * ## Why the tree is a prop, not fetched here
 *
 * The layout has to `readViewer()` before it can render, and the tree fetch
 * is independent of it — fetching it here, after the layout's await, cost two
 * sequential API round-trips before first paint on every route. The layout
 * starts both with one `Promise.all` (see `lib/api/category-tree.ts`) and
 * hands the tree down. The Navbar stays a pure function of its props.
 */
export function Navbar({ categories }: { categories: Category[] }) {
  return (
    <header className="flex flex-col w-full bg-background">
      <TopBar />
      <MainHeader categories={categories} />
      <CategoryNav categories={categories} />
    </header>
  );
}
