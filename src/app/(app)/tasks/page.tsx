"use client"

import { useEffect, useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { getAllTasks, completeTask, snoozeTask, skipTask, createTask } from "@/lib/services/tasks"
import { Topbar } from "@/components/layout/Topbar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Check, Clock, X, Plus } from "lucide-react"
import { toast } from "sonner"
import Link from "next/link"
import type { Task, Lead } from "@/lib/types/database"

type TaskWithLead = Task & { lead: Pick<Lead, "id" | "name" | "company_name"> | null }

const PRIORITY_COLORS: Record<string, string> = {
  urgent: "bg-red-500/10 text-red-500 border-red-500/20",
  high: "bg-amber-500/10 text-amber-500 border-amber-500/20",
  normal: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  low: "bg-muted text-muted-foreground border-border",
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<TaskWithLead[]>([])
  const [filter, setFilter] = useState("pending")
  const [loading, setLoading] = useState(true)
  const [showNew, setShowNew] = useState(false)
  const [newTitle, setNewTitle] = useState("")
  const [newDate, setNewDate] = useState(new Date().toISOString().split("T")[0])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const supabase = createClient()
      const { data } = await getAllTasks(supabase, { status: filter !== "all" ? filter : undefined, limit: 200 })
      setTasks((data || []) as TaskWithLead[])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => { loadData() }, [loadData])

  const handleComplete = async (id: string) => {
    const supabase = createClient()
    await completeTask(supabase, id)
    toast.success("Done!")
    loadData()
  }

  const handleSnooze = async (id: string) => {
    const supabase = createClient()
    await snoozeTask(supabase, id)
    toast.success("Snoozed")
    loadData()
  }

  const handleSkip = async (id: string) => {
    const supabase = createClient()
    await skipTask(supabase, id)
    toast.success("Skipped")
    loadData()
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await createTask(supabase, user.id, { title: newTitle, due_date: newDate })
      toast.success("Task created")
      setNewTitle("")
      setShowNew(false)
      loadData()
    } catch {
      toast.error("Failed")
    }
  }

  const today = new Date().toISOString().split("T")[0]

  return (
    <>
      <Topbar title="Tasks" />

      <div className="p-6 max-w-4xl space-y-4">
        <div className="flex items-center gap-3">
          <Select value={filter} onValueChange={(v) => v && setFilter(v)}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="done">Done</SelectItem>
              <SelectItem value="skipped">Skipped</SelectItem>
              <SelectItem value="all">All</SelectItem>
            </SelectContent>
          </Select>

          <Button size="sm" onClick={() => setShowNew(!showNew)}>
            <Plus className="h-3.5 w-3.5 mr-1" /> New Task
          </Button>

          <span className="text-xs text-muted-foreground ml-auto">{tasks.length} tasks</span>
        </div>

        {showNew && (
          <Card>
            <CardContent className="pt-4">
              <form onSubmit={handleCreate} className="flex gap-2">
                <Input placeholder="Task title..." value={newTitle} onChange={(e) => setNewTitle(e.target.value)} autoFocus className="flex-1" />
                <Input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="w-40" />
                <Button type="submit" size="sm" disabled={!newTitle.trim()}>Add</Button>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="divide-y">
            {loading ? (
              <p className="text-muted-foreground text-center py-8 animate-pulse">Loading...</p>
            ) : tasks.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No tasks.</p>
            ) : (
              tasks.map((task) => {
                const isOverdue = task.status === "pending" && task.due_date < today
                return (
                  <div key={task.id} className="flex items-center gap-3 py-3 group">
                    {task.status === "pending" ? (
                      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => handleComplete(task.id)}>
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                    ) : (
                      <Check className={`h-4 w-4 shrink-0 ${task.status === "done" ? "text-green-500" : "text-muted-foreground"}`} />
                    )}

                    <Badge variant="outline" className={`text-[10px] shrink-0 ${PRIORITY_COLORS[task.priority]}`}>
                      {task.priority}
                    </Badge>

                    <span className={`text-sm flex-1 truncate ${task.status !== "pending" ? "line-through text-muted-foreground" : ""}`}>
                      {task.title}
                    </span>

                    {task.lead && (
                      <Link href={`/leads/${task.lead.id}`} className="text-xs text-muted-foreground hover:text-foreground shrink-0">
                        {task.lead.name}
                      </Link>
                    )}

                    <span className={`text-xs shrink-0 ${isOverdue ? "text-red-500 font-medium" : "text-muted-foreground"}`}>
                      {task.due_date}
                    </span>

                    {task.status === "pending" && (
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 shrink-0">
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleSnooze(task.id)} title="Snooze">
                          <Clock className="h-3 w-3" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleSkip(task.id)} title="Skip">
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
