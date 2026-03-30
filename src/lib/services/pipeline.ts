import type { SupabaseClient } from '@supabase/supabase-js'
import type { PipelineStage } from '@/lib/types/database'

const DEFAULT_STAGES: Omit<PipelineStage, 'id' | 'user_id' | 'created_at'>[] = [
  { name: 'New Lead', position: 1, stage_type: 'open', description: 'Just captured, not yet contacted', color: '#3b6b4a' },
  { name: 'Contacted', position: 2, stage_type: 'open', description: 'First outreach sent', color: '#4a7d5a' },
  { name: 'Engaged', position: 3, stage_type: 'open', description: 'Two-way conversation started', color: '#5a9e6f' },
  { name: 'Qualified', position: 4, stage_type: 'open', description: 'Confirmed fit', color: '#7ab88a' },
  { name: 'Call Booked', position: 5, stage_type: 'open', description: 'Discovery call scheduled', color: '#b8943e' },
  { name: 'Discovery Done', position: 6, stage_type: 'open', description: 'Call completed', color: '#c4a043' },
  { name: 'Proposal Sent', position: 7, stage_type: 'open', description: 'Proposal delivered', color: '#d4b04d' },
  { name: 'Won', position: 8, stage_type: 'won', description: 'Deal closed', color: '#2d5a3f' },
  { name: 'Lost', position: 9, stage_type: 'lost', description: 'Deal dead', color: '#8a8a84' },
  { name: 'Nurture', position: 10, stage_type: 'nurture', description: 'Not ready now', color: '#6b8f74' },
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

    // Sync colors from defaults (in case brand colors were updated)
    for (const stage of existing) {
      const defaultStage = DEFAULT_STAGES.find(d => d.name === stage.name)
      if (defaultStage && defaultStage.color !== stage.color) {
        await supabase.from('pipeline_stages').update({ color: defaultStage.color }).eq('id', stage.id)
      }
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
