"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Kanban } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

interface StageData {
  stage_id: string
  name: string
  color: string
  count: number
  value: number
  position: number
}

interface PipelineSnapshotProps {
  stages: StageData[]
}

export function PipelineSnapshot({ stages }: PipelineSnapshotProps) {
  const maxCount = Math.max(...stages.map((s) => s.count), 1)
  const openStages = stages.filter((s) => s.position <= 7) // open stages only

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Kanban className="h-4 w-4" />
          Pipeline
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {openStages.map((stage) => (
          <Tooltip key={stage.stage_id}>
            <TooltipTrigger>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground w-28 truncate shrink-0">
                  {stage.name}
                </span>
                <div className="flex-1 h-5 bg-accent/50 rounded-sm overflow-hidden">
                  <div
                    className="h-full rounded-sm flex items-center px-2 transition-all"
                    style={{
                      width: `${Math.max((stage.count / maxCount) * 100, stage.count > 0 ? 8 : 0)}%`,
                      backgroundColor: stage.color + "33",
                      borderLeft: stage.count > 0 ? `3px solid ${stage.color}` : "none",
                    }}
                  >
                    {stage.count > 0 && (
                      <span className="text-[10px] font-medium" style={{ color: stage.color }}>
                        {stage.count}
                      </span>
                    )}
                  </div>
                </div>
                <span className="text-xs text-muted-foreground w-16 text-right shrink-0">
                  ${stage.value.toLocaleString()}
                </span>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              {stage.name}: {stage.count} leads, ${stage.value.toLocaleString()} value
            </TooltipContent>
          </Tooltip>
        ))}
      </CardContent>
    </Card>
  )
}
