import { Ban, CheckCircle2, CreditCard, Link2, Loader2, RotateCcw, Send } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { toast } from 'sonner'
import { useCancelPaymentLink, useRecordPayment, useRecordRefund, useSendPaymentLink } from '@/api/hooks'
import type { ApplicationDetails } from '@/api/types'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { formatDateTime, formatMoney } from '@/lib/format'

const AWAITING_PAYMENT = 10
const AWAITING_REFUND = 13
const AUTO_CLOSED = 17
const CURRENCIES = [
  { value: '2', label: 'USD' },
  { value: '1', label: 'AZN' },
]

/** Current local time for a datetime-local input. */
function nowLocal() {
  const now = new Date()
  now.setSeconds(0, 0)
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function isPast(value: string) {
  return value !== '' && new Date(value).getTime() <= Date.now() + 60_000
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

async function run(action: () => Promise<unknown>, success: string) {
  try {
    await action()
    toast.success(success)
    return true
  } catch (error) {
    toast.error((error as Error).message)
    return false
  }
}

/** FR-45: the link created in the provider; one active link at a time. */
function LinkForm({ application }: { application: ApplicationDetails }) {
  const send = useSendPaymentLink(application.id)
  const [url, setUrl] = useState('')
  const valid = /^https?:\/\/\S+$/i.test(url.trim())

  return (
    <div className="flex flex-wrap items-end gap-2">
      <Field label="Provayderdə yaradılmış ödəniş linki">
        <Input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://..." className="w-96" />
      </Field>
      <Button
        disabled={!valid || send.isPending}
        onClick={async () => (await run(() => send.mutateAsync(url.trim()), 'Link müraciətçiyə göndərildi.')) && setUrl('')}
      >
        {send.isPending ? <Loader2 className="animate-spin" /> : <Send />}
        Linki göndər
      </Button>
    </div>
  )
}

/** FR-73: recorded only after checking the provider; the transaction ID is mandatory. */
function PaymentForm({ application }: { application: ApplicationDetails }) {
  const record = useRecordPayment(application.id)
  const [amount, setAmount] = useState(application.priceOffer ? String(application.priceOffer.total) : '')
  const [currency, setCurrency] = useState<string | null>('2')
  const [date, setDate] = useState(nowLocal)
  const [transactionId, setTransactionId] = useState('')
  const valid = Number(amount) > 0 && currency !== null && isPast(date) && transactionId.trim() !== ''

  return (
    <div className="grid gap-3 rounded-md border p-3">
      <p className="text-sm font-medium">Ödənişi qeyd et</p>
      <div className="grid gap-2 sm:grid-cols-[8rem_7rem_13rem_1fr]">
        <Field label="Məbləğ *">
          <Input type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Field label="Valyuta *">
          <Select items={CURRENCIES} value={currency} onValueChange={(next) => setCurrency(next ? String(next) : null)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {CURRENCIES.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Ödəniş tarixi *">
          <Input type="datetime-local" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Field label="Provayderin əməliyyat ID-si *">
          <Input value={transactionId} onChange={(event) => setTransactionId(event.target.value)} />
        </Field>
      </div>
      {date !== '' && !isPast(date) && <span className="text-xs text-destructive">Ödəniş tarixi gələcəkdə ola bilməz.</span>}
      <div>
        <Button
          disabled={!valid || record.isPending}
          onClick={() => run(() => record.mutateAsync({
            amount: Number(amount),
            currencyId: Number(currency),
            paymentDate: new Date(date).toISOString(),
            transactionId: transactionId.trim(),
          }), 'Ödəniş qeyd olundu, müraciətçiyə təsdiq və əlaqə məlumatı göndərildi.')}
        >
          {record.isPending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
          Ödənişi təsdiqlə
        </Button>
      </div>
    </div>
  )
}

/** FR-75, FR-76: every attempt is recorded; the amount always equals the payment. */
function RefundForm({ application }: { application: ApplicationDetails }) {
  const record = useRecordRefund(application.id)
  const payment = application.payment!
  const [completed, setCompleted] = useState(true)
  const [date, setDate] = useState(nowLocal)
  const [transactionId, setTransactionId] = useState('')
  const [failReason, setFailReason] = useState('')
  const valid = isPast(date) && (completed ? transactionId.trim() !== '' : failReason.trim() !== '')

  async function submit() {
    const ok = await run(() => record.mutateAsync({
      completed,
      amount: payment.amount,
      refundDate: new Date(date).toISOString(),
      transactionId: transactionId.trim() || null,
      failReason: completed ? null : failReason.trim(),
    }), completed ? 'Refund tamamlandı, müraciət bağlandı.' : 'Uğursuz cəhd qeyd olundu.')
    if (ok) {
      setTransactionId('')
      setFailReason('')
    }
  }

  return (
    <div className="grid gap-3 rounded-md border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-2 text-sm font-medium">Refund cəhdini qeyd et</p>
        <Button size="sm" variant={completed ? 'default' : 'outline'} onClick={() => setCompleted(true)}>Tamamlandı</Button>
        <Button size="sm" variant={completed ? 'outline' : 'default'} onClick={() => setCompleted(false)}>Uğursuz</Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-[10rem_13rem_1fr]">
        <Field label="Məbləğ">
          <Input value={formatMoney(payment.amount, payment.currency)} disabled />
        </Field>
        <Field label="Tarix *">
          <Input type="datetime-local" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Field label={completed ? 'Provayderin əməliyyat ID-si *' : 'Əməliyyat ID-si'}>
          <Input value={transactionId} onChange={(event) => setTransactionId(event.target.value)} />
        </Field>
      </div>
      {!completed && (
        <Field label="Uğursuzluq səbəbi *">
          <Textarea rows={2} value={failReason} onChange={(event) => setFailReason(event.target.value)} />
        </Field>
      )}
      <div>
        <Button disabled={!valid || record.isPending} onClick={submit}>
          {record.isPending ? <Loader2 className="animate-spin" /> : <RotateCcw />}
          {completed ? 'Refundu tamamla' : 'Uğursuz cəhdi qeyd et'}
        </Button>
      </div>
    </div>
  )
}

/** Abroad (BRD 4): payment link, payment check, and the refund when a paid application does not end as resolved. */
export function PaymentSection({ application }: { application: ApplicationDetails }) {
  const cancel = useCancelPaymentLink(application.id)
  const [cancelling, setCancelling] = useState<number | null>(null)
  const can = (action: ApplicationDetails['actions'][number]) => application.actions.includes(action)
  const links = application.paymentLinks
  const activeLink = links.find((link) => link.cancelDate === null)
  const offer = application.priceOffer
  if (!application.abroad || (application.statusId < AWAITING_PAYMENT && links.length === 0)) return null
  const refundStage = application.statusId === AWAITING_REFUND || application.refunds.length > 0

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="size-5" />
          Ödəniş
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-6 text-sm">
          {offer && (
            <span>
              Razılaşdırılmış məbləğ: <b>{formatMoney(offer.total)}</b>
              <span className="text-muted-foreground"> ({formatMoney(offer.totalAzn, 'AZN')})</span>
            </span>
          )}
          {application.payment && (
            <span>
              Ödənilib: <b>{formatMoney(application.payment.amount, application.payment.currency)}</b>
              <span className="text-muted-foreground">
                {' '}· {formatDateTime(application.payment.paymentDate)} · ID {application.payment.transactionId}
              </span>
            </span>
          )}
        </div>

        {links.length > 0 && (
          <div className="grid gap-2">
            {links.map((link) => (
              <div key={link.id} className="flex flex-wrap items-center gap-2 text-sm">
                <Link2 className="size-4 text-muted-foreground" />
                <a href={link.url} target="_blank" rel="noreferrer" className={link.cancelDate ? 'text-muted-foreground line-through' : 'text-blue-700 underline'}>
                  {link.url}
                </a>
                <span className="text-muted-foreground">{formatDateTime(link.sentDate)}</span>
                {link.cancelDate
                  ? <Badge variant="outline">Ləğv edildi · {formatDateTime(link.cancelDate)}</Badge>
                  : application.payment
                    ? <Badge variant="secondary">Ödənilib</Badge>
                    : application.statusId === AUTO_CLOSED
                      ? <Badge variant="destructive">Vaxtı keçib · provayderdə ləğv edin</Badge>
                      : <Badge>Aktiv</Badge>}
                {!link.cancelDate && can('SendPaymentLink') && (
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setCancelling(link.id)}>
                    <Ban />
                    Provayderdə ləğv edildi
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        {can('SendPaymentLink') && !activeLink && <LinkForm application={application} />}
        {can('RecordPayment') && activeLink && <PaymentForm application={application} />}

        {refundStage && (
          <>
            <Separator />
            <div className="grid gap-2 text-sm">
              <p>
                <b>Refund</b>
                {application.targetStatusName && (
                  <span className="text-muted-foreground"> · tamamlandıqda müraciət “{application.targetStatusName}” statusuna keçəcək</span>
                )}
              </p>
              {application.refunds.map((refund, index) => (
                <div key={index} className="flex flex-wrap items-center gap-2">
                  <Badge variant={refund.completed ? 'secondary' : 'destructive'}>{refund.resultName}</Badge>
                  <span>{formatMoney(refund.amount, application.payment?.currency)}</span>
                  <span className="text-muted-foreground">{formatDateTime(refund.refundDate)}</span>
                  {refund.transactionId && <span className="text-muted-foreground">ID {refund.transactionId}</span>}
                  {refund.failReason && <span>— {refund.failReason}</span>}
                </div>
              ))}
            </div>
            {can('RecordRefund') && application.payment && <RefundForm application={application} />}
          </>
        )}

        <AlertDialog open={cancelling !== null} onOpenChange={(open) => !open && setCancelling(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Link ləğv edilsin?</AlertDialogTitle>
              <AlertDialogDescription>
                Linki əvvəlcə provayderdə ləğv edin. Burada qeyd edildikdən sonra ödəniş taymeri dayanır və yeni link göndərmək mümkün olur.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>İmtina</AlertDialogCancel>
              <AlertDialogAction
                disabled={cancel.isPending}
                onClick={async () => {
                  const linkId = cancelling!
                  setCancelling(null)
                  await run(() => cancel.mutateAsync(linkId), 'Link ləğv edilmiş kimi qeyd olundu.')
                }}
              >
                Ləğv edildi
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  )
}
