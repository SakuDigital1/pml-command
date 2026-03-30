import type { SupabaseClient } from '@supabase/supabase-js'
import type { LinkedInCommentStatus } from '@/lib/types/database'

export async function getLinkedInPosts(supabase: SupabaseClient<any>, limit = 50) {
  const { data, error } = await supabase
    .from('linkedin_posts')
    .select('*')
    .order('post_date', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data
}

export async function createLinkedInPost(
  supabase: SupabaseClient<any>,
  userId: string,
  input: { post_date: string; content_summary: string; post_url?: string; topic?: string; hook?: string }
) {
  const { data, error } = await supabase
    .from('linkedin_posts')
    .insert({ ...input, user_id: userId })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateLinkedInPost(
  supabase: SupabaseClient<any>,
  id: string,
  updates: Record<string, unknown>
) {
  const { data, error } = await supabase
    .from('linkedin_posts')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function getLinkedInComments(
  supabase: SupabaseClient<any>,
  options?: { post_id?: string; status?: LinkedInCommentStatus; high_intent_only?: boolean; limit?: number }
) {
  let query = supabase
    .from('linkedin_comments')
    .select('*, linkedin_post:linkedin_posts(id, content_summary, post_date, topic)')

  if (options?.post_id) query = query.eq('linkedin_post_id', options.post_id)
  if (options?.status) query = query.eq('status', options.status)
  if (options?.high_intent_only) query = query.eq('is_high_intent', true)

  query = query.order('created_at', { ascending: false })
  if (options?.limit) query = query.limit(options.limit)

  const { data, error } = await query
  if (error) throw error
  return data
}

export async function createLinkedInComment(
  supabase: SupabaseClient<any>,
  userId: string,
  input: {
    linkedin_post_id: string
    commenter_name: string
    comment_text: string
    commenter_linkedin_url?: string
    commenter_title?: string
    commenter_company?: string
    is_high_intent?: boolean
    intent_score?: number
  }
) {
  const { data, error } = await supabase
    .from('linkedin_comments')
    .insert({ ...input, user_id: userId })
    .select('*, linkedin_post:linkedin_posts(id, content_summary, post_date, topic)')
    .single()
  if (error) throw error
  return data
}

export async function updateLinkedInComment(
  supabase: SupabaseClient<any>,
  id: string,
  updates: Record<string, unknown>
) {
  const { data, error } = await supabase
    .from('linkedin_comments')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function getUnrepliedCommentCount(supabase: SupabaseClient<any>) {
  const { count, error } = await supabase
    .from('linkedin_comments')
    .select('*', { count: 'exact', head: true })
    .in('status', ['unread', 'flagged_as_lead'])
  if (error) throw error
  return count || 0
}
