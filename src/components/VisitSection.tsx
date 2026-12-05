import { CalendarCheck, CheckCircle2, Loader2, MapPin, XCircle } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { toast } from 'sonner'
import { useResolve, useScheduleVisit } from '@/api/hooks'
import type { ApplicationDetails } from '@/api/types'
import { DecisionDialog } from '@/components/DecisionDialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatDateTime, formatMoney } from '@/lib/format'

const SCHEDULING = 11
const RESOLVED = 14
const CURRENCIES = [
  { value: '1', label: 'AZN' },
  { value: '2', label: 'USD' },
]

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm">{children ?? '—'}</span>
    </div>
  )
}

/** FR-40: the time agreed with the applier by phone; a past time is not accepted. */
function ScheduleForm({ application }: { application: ApplicationDetails }) {
  const schedule = useScheduleVisit(application.id)
  const [value, setValue] = useState('')
  const future = value !== '' && new Date(value).getTime() > Date.now()

  async function submit() {
    try {
      await schedule.mutateAsync(new Date(value).toISOString())
      toast.success(`${application.abroad ? 'Sessiya' : 'Görüş'} vaxtı təyin olundu, müraciətçiyə təsdiq göndərildi.`)
      setValue('')
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="grid gap-1.5">
        <Label htmlFor="appointment" className="text-xs text-muted-foreground">
          {application.abroad ? 'Razılaşdırılmış onlayn sessiya vaxtı' : 'Razılaşdırılmış görüş vaxtı'}
        </Label>
        <Input id="appointment" type="datetime-local" value={value} onChange={(event) => setValue(event.target.value)} className="w-64" />
      </div>
      <Button disabled={!future || schedule.isPending} onClick={submit}>
        {schedule.isPending ? <Loader2 className="animate-spin" /> : <CalendarCheck />}
        Vaxtı təsdiqlə
      </Button>
      {value !== '' && !future && <span className="text-xs text-destructive">Vaxt gələcəkdə olmalıdır.</span>}
    </div>
  )
}

/** FR-46: in Azerbaijan the cash received on site is mandatory; a payment recorded earlier (abroad) is used as is. */
function ResolveDialog({ application, open, onClose }: { application: ApplicationDetails; open: boolean; onClose: () => void }) {
  const resolve = useResolve(application.id)
  const [amount, setAmount] = useState(application.priceOffer ? String(application.priceOffer.total) : '')
  const [currency, setCurrency] = useState<string | null>(application.priceOffer ? '2' : '1')
  const paid = application.payment !== null
  const valid = paid || (Number(amount) > 0 && currency !== null)

  async function submit() {
    try {
      await resolve.mutateAsync(paid ? { paidAmount: null, currencyId: null } : { paidAmount: Number(amount), currencyId: Number(currency) })
      toast.success('Müraciət "Həll olundu" kimi bağlandı.')
      onClose()
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Həll olundu</DialogTitle>
          <DialogDescription>
            Müraciətçiyə təşəkkür mesajı gedəcək, 3 gün sonra qiymətləndirmə sorğusu göndəriləcək.
          </DialogDescription>
        </DialogHeader>
        {paid ? (
          <p className="text-sm">
            Ödəniş artıq qeyd olunub: <b>{formatMoney(application.payment!.amount, application.payment!.currency)}</b> ({application.payment!.method}).
          </p>
        ) : (
          <div className="grid grid-cols-[1fr_8rem] gap-2">
            <div className="grid gap-1.5">
              <Label htmlFor="paid-amount">Ödənilən məbləğ *</Label>
              <Input id="paid-amount" type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Valyuta *</Label>
              <Select items={CURRENCIES} value={currency} onValueChange={(next) => setCurrency(next ? String(next) : null)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>İmtina</Button>
          <Button disabled={!valid || resolve.isPending} onClick={submit}>
            {resolve.isPending && <Loader2 className="animate-spin" />}
            Bağla
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function VisitSection({ application }: { application: ApplicationDetails }) {
  const [resolving, setResolving] = useState(false)
  const [notResolved, setNotResolved] = useState(false)
  const can = (action: ApplicationDetails['actions'][number]) => application.actions.includes(action)
  const hasLocation = application.latitude !== null && application.longitude !== null
  const relevant = application.statusId >= SCHEDULING || application.appointmentDate !== null || application.payment !== null
  if (!relevant || application.abroad && !application.appointmentDate && !can('ScheduleVisit')) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>{application.abroad ? 'Onlayn sessiya və nəticə' : 'Görüş və nəticə'}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-4">
          {!application.abroad && <Field label="Ünvan">
            {application.selfArrival
              ? 'Müraciətçi Bakıya özü gələcək'
              : hasLocation
                ? (
                  <a className="inline-flex items-center gap-1 text-blue-700 underline" target="_blank" rel="noreferrer"
                    href={`https://www.google.com/maps?q=${application.latitude},${application.longitude}`}>
                    <MapPin className="size-4" />
                    Xəritədə aç
                  </a>
                )
                : application.address}
          </Field>}
          <Field label={application.abroad ? 'Sessiya vaxtı' : 'Görüş vaxtı'}>{application.appointmentDate ? formatDateTime(application.appointmentDate) : null}</Field>
          <Field label="Ödəniş">
            {application.payment ? `${formatMoney(application.payment.amount, application.payment.currency)} · ${application.payment.method}` : null}
          </Field>
          {application.statusId === RESOLVED && (
            <Field label="Qiymətləndirmə">
              {application.rating
                ? `${'★'.repeat(application.rating)}${'☆'.repeat(5 - application.rating)} ${application.rating}/5 · ${formatDateTime(application.ratingDate)}`
                : 'Hələ yoxdur (sorğu həll olunandan 3 gün sonra gedir)'}
            </Field>
          )}
        </div>

        {can('ScheduleVisit') && <ScheduleForm application={application} />}

        {(can('Resolve') || can('NotResolved')) && (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setResolving(true)}>
              <CheckCircle2 />
              Həll olundu
            </Button>
            <Button variant="outline" className="text-destructive" onClick={() => setNotResolved(true)}>
              <XCircle />
              Həll olunmadı
            </Button>
          </div>
        )}

        {resolving && <ResolveDialog application={application} open onClose={() => setResolving(false)} />}
        <DecisionDialog applicationId={application.id} decision={notResolved ? 'NotResolved' : null} onClose={() => setNotResolved(false)} />
      </CardContent>
    </Card>
  )
}
