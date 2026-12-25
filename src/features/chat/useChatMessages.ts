import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { ChatMessage } from '@/types/database';

import { listMessages, listMyConversations, markConversationRead, sendMessage } from './api';

export const conversationsKey = ['chat', 'conversations'] as const;

export function useMyConversations(enabled = true) {
  return useQuery({ queryKey: conversationsKey, queryFn: listMyConversations, enabled });
}

const messagesKey = (conversationId: string) => ['chat', 'messages', conversationId] as const;

function appendUnique(list: ChatMessage[] | undefined, message: ChatMessage): ChatMessage[] {
  const current = list ?? [];
  if (current.some((m) => m.id === message.id)) return current;
  return [...current, message];
}

/** Messages for one conversation, kept live through Supabase Realtime. */
export function useChatMessages(conversationId: string | undefined) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: messagesKey(conversationId ?? ''),
    queryFn: () => listMessages(conversationId!),
    enabled: !!conversationId,
  });

  useEffect(() => {
    if (!conversationId || !isSupabaseConfigured) return;
    void markConversationRead(conversationId).catch(() => undefined);

    const channel = supabase
      .channel(`chat:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          queryClient.setQueryData<ChatMessage[]>(messagesKey(conversationId), (list) =>
            appendUnique(list, payload.new as ChatMessage)
          );
          void markConversationRead(conversationId).catch(() => undefined);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, queryClient]);

  const send = useMutation({
    mutationFn: (body: string) => sendMessage(conversationId!, body),
    onSuccess: (message) => {
      queryClient.setQueryData<ChatMessage[]>(messagesKey(message.conversation_id), (list) =>
        appendUnique(list, message)
      );
    },
  });

  return { ...query, send };
}
