import { Link } from 'react-router-dom';
import { HexOutlines } from '@/components/brand/HexOutlines';
import { Logo } from '@/components/brand/Logo';

/** The way in: a dark panel that says where you are, and one form beside it. */
export function DoorPage({ title, text, children }) {
  return (
    <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-2">
      <header className="relative flex flex-col overflow-hidden bg-ink px-5 pb-9 pt-safe text-white lg:min-h-dvh lg:px-14 lg:pb-14">
        <HexOutlines className="absolute -bottom-16 -right-16 hidden h-[26rem] w-[26rem] lg:block" />
        <Link to="/" aria-label="socialHyve home" className="mt-5 inline-flex w-fit lg:mt-12"><Logo variant="dark" /></Link>
        <div className="relative mt-8 lg:my-auto lg:pb-32">
          <h1 className="max-w-lg text-balance font-display text-4xl font-bold leading-[1.05] tracking-tight lg:text-6xl">{title}</h1>
          {text ? <p className="mt-4 max-w-md text-lg text-white/75">{text}</p> : null}
        </div>
      </header>
      <main className="flex items-start justify-center px-5 py-10 lg:items-center lg:py-14">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
