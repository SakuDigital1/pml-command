"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { getLead, updateLead, deleteLead } from "@/lib/services/leads"
import { getConversations, addConversationEntry } from "@/lib/services/conversations"
import { getTasksForLead, createTask } from "@/lib/services/tasks"
import { getStages } from "@/lib/services/pipeline"
import { Topbar } from "@/components/layout/Topbar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Flame, ArrowRightLeft, Trash2, Edit, Plus, Check,
  StickyNote, Mail, Phone, MessageSquare, Globe,
  Bot, MailOpen, ArrowLeft
} from "lucide-react"
import { toast } from "sonner"
import { formatDistanceToNow, format } from "date-fns"
import Link from "next/link"
import type { Lead, PipelineStage, ConversationEntry, Task, ConversationEntryType } from "@/lib/types/database"

const ENTRY_TYPE_OPTIONS: { value: ConversationEntryType; label: string; icon: React.ElementType }[] = [
  { value: "note", label: "Note", icon: StickyNote },
  { value: "email_sent", label: "Email Sent", icon: Mail },
  { value: "email_received", label: "Email Received", icon: MailOpen },
  { value: "linkedin_comment", label: "LinkedIn Comment", icon: Globe },
  { value: "linkedin_dm_sent", label: "LI DM Sent", icon: MessageSquare },
  { value: "linkedin_dm_received", label: "LI DM Received", icon: MessageSquare },
  { value: "call", label: "Call", icon: Phone },
  { value: "meeting", label: "Meeting", icon: Phone },
]

