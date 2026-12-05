import { ArrowLeft, Ban, Check, ChevronDown, ChevronUp, Hand, Loader2, ShieldBan, Undo2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { useApplication, useApprove, useTake } from '@/api/hooks'
import type { ApplicationDetails, Message } from '@/api/types'
import { AuthImage } from '@/components/AuthImage'
import { type Decision, DecisionDialog } from '@/components/DecisionDialog'
import { ExpertSection } from '@/components/ExpertSection'
import { PaymentSection } from '@/components/PaymentSection'
import { PriceSection } from '@/components/PriceSection'
import { VisitSection } from '@/components/VisitSection'
import { SlaBadge } from '@/components/SlaBadge'
import { StatusBadge } from '@/components/StatusBadge'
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
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'

const APPLIER_SENDER = 1
const ADMIN_SENDER = 4

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm break-words">{children ?? '—'}</dd>
    </div>
  )
}

function Actions({ application }: { application: ApplicationDetails }) {
  const take = useTake(application.id)
  const approve = useApprove(application.id)
  const [decision, setDecision] = useState<Decision | null>(null)
  const [confirmApprove, setConfirmApprove] = useState(false)
  const can = (action: ApplicationDetails['actions'][number]) => application.actions.includes(action)

  async function run(mutation: { mutateAsync: () => Promise<unknown> }, success: string) {
    try {
      await mutation.mutateAsync()
      toast.success(success)
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  if (application.actions.length === 0) return null

  return (
    <div className="flex flex-wrap gap-2">
      {can('Take') && (
        <Button onClick={() => run(take, 'Müraciət sizə təyin olundu.')} disabled={take.isPending}>
          {take.isPending ? <Loader2 className="animate-spin" /> : <Hand />}
          Götür
        </Button>
      )}
      {can('Approve') && (
        <Button onClick={() => setConfirmApprove(true)}>
          <Check />
          Uyğundur
        </Button>
      )}
      {can('Return') && (
        <Button variant="outline" onClick={() => setDecision('Return')}>
          <Undo2 />
          Düzəlişə qaytar
        </Button>
      )}
      {can('Reject') && (
        <Button variant="outline" className="text-destructive" onClick={() => setDecision('Reject')}>
          <Ban />
          Rədd et
        </Button>
      )}
      {can('RejectNotSolvable') && (
        <Button variant="destructive" onClick={() => setDecision('NotSolvable')}>
          <Ban />
          Rədd et (həll olunmur)
        </Button>
      )}
      {can('RejectAndBlock') && (
        <Button variant="destructive" onClick={() => setDecision('RejectAndBlock')}>
          <ShieldBan />
          Rədd et və blokla
        </Button>
      )}

      <DecisionDialog applicationId={application.id} decision={decision} onClose={() => setDecision(null)} />

      <AlertDialog open={confirmApprove} onOpenChange={setConfirmApprove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Müraciət uyğundur?</AlertDialogTitle>
            <AlertDialogDescription>
              Müraciət "Göndərişə hazır" statusuna keçəcək, AI ekspert üçün çincə və ingiliscə şablon hazırlayacaq (bir neçə saniyə).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>İmtina</AlertDialogCancel>
            {/* Base UI's AlertDialogAction does not close the dialog itself. */}
            <AlertDialogAction
              disabled={approve.isPending}
              onClick={async () => {
                await run(approve, 'Müraciət təsdiqləndi, ekspert şablonu hazırlandı.')
                setConfirmApprove(false)
              }}
            >
              {approve.isPending && <Loader2 className="animate-spin" />}
              Təsdiqlə
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// The latest messages show where the conversation stands; earlier ones open on demand.
const VISIBLE_MESSAGES = 4

function Conversation({ messages }: { messages: Message[] }) {
  const [expanded, setExpanded] = useState(false)
  if (messages.length === 0) return <p className="text-sm text-muted-foreground">Yazışma yoxdur.</p>

  const hiddenCount = expanded ? 0 : Math.max(messages.length - VISIBLE_MESSAGES, 0)
  const visible = messages.slice(hiddenCount)

  return (
    <div className="grid gap-3">
      {hiddenCount > 0 && (
        <Button variant="outline" size="sm" className="w-fit justify-self-center" onClick={() => setExpanded(true)}>
          <ChevronUp />
          Əvvəlki {hiddenCount} mesajı göstər
        </Button>
      )}
      {expanded && messages.length > VISIBLE_MESSAGES && (
        <Button variant="ghost" size="sm" className="w-fit justify-self-center" onClick={() => setExpanded(false)}>
          <ChevronDown />
          Yığ
        </Button>
      )}
      {visible.map((message) => {
        const fromApplier = message.senderTypeId === APPLIER_SENDER
        return (
          <div key={message.id} className={cn('flex', fromApplier ? 'justify-start' : 'justify-end')}>
            <div
              className={cn(
                'max-w-[80%] rounded-lg px-3 py-2 text-sm',
                fromApplier ? 'bg-muted' : message.senderTypeId === ADMIN_SENDER ? 'bg-blue-50 ring-1 ring-blue-200' : 'bg-background ring-1 ring-border',
              )}
            >
              <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{message.senderName}</span>
                <span>{formatDateTime(message.date)}</span>
              </div>
              {message.text && <p className="whitespace-pre-wrap">{message.text}</p>}
              {message.fileId !== null && (
                <div className="mt-2">
                  <AuthImage fileId={message.fileId} alt="Müraciətçinin göndərdiyi şəkil" />
                </div>
              )}
              {message.originalText && (
                <p className="mt-2 border-t pt-1 text-xs text-muted-foreground">AZ mətn: {message.originalText}</p>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function History({ application }: { application: ApplicationDetails }) {
  return (
    <ol className="grid gap-3">
      {application.history.map((entry, index) => (
        <li key={index} className="grid gap-0.5 border-l-2 pl-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="outline">{entry.transition}</Badge>
            <span className="font-medium">{entry.transitionName}</span>
          </div>
          <div className="text-xs text-muted-foreground">
            {entry.fromStatusName ? `${entry.fromStatusName} → ` : ''}
            {entry.toStatusName} · {entry.adminName ?? entry.actorName} · {formatDateTime(entry.date)}
          </div>
          {entry.reason && <p className="text-sm">Səbəb: {entry.reason}</p>}
        </li>
      ))}
    </ol>
  )
}

export function ApplicationPage() {
  const id = Number(useParams().id)
  const { data: application, isPending, isError, error } = useApplication(id)

  if (isPending) return <Skeleton className="h-96 w-full" />
  if (isError) return <p className="text-destructive">{error.message}</p>

  const vehicle = [application.brand, application.model].filter(Boolean).join(' ')

  return (
    <div className="grid gap-4">
      <Link to="/" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Müraciətlər
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold">{application.number}</h1>
            <StatusBadge statusId={application.statusId} name={application.statusName} />
            <SlaBadge sla={application.sla} />
          </div>
          <p className="text-sm text-muted-foreground">
            {vehicle || 'Avtomobil göstərilməyib'} · Qeydiyyat: {formatDateTime(application.registerDate)} · İcraçı:{' '}
            {application.adminName ?? 'götürülməyib'}
            {application.closeReasonName && ` · Səbəb: ${application.closeReasonName}`}
          </p>
        </div>
        <Actions application={application} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="grid gap-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Problem</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <p className="whitespace-pre-wrap text-sm">{application.problemDescription ?? '—'}</p>
              <dl className="grid gap-3 sm:grid-cols-2">
                <Field label="Nə vaxtdan">{application.problemSince}</Field>
                <Field label="Hansı şəraitdə">{application.problemCondition}</Field>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Avtomobil</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 sm:grid-cols-3">
                <Field label="Ölkə / şəhər">{[application.countryName, application.cityName].filter(Boolean).join(', ') || null}</Field>
                <Field label="Nəqliyyat növü">{application.vehicleTypeName}</Field>
                <Field label="Marka / model">{vehicle || null}</Field>
                <Field label="Buraxılış ili">{application.productionYear}</Field>
                <Field label="Yanacaq">{application.fuelTypeName}</Field>
                <Field label="Mühərrik həcmi">{application.engineVolume !== null ? `${application.engineVolume.toFixed(1)} L` : null}</Field>
                <Field label="İstehsal bazarı">{application.productionMarket}</Field>
                <Field label="VIN">{application.vin}</Field>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Xəta kodu və bazar qiyməti</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <dl className="grid gap-3 sm:grid-cols-3">
                <Field label="Xəta kodu">{application.errorCode}</Field>
                <Field label="Diaqnostika müddəti">{application.diagnosticDays ? `${application.diagnosticDays} gün` : null}</Field>
                <Field label="Bazar qiyməti">
                  {application.marketPrice !== null ? `${application.marketPrice} ${application.marketPriceCurrency ?? ''}` : null}
                </Field>
              </dl>
              {application.errorCodeFileId !== null && <AuthImage fileId={application.errorCodeFileId} alt="Xəta kodunun şəkli" />}
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Müraciətçi</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3">
              <Field label="Telegram ID">{application.applier.telegramId}</Field>
              <Field label="Dil">{application.applier.languageName}</Field>
              <Field label="Status">
                {application.applier.blocked ? (
                  <span className="text-destructive">Bloklanıb{application.applier.blockReason && `: ${application.applier.blockReason}`}</span>
                ) : (
                  'Aktiv'
                )}
              </Field>
            </dl>
          </CardContent>
        </Card>
      </div>

      <ExpertSection application={application} />
      <PriceSection application={application} />
      <PaymentSection application={application} />
      <VisitSection application={application} />

      <Card>
        <CardContent>
          <Tabs defaultValue="messages">
            <TabsList>
              <TabsTrigger value="messages">Yazışma ({application.messages.length})</TabsTrigger>
              <TabsTrigger value="history">Status tarixçəsi ({application.history.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="messages" className="pt-4">
              <Conversation messages={application.messages} />
            </TabsContent>
            <TabsContent value="history" className="pt-4">
              <History application={application} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
