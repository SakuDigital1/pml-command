export type LeadSource =
  | 'linkedin_comment' | 'linkedin_dm' | 'linkedin_post'
  | 'outbound_email' | 'inbound_email' | 'referral'
  | 'lead_magnet' | 'landing_page' | 'website'
  | 'cold_call' | 'event' | 'other'

export type PipelineStageType = 'open' | 'won' | 'lost' | 'nurture'

export type TaskPriority = 'urgent' | 'high' | 'normal' | 'low'
export type TaskStatus = 'pending' | 'done' | 'skipped'
export type TaskType =
  | 'follow_up' | 'outbound' | 'linkedin_reply' | 'linkedin_dm'
  | 'call_prep' | 'proposal' | 'admin' | 'other'

export type ConversationEntryType =
  | 'note' | 'email_sent' | 'email_received'
  | 'linkedin_comment' | 'linkedin_dm_sent' | 'linkedin_dm_received'
  | 'call' | 'meeting' | 'status_change' | 'system'

export type CampaignType = 'outbound' | 'linkedin_content' | 'lead_magnet' | 'landing_page' | 'other'
export type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed'

export type LinkedInCommentStatus = 'unread' | 'read' | 'replied' | 'flagged_as_lead' | 'ignored'

export interface Company {
  id: string
  user_id: string
  team_id: string | null
  name: string
  website: string | null
  industry: string | null
  size: string | null
  linkedin_url: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface PipelineStage {
  id: string
  user_id: string
  name: string
  position: number
  stage_type: PipelineStageType
  description: string | null
  color: string | null
  created_at: string
}

export interface Lead {
  id: string
  user_id: string
  team_id: string | null
  name: string
  email: string | null
  phone: string | null
  title: string | null
  company_id: string | null
  company_name: string | null
  linkedin_url: string | null
  source: LeadSource
  source_detail: string | null
  pipeline_stage_id: string
  score: number
  tags: string[]
  deal_value: number | null
  last_contacted_at: string | null
  next_follow_up_at: string | null
  notes: string | null
  is_hot: boolean
  lost_reason: string | null
  created_at: string
  updated_at: string
  // Joined
  pipeline_stage?: PipelineStage
  company?: Company
}

export interface Task {
  id: string
  user_id: string
  lead_id: string | null
  title: string
  task_type: TaskType
  priority: TaskPriority
  status: TaskStatus
  due_date: string
  notes: string | null
  completed_at: string | null
  created_at: string
  updated_at: string
  // Joined
  lead?: Pick<Lead, 'id' | 'name' | 'company_name'>
}

export interface ConversationEntry {
  id: string
  user_id: string
  lead_id: string
  entry_type: ConversationEntryType
  content: string
  metadata: Record<string, unknown>
  created_at: string
}

export interface Campaign {
  id: string
  user_id: string
  name: string
  campaign_type: CampaignType
  status: CampaignStatus
  description: string | null
  message_angle: string | null
  target_audience: string | null
  start_date: string | null
  end_date: string | null
  metrics: Record<string, number>
  created_at: string
  updated_at: string
}

export interface LinkedInPost {
  id: string
  user_id: string
  post_date: string
  post_url: string | null
  content_summary: string
  topic: string | null
  hook: string | null
  impressions: number
  likes: number
  comments_count: number
  shares: number
  leads_generated: number
  tags: string[]
  notes: string | null
  created_at: string
  updated_at: string
}

export interface LinkedInComment {
  id: string
  user_id: string
  linkedin_post_id: string
  commenter_name: string
  commenter_linkedin_url: string | null
  commenter_title: string | null
  commenter_company: string | null
  comment_text: string
  status: LinkedInCommentStatus
  is_high_intent: boolean
  intent_score: number
  lead_id: string | null
  reply_text: string | null
  replied_at: string | null
  created_at: string
  updated_at: string
  // Joined
  linkedin_post?: LinkedInPost
}

export interface KpiSnapshot {
  id: string
  user_id: string
  snapshot_date: string
  period_type: string
  metrics: Record<string, number | Record<string, number>>
  created_at: string
}

// Supabase Database type for client generics
export interface Database {
  public: {
    Tables: {
      companies: { Row: Company; Insert: Partial<Company> & Pick<Company, 'name' | 'user_id'>; Update: Partial<Company> }
      pipeline_stages: { Row: PipelineStage; Insert: Partial<PipelineStage> & Pick<PipelineStage, 'name' | 'position' | 'user_id'>; Update: Partial<PipelineStage> }
      leads: { Row: Lead; Insert: Partial<Lead> & Pick<Lead, 'name' | 'source' | 'pipeline_stage_id' | 'user_id'>; Update: Partial<Lead> }
      tasks: { Row: Task; Insert: Partial<Task> & Pick<Task, 'title' | 'due_date' | 'user_id'>; Update: Partial<Task> }
      conversation_entries: { Row: ConversationEntry; Insert: Partial<ConversationEntry> & Pick<ConversationEntry, 'lead_id' | 'entry_type' | 'content' | 'user_id'>; Update: Partial<ConversationEntry> }
      campaigns: { Row: Campaign; Insert: Partial<Campaign> & Pick<Campaign, 'name' | 'campaign_type' | 'user_id'>; Update: Partial<Campaign> }
      campaign_leads: { Row: { campaign_id: string; lead_id: string; added_at: string }; Insert: { campaign_id: string; lead_id: string }; Update: never }
      linkedin_posts: { Row: LinkedInPost; Insert: Partial<LinkedInPost> & Pick<LinkedInPost, 'post_date' | 'content_summary' | 'user_id'>; Update: Partial<LinkedInPost> }
      linkedin_comments: { Row: LinkedInComment; Insert: Partial<LinkedInComment> & Pick<LinkedInComment, 'linkedin_post_id' | 'commenter_name' | 'comment_text' | 'user_id'>; Update: Partial<LinkedInComment> }
      kpi_snapshots: { Row: KpiSnapshot; Insert: Partial<KpiSnapshot> & Pick<KpiSnapshot, 'snapshot_date' | 'period_type' | 'metrics' | 'user_id'>; Update: Partial<KpiSnapshot> }
    }
  }
}
