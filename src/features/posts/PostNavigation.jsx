import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

function Step({ href, label, icon: Icon }) {
  if (!href) {
    return <Button size="icon" variant="outline-light" disabled aria-label={label}><Icon className="h-4 w-4" /></Button>;
  }
  return (
    <Button size="icon" variant="outline-light" asChild>
      <Link to={href} aria-label={label}><Icon className="h-4 w-4" /></Link>
    </Button>
  );
}

/** Previous and next post, on the ink band. */
export function PostNavigation({ prevHref, nextHref, position, total }) {
  if (!total || total <= 1) return null;
  return (
    <div className="flex items-center gap-1">
      <Step href={prevHref} label="Previous post" icon={ChevronLeft} />
      {position != null ? <span className="min-w-14 text-center font-mono text-xs text-white/70">{position}/{total}</span> : null}
      <Step href={nextHref} label="Next post" icon={ChevronRight} />
    </div>
  );
}
