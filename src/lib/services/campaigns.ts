import type { SupabaseClient } from '@supabase/supabase-js'
import type { CampaignType, CampaignStatus } from '@/lib/types/database'

export async function getCampaigns(
  supabase: SupabaseClient<any>,
  options?: { type?: CampaignType; status?: CampaignStatus }
) {
  let query = supabase.from('campaigns').select('*')
  if (options?.type) query = query.eq('campaign_type', options.type)
  if (options?.status) query = query.eq('status', options.status)
  query = query.order('created_at', { ascending: false })
  const { data, error } = await query
  if (error) throw error
  return data
}

export async function getCampaign(supabase: SupabaseClient<any>, id: string) {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*')
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

export async function createCampaign(
  supabase: SupabaseClient<any>,
  userId: string,
  input: {
    name: string
    campaign_type: CampaignType
    description?: string
    message_angle?: string
    target_audience?: string
    status?: CampaignStatus
  }
) {
  const { data, error } = await supabase
    .from('campaigns')
    .insert({ ...input, user_id: userId, status: input.status || 'draft' })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateCampaign(supabase: SupabaseClient<any>, id: string, updates: Record<string, unknown>) {
  const { data, error } = await supabase
    .from('campaigns')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function getCampaignLeadCount(supabase: SupabaseClient<any>, campaignId: string) {
  const { count, error } = await supabase
    .from('campaign_leads')
    .select('*', { count: 'exact', head: true })
    .eq('campaign_id', campaignId)
  if (error) throw error
  return count || 0
}
