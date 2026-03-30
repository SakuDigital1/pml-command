import type { SupabaseClient } from '@supabase/supabase-js'
import type { Lead, LeadSource, PipelineStage } from '@/lib/types/database'

export interface CreateLeadInput {
  name: string
  source: LeadSource
  pipeline_stage_id: string
  email?: string
  phone?: string
  title?: string
  company_name?: string
  linkedin_url?: string
  source_detail?: string
  tags?: string[]
  deal_value?: number
  notes?: string
  next_follow_up_at?: string
}

export async function getLeads(
  supabase: SupabaseClient<any>,
  options?: {
    stage_id?: string
    source?: LeadSource
    is_hot?: boolean
    search?: string
    limit?: number
    offset?: number
    order_by?: string
    order_dir?: 'asc' | 'desc'
  }
) {
  let query = supabase
    .from('leads')
    .select('*, pipeline_stage:pipeline_stages(*)', { count: 'exact' })

  if (options?.stage_id) query = query.eq('pipeline_stage_id', options.stage_id)
  if (options?.source) query = query.eq('source', options.source)
  if (options?.is_hot) query = query.eq('is_hot', true)
  if (options?.search) {
    query = query.or(`name.ilike.%${options.search}%,company_name.ilike.%${options.search}%,email.ilike.%${options.search}%,notes.ilike.%${options.search}%`)
  }

  const orderCol = options?.order_by || 'created_at'
  const orderDir = options?.order_dir === 'asc' ? true : false
  query = query.order(orderCol, { ascending: orderDir })

  if (options?.limit) query = query.limit(options.limit)
  if (options?.offset) query = query.range(options.offset, options.offset + (options?.limit || 50) - 1)

  const { data, error, count } = await query
  if (error) throw error
  return { data: data as (Lead & { pipeline_stage: PipelineStage })[], count }
}

export async function getLead(supabase: SupabaseClient<any>, id: string) {
  const { data, error } = await supabase
    .from('leads')
    .select('*, pipeline_stage:pipeline_stages(*)')
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

export async function createLead(supabase: SupabaseClient<any>, userId: string, input: CreateLeadInput) {
  const { data, error } = await supabase
    .from('leads')
    .insert({ ...input, user_id: userId })
    .select('*, pipeline_stage:pipeline_stages(*)')
    .single()
  if (error) throw error
  return data
}

export async function updateLead(supabase: SupabaseClient<any>, id: string, updates: Partial<Lead>) {
  const { data, error } = await supabase
    .from('leads')
    .update(updates)
    .eq('id', id)
    .select('*, pipeline_stage:pipeline_stages(*)')
    .single()
  if (error) throw error
  return data
}

export async function deleteLead(supabase: SupabaseClient<any>, id: string) {
  const { error } = await supabase.from('leads').delete().eq('id', id)
  if (error) throw error
}

export async function getLeadsByStage(supabase: SupabaseClient<any>) {
  const { data, error } = await supabase
    .from('leads')
    .select('id, name, company_name, score, deal_value, is_hot, pipeline_stage_id, source, last_contacted_at, next_follow_up_at, created_at, pipeline_stage:pipeline_stages(id, name, position, stage_type, color)')
    .order('score', { ascending: false })
  if (error) throw error
  return data
}

export async function getHotLeads(supabase: SupabaseClient<any>, limit = 5) {
  const { data, error } = await supabase
    .from('leads')
    .select('*, pipeline_stage:pipeline_stages(*)')
    .or('is_hot.eq.true,score.gt.50')
    .order('score', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data
}

export async function getOverdueFollowUps(supabase: SupabaseClient<any>) {
  const { data, error } = await supabase
    .from('leads')
    .select('*, pipeline_stage:pipeline_stages(*)')
    .lt('next_follow_up_at', new Date().toISOString())
    .not('pipeline_stage_id', 'is', null)
    .order('next_follow_up_at', { ascending: true })
  if (error) throw error
  return data
}
