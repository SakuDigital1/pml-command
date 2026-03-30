import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

// Service-role client for webhook (no user session)
function getServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

/**
 * POST /api/webhooks/lead
 *
 * Accepts leads from external sources:
 * - Calendly (booking events)
 * - Website forms (contact/get-started)
 * - Typeform / other form tools
 * - Zapier / Make.com webhooks
 *
 * Required: name, source, user_id
 * Optional: email, phone, company_name, title, linkedin_url, notes, deal_value, tags
 *
 * Auth: Bearer token matching WEBHOOK_SECRET env var
 */
export async function POST(request: NextRequest) {
  // Verify webhook secret
  const authHeader = request.headers.get('authorization')
  const webhookSecret = process.env.WEBHOOK_SECRET

  if (webhookSecret && authHeader !== `Bearer ${webhookSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await request.json()

    // Normalize payload — support Calendly, generic form, and raw formats
    const lead = normalizePayload(body)

    if (!lead.name) {
      return NextResponse.json({ error: 'name is required' }, { status: 400 })
    }

    const supabase = getServiceClient()

    // Get the owner user_id — use provided or fall back to first user (solo founder)
    let userId = lead.user_id
    if (!userId) {
      const { data: users } = await supabase.auth.admin.listUsers({ perPage: 1 })
      userId = users?.users?.[0]?.id
      if (!userId) {
        return NextResponse.json({ error: 'No users found. Sign up first.' }, { status: 400 })
      }
    }

    // Get "New Lead" stage for this user
    const { data: stage } = await supabase
      .from('pipeline_stages')
      .select('id')
      .eq('user_id', userId)
      .eq('name', 'New Lead')
      .single()

    if (!stage) {
      return NextResponse.json({ error: 'Pipeline stages not set up' }, { status: 400 })
    }

    // Check for duplicate by email
    if (lead.email) {
      const { data: existing } = await supabase
        .from('leads')
        .select('id, name')
        .eq('user_id', userId)
        .eq('email', lead.email)
        .limit(1)

      if (existing && existing.length > 0) {
        // Add a note to existing lead instead of creating duplicate
        await supabase.from('conversation_entries').insert({
          user_id: userId,
          lead_id: existing[0].id,
          entry_type: 'system',
          content: `Webhook: duplicate submission from ${lead.source || 'unknown'}. Notes: ${lead.notes || 'none'}`,
        })
        return NextResponse.json({
          status: 'duplicate',
          lead_id: existing[0].id,
          message: `Lead "${existing[0].name}" already exists. Added note.`
        })
      }
    }

    // Create the lead
    const { data: newLead, error } = await supabase
      .from('leads')
      .insert({
        user_id: userId,
        name: lead.name,
        email: lead.email || null,
        phone: lead.phone || null,
        title: lead.title || null,
        company_name: lead.company_name || null,
        linkedin_url: lead.linkedin_url || null,
        source: lead.source || 'website',
        source_detail: lead.source_detail || 'webhook',
        pipeline_stage_id: stage.id,
        notes: lead.notes || null,
        deal_value: lead.deal_value || null,
        tags: lead.tags || [],
        next_follow_up_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // follow up tomorrow
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Auto-create "Make first contact" task
    await supabase.from('tasks').insert({
      user_id: userId,
      lead_id: newLead.id,
      title: `Follow up with ${lead.name}`,
      task_type: 'follow_up',
      priority: 'high',
      status: 'pending',
      due_date: new Date().toISOString().split('T')[0],
      notes: `New lead via webhook (${lead.source || 'website'})`,
    })

    // Log conversation entry
    await supabase.from('conversation_entries').insert({
      user_id: userId,
      lead_id: newLead.id,
      entry_type: 'system',
      content: `Lead created via webhook from ${lead.source_detail || lead.source || 'external source'}`,
    })

    return NextResponse.json({
      status: 'created',
      lead_id: newLead.id,
      message: `Lead "${lead.name}" created successfully`
    }, { status: 201 })

  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal error' }, { status: 500 })
  }
}

/**
 * Normalize various webhook payload formats into a standard lead object
 */
function normalizePayload(body: any) {
  // Calendly format
  if (body.event === 'invitee.created' && body.payload) {
    const p = body.payload
    return {
      name: p.name || p.invitee?.name || '',
      email: p.email || p.invitee?.email || '',
      phone: p.questions_and_answers?.find((q: any) => q.question?.toLowerCase().includes('phone'))?.answer || '',
      company_name: p.questions_and_answers?.find((q: any) => q.question?.toLowerCase().includes('company'))?.answer || '',
      source: 'website' as const,
      source_detail: `calendly:${p.event_type?.name || 'booking'}`,
      notes: `Booked: ${p.event_type?.name || 'call'}. Scheduled: ${p.scheduled_event?.start_time || 'TBD'}`,
      user_id: body.user_id,
    }
  }

  // Typeform format
  if (body.form_response) {
    const answers = body.form_response.answers || []
    return {
      name: answers.find((a: any) => a.field?.type === 'short_text')?.text || body.form_response.hidden?.name || '',
      email: answers.find((a: any) => a.type === 'email')?.email || body.form_response.hidden?.email || '',
      source: 'lead_magnet' as const,
      source_detail: `typeform:${body.form_response.form_id || 'form'}`,
      user_id: body.user_id,
    }
  }

  // Generic / raw format — pass through
  return {
    name: body.name || body.full_name || body.first_name ? `${body.first_name || ''} ${body.last_name || ''}`.trim() : '',
    email: body.email || '',
    phone: body.phone || body.phone_number || '',
    company_name: body.company_name || body.company || body.organization || '',
    title: body.title || body.job_title || '',
    linkedin_url: body.linkedin_url || body.linkedin || '',
    source: body.source || 'website',
    source_detail: body.source_detail || body.utm_source || 'webhook',
    notes: body.notes || body.message || '',
    deal_value: body.deal_value ? parseFloat(body.deal_value) : null,
    tags: body.tags || [],
    user_id: body.user_id,
  }
}
