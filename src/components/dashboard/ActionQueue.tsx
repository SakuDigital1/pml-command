"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Check, Clock, ArrowRight } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { completeTask, snoozeTask } from "@/lib/services/tasks"
import { toast } from "sonner"
import Link from "next/link"
import type { Task, Lead } from "@/lib/types/database"
import { formatDistanceToNow } from "date-fns"

type TaskWithLead = Task & { lead: Pick<Lead, "id" | "name" | "company_name"> | null }

const PRIORITY_COLORS: Record<string, string> = {
  urgent: "bg-red-500/10 text-red-500 border-red-500/20",
  high: "bg-amber-500/10 text-amber-500 border-amber-500/20",
  normal: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  low: "bg-muted text-muted-foreground border-border",
}

const TYPE_LABELS: Record<string, string> = {
  follow_up: "Follow Up",
  outbound: "Outbound",
  linkedin_reply: "LinkedIn",
  linkedin_dm: "DM",
  call_prep: "Call Prep",
  proposal: "Proposal",
  admin: "Admin",
  other: "Task",
}

interface ActionQueueProps {
  tasks: TaskWithLead[]
  onTaskUpdated?: () => void
}

export function ActionQueue({ tasks, onTaskUpdated }: ActionQueueProps) {
  const handleComplete = async (taskId: string) => {
    try {
      const supabase = createClient()
      await completeTask(supabase, taskId)
      toast.success("Task completed")
      onTaskUpdated?.()
    } catch {
      toast.error("Failed to complete task")
    }
  }

  const handleSnooze = async (taskId: string) => {
    try {
      const supabase = createClient()
      await snoozeTask(supabase, taskId)
      toast.success("Snoozed to tomorrow")
      onTaskUpdated?.()
    } catch {
      toast.error("Failed to snooze task")
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <ArrowRight className="h-4 w-4" />
          Today&apos;s Action Queue
          <Badge variant="secondary" className="ml-auto">{tasks.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        {tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            No tasks due today. Time for outbound!
          </p>
        ) : (
          tasks.slice(0, 15).map((task) => {
            const isOverdue = new Date(task.due_date) < new Date(new Date().toISOString().split("T")[0])
            return (
              <div
                key={task.id}
                className="flex items-center gap-3 py-2 px-2 rounded-md hover:bg-accent/50 group"
              >
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 shrink-0 opacity-50 group-hover:opacity-100"
                  onClick={() => handleComplete(task.id)}
                >
                  <Check className="h-3.5 w-3.5" />
                </Button>

                <Badge variant="outline" className={`text-[10px] shrink-0 ${PRIORITY_COLORS[task.priority]}`}>
                  {task.priority}
                </Badge>

                <span className="text-xs text-muted-foreground shrink-0">
                  {TYPE_LABELS[task.task_type] || task.task_type}
                </span>

                <span className="text-sm truncate flex-1">{task.title}</span>

                {task.lead && (
                  <Link
                    href={`/leads/${task.lead.id}`}
                    className="text-xs text-muted-foreground hover:text-foreground shrink-0"
                  >
                    {task.lead.name}
                  </Link>
                )}

                {isOverdue && (
                  <span className="text-xs text-red-500 shrink-0">
                    {formatDistanceToNow(new Date(task.due_date), { addSuffix: true })}
                  </span>
                )}

                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 shrink-0 opacity-0 group-hover:opacity-50"
                  onClick={() => handleSnooze(task.id)}
                  title="Snooze to tomorrow"
                >
                  <Clock className="h-3 w-3" />
                </Button>
              </div>
            )
          })
        )}
      </CardContent>
    </Card>
  )
}
