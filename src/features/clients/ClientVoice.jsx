import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ClientSection } from './ClientSection';

/** How this client talks. AI captions follow it. */
export function ClientVoice({ client, canEdit, onSaveSettings }) {
  const saved = client.settings?.voice || '';
  const [voice, setVoice] = useState(saved);
  const [saving, setSaving] = useState(false);
  return (
    <ClientSection title="Brand voice" hint="AI captions follow this for every post.">
      {canEdit ? (
        <form
          className="space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            await onSaveSettings({ voice: voice.trim() });
            setSaving(false);
          }}
        >
          <Textarea
            aria-label="Brand voice"
            rows={5}
            maxLength={1000}
            value={voice}
            onChange={(event) => setVoice(event.target.value)}
            placeholder={'Warm and a little cheeky. Short sentences.\nSay "slow mornings", never "deals" or "hurry".\nOne emoji at most. End with a question when it fits.'}
          />
          <Button type="submit" variant="dark" disabled={saving || voice.trim() === saved}>{saving ? 'Saving…' : 'Save'}</Button>
        </form>
      ) : <p className="whitespace-pre-wrap text-neutral-600">{saved || 'Not written yet.'}</p>}
    </ClientSection>
  );
}
