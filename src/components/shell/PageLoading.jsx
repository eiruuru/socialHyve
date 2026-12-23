/** The outline of a page while it opens, so the screen does not jump. */
export function PageLoading() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading the page">
      <div className="h-44 rounded-[24px] bg-ink" />
      <div className="h-72 rounded-[20px] bg-neutral-100" />
    </div>
  );
}
