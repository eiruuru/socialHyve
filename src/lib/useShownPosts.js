import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useClient } from './clientContext';
import { useMembership } from './membershipContext';
import { listPosts } from './posts';
import { useAllPosts } from './useAllPosts';
import { useLivePosts } from './useLivePosts';

/** The posts for the view picked in the header: one client, or all of them. Updates live. */
export function useShownPosts() {
  const queryClient = useQueryClient();
  const { activeClient, showAll, loading } = useClient();
  const membership = useMembership();
  const clientId = activeClient?.id ?? membership.clientMemberships?.[0]?.clientId;

  const one = useQuery({
    queryKey: ['posts', clientId],
    queryFn: () => listPosts({ clientId }),
    enabled: !!clientId && !showAll,
    refetchInterval: 60_000,
    // Coming from all clients, this client's posts are already here.
    placeholderData: () => queryClient.getQueryData(['posts', 'all'])?.filter((post) => post.client_id === clientId),
  });
  const all = useAllPosts({ enabled: showAll });
  useLivePosts(showAll ? 'all' : clientId, { enabled: showAll || !!clientId, showStatusToasts: true });

  const { data: posts = [], isLoading } = showAll ? all : one;
  return { posts, isLoading: isLoading || (loading && !posts.length), clientId };
}
