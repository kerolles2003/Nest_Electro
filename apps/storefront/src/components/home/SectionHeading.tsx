import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

/**
 * The heading every home rail shares: kicker, title, "view all" link.
 *
 * FeaturedProducts, NewArrivals and CategoryGrid rendered this block
 * identically — same classes, same arrow, only the four strings differed.
 * The rails themselves stay separate: they differ in card variant (grid vs
 * list), grid, count and stagger, so a shared `ProductRail` would be a
 * nine-prop config object pretending to be a component. BrandsStrip is the
 * other exception (no link, different title size) and keeps its own.
 */
export function SectionHeading({
  kicker,
  title,
  href,
  linkLabel,
}: {
  kicker: string;
  title: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="section-heading animate-impeccable-reveal">
      <div>
        <p className="section-kicker">{kicker}</p>
        <h2 className="section-title">{title}</h2>
      </div>
      <Link href={href} className="section-link group/btn">
        {linkLabel}
        <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
      </Link>
    </div>
  );
}
