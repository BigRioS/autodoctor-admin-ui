import { Badge } from '@/components/ui/badge'
import type { SlaState } from '@/api/types'
import { formatDuration } from '@/lib/format'
import { cn } from '@/lib/utils'

const WARNING_MINUTES = 4 * 60

/** BRL-16: remaining time of the 24-hour SLA; paused in ST-05, red once overrun, finished after the first decision. */
export function SlaBadge({ sla }: { sla: SlaState }) {
  if (sla.ended) return <span className="text-sm text-muted-foreground">Cavablandırılıb</span>
  if (sla.remainingMinutes === null) return <span className="text-sm text-muted-foreground">—</span>

  const minutes = sla.remainingMinutes
  const [label, tone] = sla.paused
    ? [`Dayandırılıb · ${formatDuration(minutes)}`, 'bg-slate-100 text-slate-700']
    : minutes < 0
      ? [`Gecikir ${formatDuration(minutes)}`, 'bg-red-100 text-red-800']
      : [formatDuration(minutes), minutes < WARNING_MINUTES ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800']

  return (
    <Badge variant="secondary" className={cn('font-medium tabular-nums', tone)}>
      {label}
    </Badge>
  )
}
