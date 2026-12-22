import { useState } from 'react';
import { format } from 'date-fns';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { HexAvatar } from '@/components/brand/HexAvatar';
import { PlatformChip } from '@/components/brand/PlatformChip';
import { AppPage, PageBand } from '@/components/shell/AppPage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PostImage } from '@/features/posts/PostImage';
import { getPostStage, upcomingPosts } from '@/features/posts/postStage';
import { useClient } from '@/lib/clientContext';
import { useMembership } from '@/lib/membershipContext';
import { listWorkspaceMetaPages } from '@/lib/metaAccounts';
import { createClient } from '@/lib/organization';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { showToast } from '@/lib/toast';
import { useAllPosts } from '@/lib/useAllPosts';

function ClientCard({ client, posts, platforms }) {
  const next = upcomingPosts(posts);
  const recent = posts.filter((post) => post.status === 'published').reverse();
  const pictures = [...next, ...recent].slice(0, 4);
  const waiting = posts.filter((post) => getPostStage(post) === 'review').length;
  return (
    <li>
      <Link to={`/app/clients/${client.id}`} className="block overflow-hidden rounded-[20px] border border-neutral-200 bg-white transition-colors hover:border-ink">
        {pictures.length ? (
          <div className="grid grid-cols-4 gap-px bg-white">
            {pictures.map((post) => <PostImage key={post.id} post={post} showCount={false} className="aspect-square w-full" />)}
          </div>
        ) : <div className="aspect-[4/1] bg-neutral-100" />}
        <div className="flex items-center gap-3 p-4">
          <HexAvatar name={client.name} size={40} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-lg font-semibold leading-tight">{client.name}</span>
            <span className="block truncate text-sm text-neutral-500">
              {waiting ? `${waiting} waiting for approval` : next[0] ? `Next post ${format(new Date(next[0].scheduled_at), 'EEE d MMM')}` : 'Nothing planned'}
            </span>
          </span>
          {platforms === null ? null : platforms.length ? (
            <span className="flex gap-1">{platforms.map((platform) => <PlatformChip key={platform} platform={platform} iconOnly iconSize="md" />)}</span>
          ) : <span className="shrink-0 rounded-full bg-rust-pale px-2.5 py-1 text-xs font-semibold text-rust">No pages linked</span>}
        </div>
      </Link>
    </li>
  );
}

export default function ClientsPage() {
  useDocumentMeta({ title: 'Clients', description: PAGE_DESCRIPTIONS.clients });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { clients, loading, refreshClients, setActiveClient } = useClient();
  const { canManageClients } = useMembership();
  const { data: posts = [] } = useAllPosts();
  const { data: pages, isSuccess } = useQuery({ queryKey: ['meta-pages', 'home'], queryFn: () => listWorkspaceMetaPages() });
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const client = await createClient(name.trim());
      await refreshClients();
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      setActiveClient(client);
      navigate(`/app/clients/${client.id}`);
    } catch (err) {
      showToast({ title: 'Could not add the client', description: err.message, variant: 'error' });
      setBusy(false);
    }
  };
  const platformsOf = (client) => (isSuccess
    ? ['facebook', 'instagram'].filter((platform) => pages.some((page) => page.platform === platform
      && page.client_social_account_assignments.some((row) => row.client_id === client.id)))
    : null);

  return (
    <AppPage>
      <PageBand
        title="Clients"
        subtitle={clients.length || loading ? 'Open one for their pages, Canva, brand voice and people.' : canManageClients ? 'Add your first client, then link their Facebook and Instagram.' : 'Ask your admin to add you to a client.'}
      >
        {canManageClients ? (
          <form onSubmit={create} className="flex max-w-lg gap-2">
            <Input aria-label="New client's name" placeholder="New client's name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className="text-ink" />
            <Button type="submit" disabled={busy || !name.trim()}>{busy ? 'Adding…' : 'Add client'}</Button>
          </form>
        ) : null}
      </PageBand>
      {loading ? <div className="h-48 rounded-[20px] bg-neutral-100" aria-label="Loading clients" /> : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {clients.map((client) => <ClientCard key={client.id} client={client} posts={posts.filter((post) => post.client_id === client.id)} platforms={platformsOf(client)} />)}
        </ul>
      )}
    </AppPage>
  );
}
