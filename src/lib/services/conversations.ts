import type { SupabaseClient } from '@supabase/supabase-js'
import type { ConversationEntryType } from '@/lib/types/database'

export async function getConversations(supabase: SupabaseClient<any>, leadId: string) {
  const { data, error } = await supabase
    .from('conversation_entries')
    .select('*')
    .eq('lead_id', leadId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function addConversationEntry(
  supabase: SupabaseClient<any>,
  userId: string,
  leadId: string,
  entryType: ConversationEntryType,
  content: string,
  metadata?: Record<string, unknown>
) {
  const { data, error } = await supabase
    .from('conversation_entries')
    .insert({
      user_id: userId,
      lead_id: leadId,
      entry_type: entryType,
      content,
      metadata: metadata || {},
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function getRecentActivity(supabase: SupabaseClient<any>, limit = 15) {
  const { data, error } = await supabase
    .from('conversation_entries')
    .select('*, lead:leads(id, name, company_name)')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data
}
