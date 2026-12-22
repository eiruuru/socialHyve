export function ClientSection({ title, hint, action, children }) {
  return (
    <section className="rounded-[20px] border border-neutral-200 bg-white p-5 md:p-6">
      <div className="mb-4 flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          {hint ? <p className="mt-0.5 text-sm text-neutral-500">{hint}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
