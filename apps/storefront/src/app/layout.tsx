import type { Metadata } from "next";
import { Albert_Sans, Urbanist } from "next/font/google";
import { headers } from "next/headers";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CartDrawer } from "@/components/CartDrawer";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { ToastProvider } from "@nest/ui";
import { SiteProviders } from "@/components/providers/SiteProviders";
import { GuestCartMerge } from "@/components/cart/GuestCartMerge";
import { readViewer } from "@/lib/api/viewer";
import { categoryTree } from "@/lib/api/category-tree";
import { readCartView } from "@/actions/cart-view.actions";
import "./globals.css";

const albertSans = Albert_Sans({
  variable: "--font-body",
  subsets: ["latin"],
});

const urbanist = Urbanist({
  variable: "--font-heading",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Nest Electronics — Components for Makers | Cairo, Egypt",
  description: "Arduino, ESP32, sensors, modules — Egypt's electronics store for engineers and makers. Same-day dispatch from Cairo.",
};

/**
 * The shell, and the one place the site learns who is looking at it.
 *
 * `readViewer()` resolves the session server-side — the cookie is httpOnly, so
 * no client component could — and hands the answer down as data. Everything
 * below reads it from context: no page fetches its own copy, and the header
 * never flickers from "Login" to a name.
 *
 * It is `async` for that reason, which makes every route dynamic. That is
 * already true: the header shows a per-customer cart and a per-customer name,
 * so a cached shell would be a shell showing somebody else's.
 *
 * The viewer read and the category-tree fetch are independent, so they start
 * together with one `Promise.all` — awaiting them one after the other cost
 * two sequential API round-trips before first paint on every route. The
 * tree is handed to the Navbar as a prop; the Navbar itself is a pure
 * function of it.
 *
 * The initial cart rides along for the same reason. The header badge, the
 * drawer and `/cart` all read `useCart()`, and until now its first value
 * came from a client-side read after hydration — so every first paint showed
 * an empty basket that then filled in. `readCartView([])` is the same
 * server action the client calls, with no guest lines: the server cannot see
 * the browser's basket, so for a visitor it returns the empty cart (no API
 * call) and the client re-prices the guest lines after hydration exactly as
 * before; for a signed-in customer it returns the account cart, so the
 * badge and `/cart` paint with real numbers. A failed read returns `null`
 * and the client effect re-reads, as it always did.
 */
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [viewer, categories, initialCartView] = await Promise.all([
    readViewer(),
    categoryTree(),
    readCartView([]),
  ]);
  // The CSP nonce for the blocking theme script below (same pattern as the
  // JSON-LD scripts on the product/blog pages).
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html
      lang="en"
      data-storefront-theme="woodmart"
      data-scroll-behavior="smooth"
      className={`${albertSans.variable} ${urbanist.variable} font-sans antialiased`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning className="min-h-screen bg-background text-foreground font-sans transition-colors duration-200">
        {/*
         * Apply the saved/system theme BEFORE first paint, so a dark-mode
         * user never flashes the light theme. This must be an inline script
         * (not a hydration effect): the store's module-level init runs after
         * hydration, which is too late. It mirrors `applyTheme` in
         * `stores/ui-store.ts` exactly — `dark` when the saved choice is
         * `dark`, or when the choice is `system`/unset and the OS prefers
         * dark. The `nonce` keeps it inside the CSP (`script-src` requires
         * one for any inline script).
         */}
        <script
          nonce={nonce}
          // The browser hides a script's `nonce` content attribute from
          // the DOM once parsed (anti-exfiltration), so React's hydration
          // diff sees the DOM element WITHOUT the nonce the flight payload
          // carries — a mismatch on every page load. `suppressHydrationWarning`
          // is the correct escape hatch here (same as on `<html>`/`<body>`
          // above): the script's content is static, and CSP enforcement uses
          // the parsed nonce, not React's virtual DOM.
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('nest-theme');var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`,
          }}
        />
        <ToastProvider>
          <NuqsAdapter>
            <SiteProviders viewer={viewer} initialCart={initialCartView.cart}>
              <Navbar categories={categories} />
              <main className="pb-16 md:pb-0">{children}</main>
              <Footer />
              <MobileBottomNav />
              <CartDrawer />
              {/*
                * The guest-cart merge, mounted for a signed-in customer on
                * every page rather than on one route.
                *
                * Sign-in can finish anywhere — the login form, a reset link, a
                * session restored from a cookie on a product page — and the
                * basket has to move whichever door was used. Mounting it here
                * means the merge is a property of BEING signed in, not of
                * having visited a particular page. An empty basket with no
                * pending plan costs no request.
                */}
              {viewer === null ? null : <GuestCartMerge />}
            </SiteProviders>
          </NuqsAdapter>
        </ToastProvider>
      </body>
    </html>
  );
}
