'use client';

import React, { useState, useRef, useCallback } from 'react';
import { Search, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Category } from '@nest/types';

interface SearchBarProps {
  initialQuery?: string;
  /**
   * When given, a category select is rendered and the query is scoped to
   * it; without it the bar shows the static "All categories" label. The
   * header and hero always pass categories; the search page does not.
   */
  categories?: Category[];
  /**
   * `'header'` is the header/hero design (tall bar, category select);
   * `'page'` is the search-page design (rounded, shadowed, static label).
   * The two placements look different, so the variant keeps each one's
   * exact classes — the behaviour (state, submit, clear) is the shared
   * part. Defaults to `'header'`.
   */
  variant?: 'header' | 'page';
}

export function SearchBar({ initialQuery = '', categories, variant = 'header' }: SearchBarProps) {
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = value.trim();
      if (trimmed) {
        let url = `/search?q=${encodeURIComponent(trimmed)}`;
        if (selectedCategory) {
          url += `&category=${selectedCategory}`;
        }
        router.push(url);
      }
    },
    [value, selectedCategory, router],
  );

  const handleClear = useCallback(() => {
    setValue('');
    inputRef.current?.focus();
  }, []);

  // Flatten categories for select dropdown
  const flatCategories = (categories ?? []).filter((c) => !c.parent_id);

  const containerClass =
    variant === 'header'
      ? 'relative flex items-center bg-card border border-primary rounded-sm overflow-hidden h-[42px] transition-colors focus-within:border-primary-hover'
      : 'relative flex items-center rounded-md border border-[var(--color-border)] bg-card p-1 shadow-sm transition-all focus-within:border-primary/50 focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-primary)_8%,transparent)]';

  const inputClass =
    variant === 'header'
      ? 'flex-1 bg-transparent px-4 h-full text-[14px] text-foreground placeholder:text-foreground-subtle focus:outline-none'
      : 'w-full bg-transparent px-4 py-2.5 text-sm text-foreground placeholder:text-foreground-subtle focus:outline-none';

  const clearClass =
    variant === 'header'
      ? 'px-2 transition-colors hover:text-foreground'
      : 'mr-1 rounded-md p-2 transition-colors hover:bg-accent';

  const submitClass =
    variant === 'header'
      ? 'h-full px-5 bg-primary text-primary-foreground font-semibold text-[14px] transition-colors hover:bg-primary-hover flex items-center justify-center'
      : 'rounded-md bg-primary p-2.5 text-primary-foreground shadow-md transition-all hover:bg-primary-hover active:scale-95';

  return (
    <form onSubmit={handleSubmit} className="relative w-full">
      <div className={containerClass}>
        {categories !== undefined ? (
          <select
            className="h-full bg-surface px-3 border-r border-[var(--color-border)] text-[13px] text-foreground font-medium outline-none cursor-pointer hidden md:block max-w-[170px] hover:bg-card transition-colors"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Search category"
          >
            <option value="">Select Category</option>
            {flatCategories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name_en}</option>
            ))}
          </select>
        ) : (
          <div className="hidden h-10 items-center border-r border-[var(--color-border)] px-4 text-[12px] font-black uppercase text-foreground-muted md:flex">
            All categories
          </div>
        )}

        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={
            variant === 'header' ? 'Search for products' : 'Search for Arduino, ESP32, sensors...'
          }
          className={inputClass}
          {...(variant === 'header' ? { 'aria-label': 'Search products' } : {})}
        />

        {value && (
          <button
            type="button"
            onClick={handleClear}
            className={clearClass}
            aria-label="Clear search"
          >
            <X className="w-4 h-4 text-foreground-subtle" />
          </button>
        )}

        <button
          type="submit"
          aria-label="Search"
          className={submitClass}
        >
          <Search className="w-5 h-5" />
        </button>
      </div>
    </form>
  );
}
