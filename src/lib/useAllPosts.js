import { useQuery } from '@tanstack/react-query';
import { listAllPosts } from './posts';

/** Every post the signed-in person can see, across clients. */
export function useAllPosts({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['posts', 'all'],
    queryFn: listAllPosts,
    enabled,
    refetchInterval: 60_000,
  });
}
