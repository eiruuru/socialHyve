import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DialogContent, DialogDescription, DialogHeader, DialogRoot, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { monthName } from '@/lib/resultNumbers';
import { getReport, reportUrl, saveReport, switchOffReport } from '@/lib/results';
import { showToast } from '@/lib/toast';

function ReportForm({ client, month, report, onSaved }) {
  const [note, setNote] = useState(report?.note || '');
  const [busy, setBusy] = useState(false);
  const live = report && !report.revoked_at;
  const url = live ? reportUrl(report.token) : '';

  const copy = async (link) => {
    try {
      await navigator.clipboard.writeText(link);
      showToast({ title: 'Link copied', variant: 'success' });
    } catch {
      showToast({ title: 'Select the link and copy it by hand', variant: 'info' });
    }
  };
  const run = async (work) => {
    setBusy(true);
    try {
      await work();
      await onSaved();
    } catch (err) {
      showToast({ title: 'That did not save', description: err.message, variant: 'error' });
    }
    setBusy(false);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-display text-2xl">{monthName(month, { year: false })} for {client.name}</DialogTitle>
        <DialogDescription>
          {live ? `Anyone with the link can open it, no login needed. ${report.last_opened_at ? `Opened ${formatDistanceToNow(new Date(report.last_opened_at), { addSuffix: true })}.` : 'Not opened yet.'}` : 'Your client opens it from a link, without a login. They can save it as a PDF.'}
        </DialogDescription>
      </DialogHeader>
      {live ? (
        <>
          <input readOnly aria-label="Report link" value={url} onFocus={(event) => event.target.select()} className="h-12 w-full rounded-[12px] border border-neutral-300 bg-neutral-50 px-3 font-mono text-sm" />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => copy(url)}><Copy className="h-4 w-4" aria-hidden /> Copy link</Button>
            <Button variant="outline" asChild><a href={url} target="_blank" rel="noopener noreferrer">See what they see <ExternalLink className="h-4 w-4" aria-hidden /></a></Button>
          </div>
        </>
      ) : null}
      <div>
        <label htmlFor="report-note" className="mb-1.5 block text-sm font-semibold">A note at the top, if you like</label>
        <Textarea id="report-note" rows={4} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} placeholder="What worked this month, and what you plan for the next one" className="text-base" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant={live ? 'outline' : 'default'} disabled={busy || (live && note === (report.note || ''))} onClick={() => run(() => saveReport({ clientId: client.id, month, note, report }))}>
          {busy ? 'Saving…' : live ? 'Save the note' : 'Make the link'}
        </Button>
        {live ? <Button variant="ghost" disabled={busy} onClick={() => run(() => switchOffReport(report.id))}>Switch the link off</Button> : null}
      </div>
    </>
  );
}

export function ShareReport({ client, month, onClose }) {
  const queryClient = useQueryClient();
  const queryKey = ['client-report', client.id, month];
  const { data: report, isLoading, error } = useQuery({ queryKey, queryFn: () => getReport(client.id, month) });
  return (
    <DialogRoot open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="space-y-4 sm:max-w-lg">
        {isLoading ? <DialogTitle>Getting the report…</DialogTitle> : error ? (
          <DialogHeader>
            <DialogTitle>The report did not open</DialogTitle>
            <DialogDescription>{error.message}</DialogDescription>
          </DialogHeader>
        ) : <ReportForm client={client} month={month} report={report} onSaved={() => queryClient.invalidateQueries({ queryKey })} />}
      </DialogContent>
    </DialogRoot>
  );
}
