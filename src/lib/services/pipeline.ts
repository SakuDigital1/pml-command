import type { SupabaseClient } from '@supabase/supabase-js'
import type { PipelineStage } from '@/lib/types/database'

const DEFAULT_STAGES: Omit<PipelineStage, 'id' | 'user_id' | 'created_at'>[] = [
  { name: 'New Lead', position: 1, stage_type: 'open', description: 'Just captured, not yet contacted', color: '#6366f1' },
  { name: 'Contacted', position: 2, stage_type: 'open', description: 'First outreach sent', color: '#8b5cf6' },
  { name: 'Engaged', position: 3, stage_type: 'open', description: 'Two-way conversation started', color: '#a855f7' },
  { name: 'Qualified', position: 4, stage_type: 'open', description: 'Confirmed fit', color: '#d946ef' },
  { name: 'Call Booked', position: 5, stage_type: 'open', description: 'Discovery call scheduled', color: '#ec4899' },
  { name: 'Discovery Done', position: 6, stage_type: 'open', description: 'Call completed', color: '#f43f5e' },
  { name: 'Proposal Sent', position: 7, stage_type: 'open', description: 'Proposal delivered', color: '#f97316' },
  { name: 'Won', position: 8, stage_type: 'won', description: 'Deal closed', color: '#22c55e' },
  { name: 'Lost', position: 9, stage_type: 'lost', description: 'Deal dead', color: '#64748b' },
  { name: 'Nurture', position: 10, stage_type: 'nurture', description: 'Not ready now', color: '#06b6d4' },
]

export async function getStages(supabase: SupabaseClient<any>) {
  const { data, error } = await supabase
    .from('pipeline_stages')
    .select('*')
    .order('position')
  if (error) throw error
  return data
}

export async function seedDefaultStages(supabase: SupabaseClient<any>, userId: string) {
  const existing = await getStages(supabase)

  // Deduplicate: if there are duplicates (race condition on first login), clean them up
  if (existing && existing.length > 0) {
    const seen = new Set<string>()
    const duplicateIds: string[] = []
    for (const stage of existing) {
      const key = `${stage.name}`
      if (seen.has(key)) {
        duplicateIds.push(stage.id)
      } else {
        seen.add(key)
      }
    }
    if (duplicateIds.length > 0) {
      await supabase.from('pipeline_stages').delete().in('id', duplicateIds)
      // Re-fetch clean list
      return await getStages(supabase)
    }
    return existing
  }

  const stagesToInsert = DEFAULT_STAGES.map(s => ({
    ...s,
    user_id: userId,
  }))

  const { data, error } = await supabase
    .from('pipeline_stages')
    .insert(stagesToInsert)
    .select()

  if (error) throw error
  return data
}

export async function getStageByName(supabase: SupabaseClient<any>, name: string): Promise<PipelineStage | null> {
  const { data, error } = await supabase
    .from('pipeline_stages')
    .select('*')
    .eq('name', name)
    .single()
  if (error) return null
  return data as PipelineStage
}
