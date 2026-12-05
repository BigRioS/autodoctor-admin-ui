import { Loader2, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useExperts, useSaveExpert } from '@/api/hooks'
import type { Expert } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

type Draft = { id?: number; name: string; wechatId: string; active: boolean }

/** FR-55: remote expert contacts; a passive expert is not offered when sending (AC-FR-55). */
export function ExpertsPage() {
  const experts = useExperts(false)
  const save = useSaveExpert()
  const [draft, setDraft] = useState<Draft | null>(null)

  async function submit() {
    if (!draft) return
    try {
      await save.mutateAsync(draft)
      toast.success(draft.id ? 'Ekspert yeniləndi.' : 'Ekspert əlavə olundu.')
      setDraft(null)
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  const edit = (expert: Expert) => setDraft({ id: expert.id, name: expert.name, wechatId: expert.wechatId, active: expert.active })

  return (
    <div className="grid gap-4">
      <div className="flex items-end justify-between">
        <h1 className="text-2xl font-semibold">Ekspertlər</h1>
        <Button onClick={() => setDraft({ name: '', wechatId: '', active: true })}>
          <Plus />
          Yeni ekspert
        </Button>
      </div>

      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ad</TableHead>
              <TableHead>WeChat ID</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {experts.isPending && (
              <TableRow><TableCell colSpan={4}><Skeleton className="h-5 w-full" /></TableCell></TableRow>
            )}
            {experts.data?.length === 0 && (
              <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">Ekspert yoxdur.</TableCell></TableRow>
            )}
            {experts.data?.map((expert) => (
              <TableRow key={expert.id}>
                <TableCell className="font-medium">{expert.name}</TableCell>
                <TableCell>{expert.wechatId}</TableCell>
                <TableCell>
                  <Badge variant="secondary" className={expert.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}>
                    {expert.active ? 'Aktiv' : 'Passiv'}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm" onClick={() => edit(expert)}>
                    <Pencil />
                    Dəyiş
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={draft !== null} onOpenChange={(open) => !open && setDraft(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{draft?.id ? 'Eksperti dəyiş' : 'Yeni ekspert'}</DialogTitle>
          </DialogHeader>
          {draft && (
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="expert-name">Ad</Label>
                <Input id="expert-name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="expert-wechat">WeChat ID</Label>
                <Input id="expert-wechat" value={draft.wechatId} onChange={(event) => setDraft({ ...draft, wechatId: event.target.value })} />
              </div>
              {draft.id && (
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={draft.active} onCheckedChange={(checked) => setDraft({ ...draft, active: checked })} />
                  Aktiv (passiv ekspert göndəriş üçün seçilmir)
                </label>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>İmtina</Button>
            <Button onClick={submit} disabled={!draft?.name.trim() || !draft?.wechatId.trim() || save.isPending}>
              {save.isPending && <Loader2 className="animate-spin" />}
              Yadda saxla
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
