import { Languages, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useNotResolved, useReject, useRejectNotSolvable, useReturn, useTranslate } from '@/api/hooks'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export type Decision = 'Return' | 'Reject' | 'RejectAndBlock' | 'NotSolvable' | 'NotResolved'

const COPY: Record<Decision, { title: string; description: string; submit: string; done: string }> = {
  Return: {
    title: 'Düzəlişə qaytar',
    description: 'Müraciətçi səbəbi öz dilində alacaq, məlumatları düzəldib yenidən göndərəcək. SLA dayanır.',
    submit: 'Qaytar',
    done: 'Müraciət düzəlişə qaytarıldı.',
  },
  Reject: {
    title: 'Rədd et',
    description: 'Müraciət "Rədd edildi" statusuna keçir, müraciətçiyə səbəb göndərilir.',
    submit: 'Rədd et',
    done: 'Müraciət rədd edildi.',
  },
  NotSolvable: {
    title: 'Rədd et (həll olunmur)',
    description: 'Ekspert həll yolu görmür. Müraciət "Rədd edildi" statusuna keçir, müraciətçiyə səbəb göndərilir, SLA bitir.',
    submit: 'Rədd et',
    done: 'Müraciət rədd edildi.',
  },
  NotResolved: {
    title: 'Həll olunmadı',
    description: 'Problem sessiyada həll olunmadı. Ödəniş alınmayıbsa müraciət rədd edilir; alınıbsa refund gözlənilir.',
    submit: 'Təsdiqlə',
    done: 'Müraciət "Həll olunmadı" kimi bağlandı.',
  },
  RejectAndBlock: {
    title: 'Rədd et və blokla',
    description: 'Saxta, pornoqrafik və ya zarafat məzmunu üçündür.',
    submit: 'Rədd et və blokla',
    done: 'Müraciət rədd edildi, müraciətçi bloklandı.',
  },
}

/**
 * The admin writes the reason in Azerbaijani; AI translates it into the applier's language and the admin
 * reviews or edits the translation before sending (BRL-18, FR-53, FR-63).
 */
export function DecisionDialog({
  applicationId,
  decision,
  onClose,
}: {
  applicationId: number
  decision: Decision | null
  onClose: () => void
}) {
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [translation, setTranslation] = useState<{ languageName: string; translated: boolean }>()
  const translate = useTranslate(applicationId)
  const returnApplication = useReturn(applicationId)
  const reject = useReject(applicationId)
  const rejectNotSolvable = useRejectNotSolvable(applicationId)
  const notResolved = useNotResolved(applicationId)
  const submitting = returnApplication.isPending || reject.isPending || rejectNotSolvable.isPending || notResolved.isPending

  function reset() {
    setReason('')
    setMessage(null)
    setTranslation(undefined)
    translate.reset()
  }

  function close() {
    reset()
    onClose()
  }

  async function prepareMessage() {
    try {
      const result = await translate.mutateAsync(reason)
      setMessage(result.text)
      setTranslation({ languageName: result.languageName, translated: result.translated })
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  async function submit() {
    if (!decision || message === null) return
    try {
      if (decision === 'Return') await returnApplication.mutateAsync({ reason, message })
      else if (decision === 'NotSolvable') await rejectNotSolvable.mutateAsync({ reason, message })
      else if (decision === 'NotResolved') await notResolved.mutateAsync({ reason, message })
      else await reject.mutateAsync({ reason, message, block: decision === 'RejectAndBlock' })
      toast.success(COPY[decision].done)
      close()
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  if (!decision) return null
  const copy = COPY[decision]

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>

        {decision === 'RejectAndBlock' && (
          <Alert variant="destructive">
            <AlertDescription>Müraciətçi bloklanacaq və yeni müraciət yarada bilməyəcək.</AlertDescription>
          </Alert>
        )}

        <div className="grid gap-2">
          <Label htmlFor="reason">Səbəb (Azərbaycan dilində)</Label>
          <Textarea
            id="reason"
            rows={3}
            value={reason}
            disabled={message !== null}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Məs.: Xəta kodunun şəkli oxunmur, aydın şəkil göndərin."
          />
        </div>

        {message !== null && translation && (
          <div className="grid gap-2">
            <Label htmlFor="message">Müraciətçiyə gedəcək mətn ({translation.languageName})</Label>
            {!translation.translated && (
              <Alert>
                <AlertDescription>AI tərcüməsi alınmadı. Mətni müraciətçinin dilində özünüz yazın.</AlertDescription>
              </Alert>
            )}
            <Textarea id="message" rows={4} value={message} onChange={(event) => setMessage(event.target.value)} />
            <p className="text-xs text-muted-foreground">Mesajın sabit hissəsi (müraciət nömrəsi, "Səbəb:") avtomatik əlavə olunur.</p>
          </div>
        )}

        <DialogFooter>
          {message === null ? (
            <Button onClick={prepareMessage} disabled={!reason.trim() || translate.isPending}>
              {translate.isPending ? <Loader2 className="animate-spin" /> : <Languages />}
              Tərcümə et və bax
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => setMessage(null)} disabled={submitting}>
                Səbəbi dəyiş
              </Button>
              <Button
                variant={decision === 'Return' ? 'default' : 'destructive'}
                onClick={submit}
                disabled={!message.trim() || submitting}
              >
                {submitting && <Loader2 className="animate-spin" />}
                {copy.submit}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
