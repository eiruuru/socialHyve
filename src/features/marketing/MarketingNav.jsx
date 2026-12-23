import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/AuthContext';
import { SUPPORT_EMAIL } from '@/lib/plans';
import { INVITE_ONLY } from '@/lib/siteConfig';
import { cn } from '@/lib/utils';

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/faq', label: 'Help' },
];

const LEGAL = [
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
  { to: '/acceptable-use', label: 'Acceptable use' },
];

/** Where the main button goes: into the app, or to the way in. */
function useCta() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return { to: '/app', label: 'Open the app' };
  return INVITE_ONLY ? { to: '/waitlist', label: 'Join the waitlist' } : { to: '/app/login?signup=1', label: 'Start planning' };
}

export function MarketingCta({ size = 'lg', variant = 'default', className }) {
  const cta = useCta();
  return <Button size={size} variant={variant} className={className} asChild><Link to={cta.to}>{cta.label}</Link></Button>;
}

function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 40);
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);
  return scrolled;
}

function MarketingHeader() {
  const { pathname } = useLocation();
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const scrolled = useScrolled();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-40 px-3 pt-safe">
      <div
        className={cn(
          'mx-auto mt-3 flex items-center justify-between rounded-full border transition-[max-width,background-color,border-color,padding] duration-300 ease-hive motion-reduce:transition-none',
          scrolled ? 'h-14 max-w-3xl border-white/15 bg-ink pl-4 pr-2 text-white' : 'h-16 max-w-6xl border-neutral-200 bg-white pl-5 pr-3',
        )}
      >
        <Link to="/" aria-label="socialHyve home"><Logo variant={scrolled ? 'dark' : 'light'} /></Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              aria-current={pathname === link.to ? 'page' : undefined}
              className={cn(
                'flex h-10 items-center rounded-full px-4 text-sm font-semibold transition-colors duration-150',
                scrolled ? 'hover:bg-white/10' : 'hover:bg-neutral-100',
                pathname === link.to && (scrolled ? 'text-honey' : 'bg-neutral-100'),
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-1 md:flex">
          {isAuthenticated ? null : <Link to="/app/login" className={cn('flex h-10 items-center rounded-full px-4 text-sm font-semibold transition-colors duration-150', scrolled ? 'hover:bg-white/10' : 'hover:bg-neutral-100')}>Sign in</Link>}
          <MarketingCta size="default" />
        </div>
        <button type="button" className="flex h-11 w-11 items-center justify-center rounded-full md:hidden" aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open ? (
        <nav aria-label="Menu" className="mx-auto mt-2 max-w-6xl animate-page-in rounded-[24px] bg-ink p-4 text-white shadow-hyve-lg md:hidden">
          {[...LINKS, ...(isAuthenticated ? [] : [{ to: '/app/login', label: 'Sign in' }])].map((link) => (
            <Link key={link.to} to={link.to} className={cn('block rounded-[14px] px-3 py-2.5 font-display text-2xl font-semibold', pathname === link.to && 'text-honey')}>{link.label}</Link>
          ))}
          <MarketingCta className="mt-3 w-full" />
        </nav>
      ) : null}
    </header>
  );
}

function MarketingFooter() {
  return (
    <footer className="bg-ink px-4 pb-10 pt-14 text-white md:px-6">
      <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-x-16 gap-y-10">
        <div>
          <Logo variant="dark" />
          <p className="mt-4 text-white/75">A HiveMNL product, made in Manila.</p>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-1 inline-flex min-h-10 items-center font-semibold text-honey underline-offset-4 hover:underline">{SUPPORT_EMAIL}</a>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6">
          {[...LINKS.slice(1), ...LEGAL].map((link) => <Link key={link.to} to={link.to} className="flex min-h-11 items-center text-white/75 transition-colors duration-150 hover:text-white">{link.label}</Link>)}
        </nav>
      </div>
    </footer>
  );
}

/** Every public page: menu, content, footer. */
export function MarketingPage({ children }) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <a href="#main" className="fixed left-4 top-4 z-50 -translate-y-24 rounded-full bg-ink px-4 py-2 text-white focus:translate-y-0">Skip to content</a>
      <MarketingHeader />
      <main id="main" className="flex-1 overflow-x-clip">{children}</main>
      <MarketingFooter />
    </div>
  );
}

/** The big title at the top of the plainer public pages. */
export function MarketingTitle({ title, children }) {
  return (
    <div className="max-w-3xl">
      <h1 className="text-balance font-display text-4xl font-bold leading-[1.05] tracking-tight md:text-6xl">{title}</h1>
      {children ? <p className="mt-4 max-w-2xl text-lg text-neutral-600">{children}</p> : null}
    </div>
  );
}
