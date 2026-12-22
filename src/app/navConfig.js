import {
  CalendarDays,
  CircleHelp,
  Columns3,
  House,
  Link2,
  Palette,
  Settings,
  Shield,
} from 'lucide-react';
import { hasCreativesQaAccess } from '@/lib/clientRoles';

const home = { to: '/app/home', label: 'Home', icon: House };
const calendar = { to: '/app/calendar', label: 'Calendar', icon: CalendarDays };
const board = { to: '/app/queue', label: 'Board', icon: Columns3 };
const pages = { to: '/app/settings/accounts', label: 'Pages', icon: Link2 };
const canva = { to: '/app/settings/canva', label: 'Canva', icon: Palette };
const help = { to: '/app/help', label: 'Help', icon: CircleHelp };
const settings = { to: '/app/settings/account', label: 'Settings', icon: Settings };
const admin = { to: '/app/admin', label: 'Admin', icon: Shield };

/** Everything the icon rail shows, split into the main group and the group at the bottom. */
export function buildRailNav(membership, clientCtx) {
  if (membership.isClientOnly) {
    const main = [home, calendar];
    if (hasCreativesQaAccess(membership)) main.push(board);
    return { main, bottom: [help, settings] };
  }

  const main = [];
  if (membership.isOrgTeam) {
    main.push(home, calendar, board);
    if (clientCtx.clients.length) main.push(pages, canva);
  }
  return { main, bottom: [...(membership.isPlatformAdmin ? [admin] : []), help, settings] };
}

/** Up to four tabs on phones; the New post button sits in the middle. */
export function buildPhoneNav(membership) {
  if (membership.isClientOnly) {
    return [home, calendar, hasCreativesQaAccess(membership) ? board : null, settings].filter(Boolean);
  }
  return membership.isOrgTeam ? [home, calendar, board, settings] : [settings];
}

export function canCreatePosts(membership, clientCtx) {
  return membership.isOrgTeam && !membership.isClientOnly && clientCtx.clients.length > 0;
}
