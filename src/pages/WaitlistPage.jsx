import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DocumentMeta } from '@/components/DocumentMeta';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { submitWaitlistRequest } from '@/lib/admin';
import { Button } from '@/components/ui/button';
import { DoorPage } from '@/components/shell/DoorPage';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export default function WaitlistPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = name.trim() && email.trim();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await submitWaitlistRequest({ name, email, message });
      setSubmitted(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DoorPage title="A few new teams at a time" text="We set up every team ourselves, so nobody is left alone with an empty calendar. Tell us who you are and we will write back.">
      <DocumentMeta title="Join the waitlist" description={PAGE_DESCRIPTIONS.waitlist} />
      {submitted ? (
        <div role="status">
          <h2 className="font-display text-3xl font-semibold">Thank you, {name.trim()}</h2>
          <p className="mt-3 text-lg text-neutral-700">You are on the list. We will write to {email.trim()} when it is your turn.</p>
          <Button variant="outline" size="lg" className="mt-6" asChild><Link to="/">Back to the site</Link></Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <h2 className="font-display text-3xl font-semibold">Join the waitlist</h2>
          <div>
            <label htmlFor="waitlist-name" className="mb-1.5 block text-sm font-semibold">Your name</label>
            <Input id="waitlist-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required className="h-12 text-base md:h-12" />
          </div>
          <div>
            <label htmlFor="waitlist-email" className="mb-1.5 block text-sm font-semibold">Email</label>
            <Input id="waitlist-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required className="h-12 text-base md:h-12" />
          </div>
          <div>
            <label htmlFor="waitlist-message" className="mb-1.5 block text-sm font-semibold">About you, if you like</label>
            <Textarea id="waitlist-message" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="How many clients you have, and how you plan their posts now" className="text-base" />
          </div>
          {error ? <p role="alert" className="rounded-[14px] bg-rust-pale px-4 py-3 text-rust">{error}</p> : null}
          <Button type="submit" size="lg" className="w-full" disabled={!canSubmit || submitting}>{submitting ? 'Sending…' : 'Join the waitlist'}</Button>
          <p>Already have an account? <Link to="/app/login" className="inline-flex min-h-11 items-center font-semibold text-honey-dark underline underline-offset-4">Sign in</Link></p>
        </form>
      )}
    </DoorPage>
  );
}
