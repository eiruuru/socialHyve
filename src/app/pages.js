import { lazyWithRetry } from './lazyWithRetry';

/** The pages people open all day. They load in the background, so moving between them is instant. */
const daily = {
  home: () => import('@/pages/HomePage'),
  queue: () => import('@/pages/QueuePage'),
  calendar: () => import('@/pages/CalendarPage'),
  post: () => import('@/app/PostPageSwitch').then((m) => ({ default: m.PostPageSwitch })),
  composer: () => import('@/pages/PostComposerPage'),
  results: () => import('@/pages/ResultsPage'),
  clients: () => import('@/pages/ClientsPage'),
  client: () => import('@/pages/ClientPage'),
  people: () => import('@/pages/PeoplePage'),
  account: () => import('@/pages/AccountSettingsPage'),
};

export const HomePage = lazyWithRetry(daily.home);
export const QueuePage = lazyWithRetry(daily.queue);
export const CalendarPage = lazyWithRetry(daily.calendar);
export const PostPageSwitch = lazyWithRetry(daily.post);
export const PostComposerPage = lazyWithRetry(daily.composer);
export const ResultsPage = lazyWithRetry(daily.results);
export const ClientsPage = lazyWithRetry(daily.clients);
export const ClientPage = lazyWithRetry(daily.client);
export const PeoplePage = lazyWithRetry(daily.people);
export const AccountSettingsPage = lazyWithRetry(daily.account);

const START_AFTER_MS = 1500;

/** Fetch the daily pages one by one once the first page has had its turn. Returns a stop function. */
export function warmUpPages() {
  if (navigator.connection?.saveData) return undefined;
  let stopped = false;
  const timer = setTimeout(async () => {
    for (const load of Object.values(daily)) {
      if (stopped) return;
      await load().catch(() => {});
    }
  }, START_AFTER_MS);
  return () => { stopped = true; clearTimeout(timer); };
}
