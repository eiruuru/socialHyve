import { CLIENT_ROLE } from '@/lib/clientRoles';

export const TEAM_ROLES = [
  { value: 'editor', label: 'Editor', can: 'Writes and plans posts for every client. Sends them for approval.' },
  { value: 'manager', label: 'Manager', can: 'Writes, approves and schedules, only for the clients you pick.' },
  { value: 'admin', label: 'Admin', can: 'Does everything, including people, billing and the Facebook login.' },
];

export const CLIENT_ROLES = [
  { value: CLIENT_ROLE.APPROVER, label: 'Reviewer', can: 'Approves posts, asks for changes and picks times.' },
  { value: CLIENT_ROLE.VIEWER, label: 'Guest', can: 'Sees the calendar and the posts. Changes nothing.' },
];
