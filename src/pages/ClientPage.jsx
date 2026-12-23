import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { EmptyHiveState } from '@/components/EmptyHiveState';
import { AppPage, PageBand } from '@/components/shell/AppPage';
import { SideScroll } from '@/components/shell/SideScroll';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { ClientCanva } from '@/features/clients/ClientCanva';
import { ClientDetails } from '@/features/clients/ClientDetails';
import { ClientPages } from '@/features/clients/ClientPages';
import { ClientPeople } from '@/features/clients/ClientPeople';
import { ClientVoice } from '@/features/clients/ClientVoice';
import { PostImage } from '@/features/posts/PostImage';
import { postTitle, upcomingPosts } from '@/features/posts/postStage';
import { ShareReviewDialog } from '@/features/review/ShareReviewDialog';
import { useClient } from '@/lib/clientContext';
import { useMembership } from '@/lib/membershipContext';
import { deleteClient, updateClient } from '@/lib/organization';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { showToast } from '@/lib/toast';
import { useAllPosts } from '@/lib/useAllPosts';
import { useWorkspace } from '@/lib/WorkspaceContext';

function ComingUp({ posts }) {
  if (!posts.length) return <p className="text-white/75">Nothing is planned yet.</p>;
  return (
    <SideScroll hint="More posts this way" wrapperClassName="-mx-5 max-w-none md:-mx-8" className="px-5 md:px-8">
      <ul className="flex w-max gap-2">
        {posts.map((post) => (
          <li key={post.id} className="w-28 shrink-0 md:w-32">
            <Link to={`/app/posts/${post.id}`} aria-label={postTitle(post)} className="block overflow-hidden rounded-[14px] transition-opacity duration-150 hover:opacity-90">
              <PostImage post={post} className="aspect-square w-full" />
            </Link>
            <p className="mt-1.5 truncate text-sm text-white/75">{format(new Date(post.scheduled_at), 'EEE d MMM')}</p>
          </li>
        ))}
      </ul>
    </SideScroll>
  );
}

/** Everything about one client in one place. */
export default function ClientPage() {
  const { clientId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { clients, activeClient, loading, followClient, setActiveClient, refreshClients } = useClient();
  const { workspace } = useWorkspace();
  const { canManageClients, isOwnerOrAdmin } = useMembership();
  const { data: posts = [] } = useAllPosts();
  const { confirm, dialog } = useConfirm();
  const [sharing, setSharing] = useState(false);
  const client = clients.find((item) => item.id === clientId);
  useDocumentMeta({ title: client?.name || 'Client', description: PAGE_DESCRIPTIONS.client });
  useEffect(() => { followClient(clientId); }, [clientId, followClient]);

  // Pages and Canva read the active client, so wait until it is this one.
  if (loading || (client && activeClient?.id !== clientId)) return <div className="h-56 rounded-[24px] bg-neutral-200" aria-label="Loading the client" />;
  if (!client) {
    return <EmptyHiveState title="This client is not here" description="It may have been deleted, or you no longer have access to it." action={<Button asChild><Link to="/app/clients">All clients</Link></Button>} />;
  }

  const save = async (changes) => {
    try {
      await updateClient(client.id, changes);
      await refreshClients();
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      showToast({ title: 'Saved', variant: 'success' });
    } catch (err) {
      showToast({ title: 'That did not save', description: err.message, variant: 'error' });
    }
  };
  const saveSettings = (settings) => save({ settings: { ...client.settings, ...settings } });
  const remove = async () => {
    const own = posts.filter((post) => post.client_id === client.id).length;
    const ok = await confirm({
      title: `Delete ${client.name}?`,
      description: `This deletes the client for good, with ${own ? `all ${own} of their posts` : 'everything in it'}, their page links and their people's access. What is already on Facebook and Instagram stays there.`,
      confirmLabel: 'Delete for good',
      variant: 'destructive',
    });
    if (!ok) return;
    try {
      await deleteClient(client.id);
      await refreshClients();
      queryClient.invalidateQueries();
      showToast({ title: `${client.name} is deleted`, variant: 'success' });
      navigate('/app/clients');
    } catch (err) {
      showToast({ title: 'Could not delete the client', description: err.message, variant: 'error' });
    }
  };

  return (
    <AppPage>
      <PageBand
        back={(
          <Link to="/app/clients" className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-white/75 hover:text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Clients
          </Link>
        )}
        title={client.name}
        actions={(
          <>
            <Button onClick={() => setSharing(true)}>Share for review</Button>
            <Button variant="outline-light" onClick={() => { setActiveClient(client); navigate('/app/calendar'); }}>Calendar</Button>
            <Button variant="outline-light" onClick={() => { setActiveClient(client); navigate('/app/results'); }}>Results</Button>
          </>
        )}
      >
        <ComingUp posts={upcomingPosts(posts.filter((post) => post.client_id === client.id)).slice(0, 8)} />
      </PageBand>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]" key={client.id}>
        <div className="min-w-0 space-y-5">
          <ClientPages client={client} />
          <ClientVoice client={client} canEdit={canManageClients} onSaveSettings={saveSettings} />
          <ClientCanva client={client} canEdit={canManageClients} onSaveSettings={saveSettings} />
        </div>
        <div className="min-w-0 space-y-5">
          <ClientPeople client={client} clients={clients} />
          {canManageClients ? <ClientDetails client={client} workspaceTimezone={workspace?.default_timezone} canDelete={isOwnerOrAdmin} onSave={save} onDelete={remove} /> : null}
        </div>
      </div>
      <ShareReviewDialog open={sharing} onOpenChange={setSharing} clientId={client.id} />
      {dialog}
    </AppPage>
  );
}
