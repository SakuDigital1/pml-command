"use client"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { LeadSource } from "@/lib/types/database"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"

const SOURCES: { value: LeadSource; label: string }[] = [
  { value: "linkedin_comment", label: "LinkedIn Comment" },
  { value: "linkedin_dm", label: "LinkedIn DM" },
  { value: "linkedin_post", label: "LinkedIn Post" },
  { value: "outbound_email", label: "Outbound Email" },
  { value: "inbound_email", label: "Inbound Email" },
  { value: "referral", label: "Referral" },
  { value: "lead_magnet", label: "Lead Magnet" },
  { value: "landing_page", label: "Landing Page" },
  { value: "website", label: "Website" },
  { value: "cold_call", label: "Cold Call" },
  { value: "event", label: "Event" },
  { value: "other", label: "Other" },
]

interface QuickCaptureProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onLeadCreated?: () => void
}

export function QuickCapture({ open, onOpenChange, onLeadCreated }: QuickCaptureProps) {
  const [name, setName] = useState("")
  const [source, setSource] = useState<LeadSource>("linkedin_comment")
  const [companyName, setCompanyName] = useState("")
  const [notes, setNotes] = useState("")
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      // Get "New Lead" stage
      const { data: stages } = await supabase
        .from("pipeline_stages")
        .select("id")
        .eq("name", "New Lead")
        .single()

      if (!stages) throw new Error("Pipeline stages not set up")

      // Create lead
      const { data: lead, error } = await supabase
        .from("leads")
        .insert({
          user_id: user.id,
          name,
          source,
          company_name: companyName || null,
          notes: notes || null,
          pipeline_stage_id: stages.id,
        })
        .select()
        .single()

      if (error) throw error

      // Auto-create first contact task
      const today = new Date().toISOString().split("T")[0]
      await supabase.from("tasks").insert({
        user_id: user.id,
        lead_id: lead.id,
        title: `Make first contact with ${name}`,
        task_type: "outbound",
        priority: "high",
        due_date: today,
      })

      // Log system entry
      await supabase.from("conversation_entries").insert({
        user_id: user.id,
        lead_id: lead.id,
        entry_type: "system",
        content: `Lead created from ${source.replace(/_/g, " ")}`,
      })

      toast.success(`Lead "${name}" captured`)
      setName("")
      setSource("linkedin_comment")
      setCompanyName("")
      setNotes("")
      onOpenChange(false)
      onLeadCreated?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create lead")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Quick Capture</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="qc-name">Name *</Label>
            <Input
              id="qc-name"
              placeholder="Lead name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label>Source</Label>
            <Select value={source} onValueChange={(v) => v && setSource(v as LeadSource)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SOURCES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="qc-company">Company</Label>
            <Input
              id="qc-company"
              placeholder="Company name"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="qc-notes">Notes</Label>
            <Textarea
              id="qc-notes"
              placeholder="Quick context..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading || !name.trim()}>
            {loading ? "Capturing..." : "Capture Lead"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
