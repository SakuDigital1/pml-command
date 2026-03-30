import type { SupabaseClient } from '@supabase/supabase-js'

export interface DashboardData {
  kpi: {
    booked_calls_week: number
    booked_calls_month: number
    pipeline_value: number
    leads_added_week: number
  }
  pipeline_summary: { stage_id: string; name: string; color: string; count: number; value: number; position: number }[]
}

export async function getDashboardKPIs(supabase: SupabaseClient<any>) {
  const now = new Date()
  const startOfWeek = new Date(now)
  startOfWeek.setDate(now.getDate() - now.getDay())
  startOfWeek.setHours(0, 0, 0, 0)

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

  // Get pipeline stages to find "Call Booked" stage
  const { data: stages } = await supabase
    .from('pipeline_stages')
    .select('id, name, position, stage_type, color')
    .order('position')

  const callBookedStage = stages?.find(s => s.name === 'Call Booked')
  const wonStage = stages?.find(s => s.name === 'Won')

  // Count leads that entered "Call Booked" or beyond this week
  const callBookedAndBeyondIds = stages
    ?.filter(s => s.position >= (callBookedStage?.position || 5))
    .map(s => s.id) || []

  // Booked calls this week — leads that entered Call Booked+ stage with conversation entry this week
  const { count: bookedWeek } = await supabase
    .from('conversation_entries')
    .select('*', { count: 'exact', head: true })
    .eq('entry_type', 'status_change')
    .ilike('content', '%Call Booked%')
    .gte('created_at', startOfWeek.toISOString())

  const { count: bookedMonth } = await supabase
    .from('conversation_entries')
    .select('*', { count: 'exact', head: true })
    .eq('entry_type', 'status_change')
    .ilike('content', '%Call Booked%')
    .gte('created_at', startOfMonth.toISOString())

  // Pipeline value — sum deal_value for open stages
  const openStageIds = stages?.filter(s => s.stage_type === 'open').map(s => s.id) || []
  const { data: openLeads } = await supabase
    .from('leads')
    .select('deal_value')
    .in('pipeline_stage_id', openStageIds)

  const pipelineValue = (openLeads || []).reduce((sum, l) => sum + (Number(l.deal_value) || 0), 0)

  // Leads added this week
  const { count: leadsThisWeek } = await supabase
    .from('leads')
    .select('*', { count: 'exact', head: true })
    .gte('created_at', startOfWeek.toISOString())

  // Pipeline summary
  const { data: allLeads } = await supabase
    .from('leads')
    .select('pipeline_stage_id, deal_value')

  const pipelineSummary = (stages || []).map(stage => {
    const stageLeads = (allLeads || []).filter(l => l.pipeline_stage_id === stage.id)
    return {
      stage_id: stage.id,
      name: stage.name,
      color: stage.color || '#6366f1',
      count: stageLeads.length,
      value: stageLeads.reduce((sum, l) => sum + (Number(l.deal_value) || 0), 0),
      position: stage.position,
    }
  })

  return {
    kpi: {
      booked_calls_week: bookedWeek || 0,
      booked_calls_month: bookedMonth || 0,
      pipeline_value: pipelineValue,
      leads_added_week: leadsThisWeek || 0,
    },
    pipeline_summary: pipelineSummary,
  }
}
