export function monthDay(iso, timeZone) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: timeZone || undefined, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso));
}
