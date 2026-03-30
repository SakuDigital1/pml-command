import type { SupabaseClient } from '@supabase/supabase-js'
import type { TaskPriority, TaskType } from '@/lib/types/database'

export interface CreateTaskInput {
  title: string
  due_date: string
  lead_id?: string
  task_type?: TaskType
  priority?: TaskPriority
  notes?: string
}

const PRIORITY_ORDER = { urgent: 0, high: 1, normal: 2, low: 3 }

export async function getTodayTasks(supabase: SupabaseClient<any>) {
  const today = new Date().toISOString().split('T')[0]
  const { data, error } = await supabase
    .from('tasks')
    .select('*, lead:leads(id, name, company_name)')
    .eq('status', 'pending')
    .lte('due_date', today)
    .order('due_date', { ascending: true })
  if (error) throw error

  // Sort by priority then date
  return (data || []).sort((a, b) => {
    const pa = PRIORITY_ORDER[a.priority as keyof typeof PRIORITY_ORDER] ?? 2
    const pb = PRIORITY_ORDER[b.priority as keyof typeof PRIORITY_ORDER] ?? 2
    if (pa !== pb) return pa - pb
    return a.due_date.localeCompare(b.due_date)
  })
}

export async function getAllTasks(
  supabase: SupabaseClient<any>,
  options?: { status?: string; limit?: number }
) {
  let query = supabase
    .from('tasks')
    .select('*, lead:leads(id, name, company_name)', { count: 'exact' })

  if (options?.status) query = query.eq('status', options.status)
  query = query.order('due_date', { ascending: true })
  if (options?.limit) query = query.limit(options.limit)

  const { data, error, count } = await query
  if (error) throw error
  return { data, count }
}

export async function getTasksForLead(supabase: SupabaseClient<any>, leadId: string) {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('lead_id', leadId)
    .order('due_date', { ascending: true })
  if (error) throw error
  return data
}

export async function createTask(supabase: SupabaseClient<any>, userId: string, input: CreateTaskInput) {
  const { data, error } = await supabase
    .from('tasks')
    .insert({
      ...input,
      user_id: userId,
      task_type: input.task_type || 'other',
      priority: input.priority || 'normal',
    })
    .select('*, lead:leads(id, name, company_name)')
    .single()
  if (error) throw error
  return data
}

export async function completeTask(supabase: SupabaseClient<any>, id: string) {
  const { data, error } = await supabase
    .from('tasks')
    .update({ status: 'done', completed_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function skipTask(supabase: SupabaseClient<any>, id: string) {
  const { data, error } = await supabase
    .from('tasks')
    .update({ status: 'skipped' })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function snoozeTask(supabase: SupabaseClient<any>, id: string, days = 1) {
  const newDate = new Date()
  newDate.setDate(newDate.getDate() + days)
  const { data, error } = await supabase
    .from('tasks')
    .update({ due_date: newDate.toISOString().split('T')[0] })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateTask(supabase: SupabaseClient<any>, id: string, updates: Record<string, unknown>) {
  const { data, error } = await supabase
    .from('tasks')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}
