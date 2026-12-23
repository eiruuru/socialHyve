import { useMemo, useState } from 'react';
import { eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import { useQueryClient } from '@tanstack/react-query';
import { SideScroll } from '@/components/shell/SideScroll';
import { useClient } from '@/lib/clientContext';
import { movePost, reschedulePostToDay } from '@/lib/posts';
import { isPastCalendarDay, isScheduleInPast, zonedLocalToUtc } from '@/lib/scheduleTime';
import { showToast } from '@/lib/toast';
import { buildPostNavSearch, getPostCalendarDate } from '@/features/posts/postNavUtils';
import { STAGES } from '@/features/posts/postStage';
import { StageDot } from '@/features/posts/StageChip';
import { CalendarPostCard, isPostDraggable } from './CalendarPostCard';
import { CalendarDayCell } from './CalendarDayCell';
import { CalendarList } from './CalendarList';
import { CalendarRescheduleDialog } from './CalendarRescheduleDialog';

const WEEK = { weekStartsOn: 1 };
const byDate = (a, b) => Date.parse(getPostCalendarDate(a)) - Date.parse(getPostCalendarDate(b));

function StageLegend() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-neutral-600" aria-label="What the dots mean">
      {['draft', 'review', 'changes', 'approved', 'scheduled', 'published', 'failed'].map((stage) => (
        <li key={stage} className="flex items-center gap-2"><StageDot stage={stage} />{STAGES[stage].label}</li>
      ))}
    </ul>
  );
}

export function ContentCalendar({ posts = [], readOnly = false, view, date, clientNames = null, onShowDay }) {
  const queryClient = useQueryClient();
  const { activeClient, clients } = useClient();
  const [draggedPost, setDraggedPost] = useState(null);
  const [target, setTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [rescheduling, setRescheduling] = useState(null);

  const { dated, undated } = useMemo(() => ({
    dated: posts.filter(getPostCalendarDate).sort(byDate),
    undated: posts.filter((post) => !getPostCalendarDate(post)),
  }), [posts]);

  const timezoneOf = (post) => (clients.find((client) => client.id === post?.client_id) || activeClient)?.default_timezone;
  const navSearch = buildPostNavSearch({ nav: 'calendar', month: format(date, 'yyyy-MM') });

  const move = async (action, message) => {
    setSaving(true);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ['posts'] });
      showToast({ title: message, variant: 'success' });
      return true;
    } catch (err) {
      showToast({ title: 'Could not move the post', description: err.message, variant: 'error' });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const drag = {
    postId: draggedPost?.id,
    target,
    start: setDraggedPost,
    end: () => { setDraggedPost(null); setTarget(null); },
    over: (event, day) => {
      if (!draggedPost) return;
      if (isPastCalendarDay(day)) {
        setTarget(null);
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      setTarget(day.toDateString());
    },
    leave: (day) => setTarget((current) => (current === day.toDateString() ? null : current)),
    drop: (event, day) => {
      event.preventDefault();
      const post = draggedPost;
      drag.end();
      if (!post || saving || !isPostDraggable(post)) return;
      const current = getPostCalendarDate(post);
      if (current && isSameDay(new Date(current), day)) return;
      move(() => reschedulePostToDay(post.id, day, post, timezoneOf(post)), `Moved to ${format(day, 'EEEE, MMMM d')}`);
    },
  };

  const confirmReschedule = async ({ scheduledAt, scheduleTimezone }) => {
    const at = zonedLocalToUtc(scheduledAt, scheduleTimezone);
    if (isScheduleInPast(at)) {
      showToast({ title: 'Pick a time in the future', variant: 'error' });
      return;
    }
    if (await move(() => movePost(rescheduling, at, scheduleTimezone), 'New time saved')) setRescheduling(null);
  };

  const days = view === 'week'
    ? eachDayOfInterval({ start: startOfWeek(date, WEEK), end: endOfWeek(date, WEEK) })
    : eachDayOfInterval({ start: startOfWeek(startOfMonth(date), WEEK), end: endOfWeek(endOfMonth(date), WEEK) });

  return (
    <div className="space-y-5">
      {view === 'list' ? (
        <CalendarList
          posts={dated.filter((post) => isSameMonth(new Date(getPostCalendarDate(post)), date))}
          clientNames={clientNames}
          navSearch={navSearch}
          readOnly={readOnly}
          onReschedule={setRescheduling}
        />
      ) : (
        <SideScroll hint="More days this way" aria-label="Calendar" className="rounded-[20px] border border-neutral-200 bg-white">
          <div className="min-w-[760px] md:min-w-0">
            <div className="grid grid-cols-7 border-b border-neutral-200">
              {days.slice(0, 7).map((day) => (
                <p key={day.toISOString()} className="px-3 py-2.5 text-sm font-semibold text-neutral-500">{format(day, 'EEE')}</p>
              ))}
            </div>
            <div className="-mb-px -mr-px grid grid-cols-7">
              {days.map((day) => (
                <CalendarDayCell
                  key={day.toISOString()}
                  day={day}
                  week={view === 'week'}
                  posts={dated.filter((post) => isSameDay(new Date(getPostCalendarDate(post)), day))}
                  currentDate={date}
                  readOnly={readOnly}
                  clientNames={clientNames}
                  navSearch={navSearch}
                  drag={drag}
                  onShowDay={onShowDay}
                />
              ))}
            </div>
          </div>
        </SideScroll>
      )}

      {undated.length ? (
        <section>
          <h2 className="font-display text-lg font-semibold">No date yet</h2>
          {!readOnly && view !== 'list' ? <p className="text-sm text-neutral-500">Drag one onto a day to plan it.</p> : null}
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7">
            {undated.map((post) => (
              <CalendarPostCard
                key={post.id}
                post={post}
                large
                clientName={clientNames?.get(post.client_id)}
                draggable={!readOnly && view !== 'list' && isPostDraggable(post)}
                isDragging={drag.postId === post.id}
                onDragStart={drag.start}
                onDragEnd={drag.end}
              />
            ))}
          </div>
        </section>
      ) : null}

      {view === 'list' ? null : <StageLegend />}

      <CalendarRescheduleDialog
        open={!!rescheduling}
        onOpenChange={(open) => { if (!open) setRescheduling(null); }}
        post={rescheduling}
        clientTimezone={timezoneOf(rescheduling)}
        onConfirm={confirmReschedule}
        saving={saving}
      />
    </div>
  );
}
