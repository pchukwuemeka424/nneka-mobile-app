import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { ChatMessage, ConversationSummaryRow } from '@/types/database';

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
}

export async function listMyConversations(): Promise<ConversationSummaryRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.rpc('list_my_conversations');
  if (error) throw error;
  return data ?? [];
}

export async function listMessages(conversationId: string, limit = 200): Promise<ChatMessage[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).reverse();
}

export async function sendMessage(conversationId: string, body: string): Promise<ChatMessage> {
  assertConfigured();
  const { data, error } = await supabase
    .from('chat_messages')
    .insert({ conversation_id: conversationId, body: body.trim() })
    .select('*')
    .single();
  if (error) {
    if (error.code === '42501') {
      throw new Error('Chat opens once the doctor accepts your booking.');
    }
    throw error;
  }
  return data;
}

export async function markConversationRead(conversationId: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.rpc('mark_conversation_read', {
    p_conversation_id: conversationId,
  });
  if (error) throw error;
}
