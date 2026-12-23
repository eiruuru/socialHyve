import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { currentUser } from './session';
import { showToast } from './toast';
import { notifyPublishInApp } from './notifications/notificationWriters';

/** Follow one client's posts, or 'all' of them, as they change. */
export function useLivePosts(clientId, { enabled = true, showStatusToasts = false } = {}) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled || !clientId) return undefined;

    const invalidate = () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    };

    const channel = supabase
      .channel(`posts-live-${clientId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'posts',
          ...(clientId === 'all' ? {} : { filter: `client_id=eq.${clientId}` }),
        },
        async (payload) => {
          invalidate();
          const next = payload.new;
          const prev = payload.old;
          if (!next?.id || !prev?.status) return;
          if (prev.status === next.status) return;

          if (next.status === 'published') {
            if (showStatusToasts) {
              showToast({ title: 'Post published', variant: 'success' });
            }
            const { data: { user } } = await currentUser();
            if (user?.id) {
              notifyPublishInApp({
                event: 'publish_success',
                postId: next.id,
                recipientUserIds: [user.id],
                postTitle: next.internal_name || next.caption?.slice(0, 80),
              }).catch(() => {});
            }
          } else if (next.status === 'failed') {
            if (showStatusToasts) {
              showToast({
                title: 'Publish failed',
                description: next.error_message || 'Check post details',
                variant: 'error',
              });
            }
            const { data: { user } } = await currentUser();
            if (user?.id) {
              notifyPublishInApp({
                event: 'publish_failed',
                postId: next.id,
                recipientUserIds: [user.id],
                postTitle: next.internal_name || next.caption?.slice(0, 80),
                errorMessage: next.error_message,
              }).catch(() => {});
            }
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [clientId, enabled, queryClient, showStatusToasts]);
}

export function useFocusedPostPolling(postId, { enabled = true, intervalMs = 15000 } = {}) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled || !postId) return undefined;

    const tick = () => {
      if (document.visibilityState !== 'visible') return;
      queryClient.invalidateQueries({ queryKey: ['post', postId] });
      queryClient.invalidateQueries({ queryKey: ['post-activity', postId] });
    };

    const id = setInterval(tick, intervalMs);
    return () => clearInterval(id);
  }, [postId, enabled, intervalMs, queryClient]);
}