const TYPE_ICONS: Record<string, React.ElementType> = {
  note: StickyNote, email_sent: Mail, email_received: MailOpen,
  linkedin_comment: Globe, linkedin_dm_sent: MessageSquare,
  linkedin_dm_received: MessageSquare, call: Phone, meeting: Phone,
  status_change: ArrowRightLeft, system: Bot,
}

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [lead, setLead] = useState<(Lead & { pipeline_stage: PipelineStage }) | null>(null)
  const [conversations, setConversations] = useState<ConversationEntry[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [stages, setStages] = useState<PipelineStage[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)

  // New entry form
  const [entryType, setEntryType] = useState<ConversationEntryType>("note")
  const [entryContent, setEntryContent] = useState("")
  const [addingEntry, setAddingEntry] = useState(false)

  // New task form
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [taskTitle, setTaskTitle] = useState("")
  const [taskDueDate, setTaskDueDate] = useState(new Date().toISOString().split("T")[0])

  // Edit form
  const [editForm, setEditForm] = useState<Partial<Lead>>({})

  const loadData = useCallback(async () => {
    try {
      const supabase = createClient()
      const [leadData, convos, taskData, stageData] = await Promise.all([
        getLead(supabase, id),
        getConversations(supabase, id),
        getTasksForLead(supabase, id),
        getStages(supabase),
      ])
      setLead(leadData as Lead & { pipeline_stage: PipelineStage })
      setConversations(convos || [])
      setTasks(taskData || [])
      setStages(stageData || [])
      setEditForm(leadData || {})
    } catch (err) {
      console.error(err)
      toast.error("Failed to load lead")
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { loadData() }, [loadData])

  const handleStageChange = async (stageId: string) => {
    if (!lead) return
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const newStage = stages.find(s => s.id === stageId)
      const oldStage = lead.pipeline_stage

      await updateLead(supabase, lead.id, { pipeline_stage_id: stageId })
      await addConversationEntry(
        supabase, user.id, lead.id, "status_change",
        `Stage changed: ${oldStage?.name} → ${newStage?.name}`
      )

      // Auto-create call prep task when moving to Call Booked
      if (newStage?.name === "Call Booked") {
        await createTask(supabase, user.id, {
          title: `Prep for call with ${lead.name}`,
          due_date: new Date().toISOString().split("T")[0],
          lead_id: lead.id,
          task_type: "call_prep",
          priority: "high",
        })
        toast.success("Call prep task created")
      }

      toast.success(`Moved to ${newStage?.name}`)
      loadData()
    } catch {
      toast.error("Failed to change stage")
    }
  }

  const handleToggleHot = async () => {
    if (!lead) return
    try {
      const supabase = createClient()
      await updateLead(supabase, lead.id, { is_hot: !lead.is_hot })
      toast.success(lead.is_hot ? "Removed hot flag" : "Marked as hot")
      loadData()
    } catch {
      toast.error("Failed to update")
    }
  }

  const handleDelete = async () => {
    if (!lead || !confirm("Delete this lead? This cannot be undone.")) return
    try {
      const supabase = createClient()
      await deleteLead(supabase, lead.id)
      toast.success("Lead deleted")
      router.push("/leads")
    } catch {
      toast.error("Failed to delete")
    }
  }

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!entryContent.trim() || !lead) return
    setAddingEntry(true)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await addConversationEntry(supabase, user.id, lead.id, entryType, entryContent)

      // Update last_contacted_at for outbound types
      if (["email_sent", "linkedin_dm_sent", "call"].includes(entryType)) {
        await updateLead(supabase, lead.id, { last_contacted_at: new Date().toISOString() })
      }

      toast.success("Entry added")
      setEntryContent("")
      loadData()
    } catch {
      toast.error("Failed to add entry")
    } finally {
      setAddingEntry(false)
    }
  }

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!taskTitle.trim() || !lead) return
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await createTask(supabase, user.id, {
        title: taskTitle,
        due_date: taskDueDate,
        lead_id: lead.id,
        task_type: "follow_up",
        priority: "high",
      })
      toast.success("Task created")
      setTaskTitle("")
      setShowTaskForm(false)
      loadData()
    } catch {
      toast.error("Failed to create task")
    }
  }

  const handleSaveEdit = async () => {
    if (!lead) return
    try {
      const supabase = createClient()
      await updateLead(supabase, lead.id, {
        name: editForm.name,
        email: editForm.email,
        phone: editForm.phone,
        title: editForm.title,
        company_name: editForm.company_name,
        linkedin_url: editForm.linkedin_url,
        deal_value: editForm.deal_value,
        notes: editForm.notes,
        next_follow_up_at: editForm.next_follow_up_at,
      })
      toast.success("Lead updated")
      setEditing(false)
      loadData()
    } catch {
      toast.error("Failed to update")
    }
  }

  if (loading) {
    return (
      <>
        <Topbar title="Lead" />
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground animate-pulse">Loading...</p>
        </div>
      </>
    )
  }

  if (!lead) {
    return (
      <>
        <Topbar title="Lead" />
        <div className="p-6"><p className="text-muted-foreground">Lead not found.</p></div>
      </>
    )
  }

  return (
    <>
      <Topbar title={lead.name} />

      <div className="p-6 max-w-7xl space-y-6">
        {/* Back + Header */}
        <div className="flex items-center gap-3">
          <Link href="/leads">
            <Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4 mr-1" /> Leads</Button>
          </Link>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="text-2xl font-bold">{lead.name}</h2>
          {lead.is_hot && <Flame className="h-5 w-5 text-orange-500" />}
          <Badge variant="secondary">{lead.score} pts</Badge>
          <Badge
            variant="outline"
            style={{ borderColor: lead.pipeline_stage?.color || undefined, color: lead.pipeline_stage?.color || undefined }}
          >
            {lead.pipeline_stage?.name}
          </Badge>

          <div className="ml-auto flex items-center gap-2">
            {/* Stage change */}
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="outline" size="sm" />}
              >
                <ArrowRightLeft className="h-3.5 w-3.5 mr-1" /> Move Stage
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {stages.map((s) => (
                  <DropdownMenuItem
                    key={s.id}
                    onClick={() => handleStageChange(s.id)}
                    disabled={s.id === lead.pipeline_stage_id}
                  >
                    <span className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: s.color || "#6366f1" }} />
                    {s.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button variant="outline" size="sm" onClick={handleToggleHot}>
              <Flame className={`h-3.5 w-3.5 mr-1 ${lead.is_hot ? "text-orange-500" : ""}`} />
              {lead.is_hot ? "Unmark Hot" : "Mark Hot"}
            </Button>

            <Button variant="outline" size="sm" onClick={() => setEditing(!editing)}>
              <Edit className="h-3.5 w-3.5 mr-1" /> Edit
            </Button>

            <Button variant="destructive" size="sm" onClick={handleDelete}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Two column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Left: Timeline */}
          <div className="lg:col-span-3 space-y-4">
            {/* Add Entry */}
            <Card>
              <CardContent className="pt-4">
                <form onSubmit={handleAddEntry} className="space-y-3">
                  <div className="flex gap-2">
                    <Select value={entryType} onValueChange={(v) => v && setEntryType(v as ConversationEntryType)}>
                      <SelectTrigger className="w-44">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ENTRY_TYPE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button type="submit" size="sm" disabled={!entryContent.trim() || addingEntry}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add
                    </Button>
                  </div>
                  <Textarea
                    placeholder="Log an interaction..."
                    value={entryContent}
                    onChange={(e) => setEntryContent(e.target.value)}
                    rows={2}
                  />
                </form>
              </CardContent>
            </Card>

            {/* Timeline */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Timeline</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {conversations.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No activity yet.</p>
                ) : (
                  conversations.map((entry) => {
                    const Icon = TYPE_ICONS[entry.entry_type] || StickyNote
                    return (
                      <div key={entry.id} className="flex gap-3 py-2 border-b border-border/50 last:border-0">
                        <div className="mt-0.5">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-xs font-medium text-muted-foreground capitalize">
                              {entry.entry_type.replace(/_/g, " ")}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {format(new Date(entry.created_at), "MMM d, yyyy h:mm a")}
                            </span>
                          </div>
                          <p className="text-sm whitespace-pre-wrap">{entry.content}</p>
                        </div>
                      </div>
                    )
                  })
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right: Details + Tasks */}
          <div className="lg:col-span-2 space-y-4">
            {/* Lead Details */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {editing ? (
                  <div className="space-y-3">
                    <div><Label className="text-xs">Name</Label><Input value={editForm.name || ""} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} /></div>
                    <div><Label className="text-xs">Email</Label><Input value={editForm.email || ""} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} /></div>
                    <div><Label className="text-xs">Phone</Label><Input value={editForm.phone || ""} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} /></div>
                    <div><Label className="text-xs">Title</Label><Input value={editForm.title || ""} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} /></div>
                    <div><Label className="text-xs">Company</Label><Input value={editForm.company_name || ""} onChange={(e) => setEditForm({ ...editForm, company_name: e.target.value })} /></div>
                    <div><Label className="text-xs">LinkedIn URL</Label><Input value={editForm.linkedin_url || ""} onChange={(e) => setEditForm({ ...editForm, linkedin_url: e.target.value })} /></div>
                    <div><Label className="text-xs">Deal Value ($)</Label><Input type="number" value={editForm.deal_value || ""} onChange={(e) => setEditForm({ ...editForm, deal_value: Number(e.target.value) || null })} /></div>
                    <div><Label className="text-xs">Next Follow-Up</Label><Input type="datetime-local" value={editForm.next_follow_up_at?.slice(0, 16) || ""} onChange={(e) => setEditForm({ ...editForm, next_follow_up_at: e.target.value ? new Date(e.target.value).toISOString() : null })} /></div>
                    <div><Label className="text-xs">Notes</Label><Textarea value={editForm.notes || ""} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} rows={3} /></div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={handleSaveEdit}>Save</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <DetailRow label="Email" value={lead.email} />
                    <DetailRow label="Phone" value={lead.phone} />
                    <DetailRow label="Title" value={lead.title} />
                    <DetailRow label="Company" value={lead.company_name} />
                    <DetailRow label="LinkedIn" value={lead.linkedin_url} isLink />
                    <DetailRow label="Source" value={lead.source?.replace(/_/g, " ")} />
                    <DetailRow label="Deal Value" value={lead.deal_value ? `$${Number(lead.deal_value).toLocaleString()}` : null} />
                    <DetailRow
                      label="Follow-Up"
                      value={lead.next_follow_up_at ? format(new Date(lead.next_follow_up_at), "MMM d, yyyy h:mm a") : null}
                      highlight={lead.next_follow_up_at ? new Date(lead.next_follow_up_at) < new Date() : false}
                    />
                    <DetailRow
                      label="Last Contacted"
                      value={lead.last_contacted_at ? formatDistanceToNow(new Date(lead.last_contacted_at), { addSuffix: true }) : null}
                    />
                    {lead.notes && (
                      <div>
                        <span className="text-xs text-muted-foreground">Notes</span>
                        <p className="text-sm mt-0.5 whitespace-pre-wrap">{lead.notes}</p>
                      </div>
                    )}
                    {lead.tags && lead.tags.length > 0 && (
                      <div className="flex gap-1 flex-wrap">
                        {lead.tags.map((tag) => (
                          <Badge key={tag} variant="secondary" className="text-[10px]">{tag}</Badge>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            {/* Tasks */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center justify-between">
                  Tasks
                  <Button variant="ghost" size="sm" onClick={() => setShowTaskForm(!showTaskForm)}>
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {showTaskForm && (
                  <form onSubmit={handleAddTask} className="space-y-2 pb-3 border-b border-border">
                    <Input
                      placeholder="Task title..."
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      autoFocus
                    />
                    <div className="flex gap-2">
                      <Input
                        type="date"
                        value={taskDueDate}
                        onChange={(e) => setTaskDueDate(e.target.value)}
                        className="w-40"
                      />
                      <Button size="sm" type="submit" disabled={!taskTitle.trim()}>Add</Button>
                    </div>
                  </form>
                )}

                {tasks.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-3">No tasks.</p>
                ) : (
                  tasks.map((task) => (
                    <div key={task.id} className="flex items-center gap-2 py-1.5">
                      {task.status === "done" ? (
                        <Check className="h-3.5 w-3.5 text-green-500 shrink-0" />
                      ) : (
                        <div className="h-3.5 w-3.5 rounded border border-muted-foreground/30 shrink-0" />
                      )}
                      <span className={`text-sm flex-1 ${task.status === "done" ? "line-through text-muted-foreground" : ""}`}>
                        {task.title}
                      </span>
                      <span className="text-[10px] text-muted-foreground shrink-0">
                        {task.due_date}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </>
  )
}

function DetailRow({ label, value, isLink, highlight }: { label: string; value: string | null | undefined; isLink?: boolean; highlight?: boolean }) {
  if (!value) return null
  return (
    <div className="flex justify-between items-center">
      <span className="text-xs text-muted-foreground">{label}</span>
      {isLink ? (
        <a href={value} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-400 hover:underline truncate max-w-48">
          {value.replace(/^https?:\/\/(www\.)?/, "").slice(0, 40)}
        </a>
      ) : (
        <span className={`text-xs text-right truncate max-w-48 ${highlight ? "text-red-500 font-medium" : ""}`}>{value}</span>
      )}
    </div>
  )
}
