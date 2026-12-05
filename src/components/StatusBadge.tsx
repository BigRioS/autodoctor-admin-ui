import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

// Groups follow FRD 5: review, waiting for the applier, in progress, final.
const TONES: Record<number, string> = {
  3: 'bg-blue-100 text-blue-800',
  4: 'bg-violet-100 text-violet-800',
  5: 'bg-amber-100 text-amber-800',
  6: 'bg-violet-100 text-violet-800',
  13: 'bg-amber-100 text-amber-800',
  14: 'bg-emerald-100 text-emerald-800',
  15: 'bg-red-100 text-red-800',
}

export function StatusBadge({ statusId, name }: { statusId: number; name: string }) {
  return (
    <Badge variant="secondary" className={cn('font-medium', TONES[statusId] ?? 'bg-slate-100 text-slate-700')}>
      {name}
    </Badge>
  )
}
