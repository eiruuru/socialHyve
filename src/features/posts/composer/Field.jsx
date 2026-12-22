export function Field({ label, htmlFor, hint, action, children }) {
  const Label = htmlFor ? 'label' : 'p';
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <Label htmlFor={htmlFor} className="text-sm font-semibold">{label}</Label>
        {action}
      </div>
      {children}
      {hint ? <p className="mt-1.5 text-sm text-neutral-500">{hint}</p> : null}
    </div>
  );
}
