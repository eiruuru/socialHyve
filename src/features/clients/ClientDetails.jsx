import { useState } from 'react';
import { TimezoneSelect } from '@/components/schedule/TimezoneSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getBrowserTimezone } from '@/lib/scheduleTime';
import { ClientSection } from './ClientSection';

/** Name and time zone, and the way out. */
export function ClientDetails({ client, workspaceTimezone, canDelete, onSave, onDelete }) {
  const savedZone = client.default_timezone || workspaceTimezone || getBrowserTimezone();
  const [name, setName] = useState(client.name);
  const [timezone, setTimezone] = useState(savedZone);
  const [saving, setSaving] = useState(false);
  const changed = (name.trim() && name.trim() !== client.name) || timezone !== savedZone;

  return (
    <ClientSection title="Details">
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setSaving(true);
          await onSave({ ...(name.trim() !== client.name ? { name: name.trim() } : {}), default_timezone: timezone });
          setSaving(false);
        }}
      >
        <div>
          <label htmlFor="client-name" className="mb-1.5 block text-sm font-semibold">Name</label>
          <Input id="client-name" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <div>
          <label htmlFor="client-timezone" className="mb-1.5 block text-sm font-semibold">Time zone for their posts</label>
          <TimezoneSelect id="client-timezone" value={timezone} onChange={setTimezone} workspaceDefault={workspaceTimezone} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button type="submit" variant="dark" disabled={saving || !changed}>{saving ? 'Saving…' : 'Save'}</Button>
          {canDelete ? <Button variant="ghost" type="button" className="text-rust" onClick={onDelete}>Delete client</Button> : null}
        </div>
      </form>
    </ClientSection>
  );
}
