import { useEffect, useState } from 'react';
import { schedulePost, updatePost } from '@/lib/posts';
import { getEffectivePublishStatus } from '@/lib/publishStatus';
import {
  formatScheduledLabel,
  formatTimezoneLabel,
  isScheduleInPast,
  minScheduleLocalInput,
  resolveScheduleTimezone,
  utcToZonedLocalInput,
  zonedLocalToUtc,
} from '@/lib/scheduleTime';
import { TimezoneSelect } from '@/components/schedule/TimezoneSelect';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { showToast } from '@/lib/toast';

export function PostSchedulePanel({ post, clientTimezone, workspaceTimezone, onUpdated, onCancel }) {
  const isQueued = getEffectivePublishStatus(post) === 'scheduled';
  const [scheduledAt, setScheduledAt] = useState('');
  const [scheduleTimezone, setScheduleTimezone] = useState('UTC');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!post) return;
    const tz = resolveScheduleTimezone({
      postTimezone: post.schedule_timezone,
      clientTimezone,
      workspaceTimezone,
    });
    setScheduleTimezone(tz);
    setScheduledAt(post.scheduled_at ? utcToZonedLocalInput(post.scheduled_at, tz) : '');
  }, [post, clientTimezone, workspaceTimezone]);

  const scheduledAtUtc = scheduledAt ? zonedLocalToUtc(scheduledAt, scheduleTimezone) : null;

  const handleQueue = async () => {
    if (!scheduledAtUtc) {
      showToast({ title: 'Pick a time first', variant: 'error' });
      return;
    }
    if (isScheduleInPast(scheduledAtUtc, { bufferMs: 10 * 60 * 1000 })) {
      showToast({
        title: 'That is too soon',
        description: 'Pick a time at least 10 minutes from now.',
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      if (post.schedule_timezone !== scheduleTimezone) {
        await updatePost(post.id, { schedule_timezone: scheduleTimezone });
      }
      await schedulePost(post.id, scheduledAtUtc);
      showToast({
        title: isQueued ? 'Time changed' : 'Post scheduled',
        description: formatScheduledLabel(scheduledAtUtc, scheduleTimezone),
        variant: 'success',
      });
      await onUpdated?.();
    } catch (err) {
      showToast({ title: 'Could not schedule', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          type="datetime-local"
          aria-label="Date and time"
          value={scheduledAt}
          min={minScheduleLocalInput(scheduleTimezone)}
          onChange={(e) => setScheduledAt(e.target.value)}
        />
        <TimezoneSelect
          value={scheduleTimezone}
          onChange={setScheduleTimezone}
          workspaceDefault={workspaceTimezone}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Time in {formatTimezoneLabel(scheduleTimezone)}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={handleQueue} disabled={saving}>
          {saving ? 'Saving…' : isQueued ? 'Save the new time' : 'Schedule it'}
        </Button>
        {onCancel ? <Button variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button> : null}
      </div>
    </div>
  );
}
