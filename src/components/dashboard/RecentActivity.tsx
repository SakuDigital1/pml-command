"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Activity, Mail, MessageSquare, Phone, StickyNote, ArrowRightLeft, Bot, Globe, MailOpen } from "lucide-react"
import Link from "next/link"
import type { ConversationEntry, Lead } from "@/lib/types/database"
import { formatDistanceToNow } from "date-fns"

type EntryWithLead = ConversationEntry & { lead: Pick<Lead, "id" | "name" | "company_name"> | null }

const TYPE_ICONS: Record<string, React.ElementType> = {
  note: StickyNote,
  email_sent: Mail,
  email_received: MailOpen,
  linkedin_comment: Globe,
  linkedin_dm_sent: MessageSquare,
  linkedin_dm_received: MessageSquare,
  call: Phone,
  meeting: Phone,
  status_change: ArrowRightLeft,
  system: Bot,
}

interface RecentActivityProps {
  entries: EntryWithLead[]
}

export function RecentActivity({ entries }: RecentActivityProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Activity className="h-4 w-4" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            No activity yet. Start capturing leads!
          </p>
        ) : (
          entries.map((entry) => {
            const Icon = TYPE_ICONS[entry.entry_type] || StickyNote
            return (
              <div key={entry.id} className="flex items-center gap-3 py-1.5 px-2">
                <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                {entry.lead ? (
                  <Link
                    href={`/leads/${entry.lead.id}`}
                    className="text-xs font-medium hover:underline shrink-0"
                  >
                    {entry.lead.name}
                  </Link>
                ) : (
                  <span className="text-xs font-medium shrink-0">Unknown</span>
                )}
                <span className="text-xs text-muted-foreground truncate flex-1">
                  {entry.content}
                </span>
                <span className="text-[10px] text-muted-foreground shrink-0">
                  {formatDistanceToNow(new Date(entry.created_at), { addSuffix: true })}
                </span>
              </div>
            )
          })
        )}
      </CardContent>
    </Card>
  )
}
