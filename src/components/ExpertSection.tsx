import { Copy, Languages, Loader2, Save, Send } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useExperts, useSaveExpertResponse, useSendToExpert, useTranslateExpertResponse, useUpdateExpertTemplate } from '@/api/hooks'
import type { ApplicationDetails, ExpertRequest } from '@/api/types'
import { AuthImage } from '@/components/AuthImage'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { formatDateTime, formatElapsed } from '@/lib/format'
import { cn } from '@/lib/utils'

const AT_EXPERT = 6

async function attempt(action: () => Promise<unknown>, success: string) {
  try {
    await action()
    toast.success(success)
    return true
  } catch (error) {
    toast.error((error as Error).message)
    return false
  }
}

/** FR-28 / FR-29 / FR-63: the AI brief, editable by the admin and copied into WeChat by hand. */
function Template({ application, request }: { application: ApplicationDetails; request: ExpertRequest }) {
  const editable = application.actions.includes('EditExpertTemplate')
  const [language, setLanguage] = useState('zh')
  const [zh, setZh] = useState(request.templateZh ?? '')
  const [en, setEn] = useState(request.templateEn ?? '')
  const update = useUpdateExpertTemplate(application.id)
  const dirty = zh !== (request.templateZh ?? '') || en !== (request.templateEn ?? '')

  async function copy() {
    await navigator.clipboard.writeText(language === 'zh' ? zh : en)
    toast.success(language === 'zh' ? 'Çincə mətn kopyalandı.' : 'İngiliscə mətn kopyalandı.')
  }

  return (
    <div className="grid gap-3">
      {!request.templateZh && (
        <Alert>
          <AlertDescription>AI tərcüməsi alınmadı. Çincə mətni özünüz yazın və yadda saxlayın.</AlertDescription>
        </Alert>
      )}
      <Tabs value={language} onValueChange={(value) => setLanguage(String(value))}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="zh">Çincə (ZH)</TabsTrigger>
            <TabsTrigger value="en">İngiliscə (EN)</TabsTrigger>
          </TabsList>
          <div className="flex gap-2">
            {editable && dirty && (
              <Button size="sm" variant="outline" disabled={update.isPending}
                onClick={() => attempt(() => update.mutateAsync({ templateEn: en, templateZh: zh }), 'Şablon yadda saxlanıldı.')}>
                {update.isPending ? <Loader2 className="animate-spin" /> : <Save />}
                Yadda saxla
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={copy} disabled={!(language === 'zh' ? zh : en)}>
              <Copy />
              Kopyala
            </Button>
          </div>
        </div>
        <TabsContent value="zh" className="pt-2">
          <Textarea rows={10} value={zh} readOnly={!editable} onChange={(event) => setZh(event.target.value)} className="font-mono text-sm" />
        </TabsContent>
        <TabsContent value="en" className="pt-2">
          <Textarea rows={10} value={en} readOnly={!editable} onChange={(event) => setEn(event.target.value)} className="font-mono text-sm" />
        </TabsContent>
      </Tabs>
      {dirty && editable && <p className="text-xs text-amber-700">Dəyişiklikləri göndərməzdən əvvəl yadda saxlayın.</p>}
      {application.errorCodeFileId !== null && (
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">Xəta kodunun şəklini də WeChat-da ekspertə göndərin:</p>
          <AuthImage fileId={application.errorCodeFileId} alt="Xəta kodunun şəkli" />
        </div>
      )}
    </div>
  )
}

/** FR-29 / FR-77: the admin sends in WeChat, then records the sending here; a resend is kept in the history too. */
function Sending({ application, request }: { application: ApplicationDetails; request: ExpertRequest }) {
  const experts = useExperts(true)
  const send = useSendToExpert(application.id)
  const [expertId, setExpertId] = useState<string | null>(null)
  const resend = application.statusId === AT_EXPERT
  const items = (experts.data ?? []).map((expert) => ({ value: String(expert.id), label: `${expert.name} (${expert.wechatId})` }))

  return (
    <div className="grid gap-3">
      {application.actions.includes('SendToExpert') && (
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid min-w-64 gap-1.5">
            <Label className="text-xs text-muted-foreground">Ekspert</Label>
            <Select items={items} value={expertId} onValueChange={(value) => setExpertId(value ? String(value) : null)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={items.length ? 'Ekspert seçin' : 'Aktiv ekspert yoxdur'} />
              </SelectTrigger>
              <SelectContent>
                {items.map((item) => (
                  <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button disabled={!expertId || send.isPending || !request.templateZh}
            onClick={async () => {
              if (await attempt(() => send.mutateAsync(Number(expertId)), resend ? 'Təkrar göndəriş qeyd olundu.' : 'Göndəriş qeyd olundu.'))
                setExpertId(null)
            }}>
            {send.isPending ? <Loader2 className="animate-spin" /> : <Send />}
            {resend ? 'Yenidən göndərildi' : 'Göndərildi'}
          </Button>
        </div>
      )}

      {request.sendings.length > 0 && (
        <ul className="grid gap-1 text-sm">
          {request.sendings.map((sending) => (
            <li key={sending.id} className="flex flex-wrap gap-x-2 text-muted-foreground">
              <span className="font-medium text-foreground">{sending.expertName}</span>
              <span>({sending.expertWechatId})</span>
              <span>· {formatDateTime(sending.date)} · {sending.adminName}</span>
              {sending.id === request.responseSendingId && <Badge variant="secondary">Cavab bu göndərişdən</Badge>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function YesNo({ label, value, onChange, disabled }: { label: string; value: boolean | null; onChange: (value: boolean) => void; disabled: boolean }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex gap-1">
        {[true, false].map((option) => (
          <Button key={String(option)} type="button" size="sm" disabled={disabled}
            variant={value === option ? 'default' : 'outline'} onClick={() => onChange(option)}>
            {option ? 'Bəli' : 'Xeyr'}
          </Button>
        ))}
      </div>
    </div>
  )
}

/** FR-30: "problem identified" and "solvable" are separate answers; the expert's Chinese reply can be translated. */
function Response({ application, request }: { application: ApplicationDetails; request: ExpertRequest }) {
  const editable = application.actions.includes('SaveExpertResponse')
  const save = useSaveExpertResponse(application.id)
  const translate = useTranslateExpertResponse(application.id)
  const [identified, setIdentified] = useState(request.problemIdentified)
  const [solvable, setSolvable] = useState(request.solvable)
  const [price, setPrice] = useState(request.expertPrice?.toString() ?? '')
  const [equipment, setEquipment] = useState(request.equipment ?? '')
  const [comment, setComment] = useState(request.comment ?? '')
  const [responseText, setResponseText] = useState(request.responseText ?? '')
  const [translation, setTranslation] = useState(request.responseTranslation ?? '')
  const [sendingId, setSendingId] = useState<string | null>(
    String(request.responseSendingId ?? request.sendings.at(-1)?.id ?? '') || null)
  const sendingItems = request.sendings.map((sending) => ({ value: String(sending.id), label: `${sending.expertName} · ${formatDateTime(sending.date)}` }))

  async function translateReply() {
    const result = await translate.mutateAsync(responseText).catch((error: Error) => {
      toast.error(error.message)
      return null
    })
    if (!result) return
    if (result.translated) setTranslation(result.text)
    else toast.error('AI tərcüməsi alınmadı, tərcüməni özünüz yazın.')
  }

  function submit() {
    if (identified === null || solvable === null) return
    return attempt(() => save.mutateAsync({
      problemIdentified: identified,
      solvable,
      expertPrice: price ? Number(price) : null,
      equipment: equipment || null,
      comment: comment || null,
      responseText: responseText || null,
      responseTranslation: translation || null,
      expertRequestSendingId: sendingId ? Number(sendingId) : null,
    }), 'Ekspert cavabı yadda saxlanıldı.')
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-6">
        <YesNo label="Ekspert problemi müəyyən etdi?" value={identified} onChange={setIdentified} disabled={!editable} />
        <YesNo label="Həll mümkündür?" value={solvable} onChange={setSolvable} disabled={!editable} />
        {sendingItems.length > 1 && (
          <div className="grid min-w-64 gap-1.5">
            <Label className="text-xs text-muted-foreground">Cavab hansı göndərişdən gəlib</Label>
            <Select items={sendingItems} value={sendingId} onValueChange={(value) => setSendingId(value ? String(value) : null)} disabled={!editable}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {sendingItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="expert-price" className="text-xs text-muted-foreground">Ekspert qiyməti (USD){solvable && ' *'}</Label>
          <Input id="expert-price" type="number" min="0" step="0.01" value={price} readOnly={!editable} onChange={(event) => setPrice(event.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="equipment" className="text-xs text-muted-foreground">
            Tələb olunan avadanlıq (marka, model){request.equipmentRequired && solvable && ' *'}
          </Label>
          <Input id="equipment" value={equipment} readOnly={!editable} onChange={(event) => setEquipment(event.target.value)}
            placeholder={request.equipmentRequired ? 'Xaricdəki müraciətçi üçün məcburidir' : ''} />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="response-text" className="text-xs text-muted-foreground">Ekspertin cavabı (çincə)</Label>
          <Textarea id="response-text" rows={4} value={responseText} readOnly={!editable} onChange={(event) => setResponseText(event.target.value)} />
          {editable && (
            <Button size="sm" variant="outline" className="w-fit" disabled={!responseText.trim() || translate.isPending} onClick={translateReply}>
              {translate.isPending ? <Loader2 className="animate-spin" /> : <Languages />}
              AZ dilinə tərcümə et
            </Button>
          )}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="response-translation" className="text-xs text-muted-foreground">Tərcümə (AZ)</Label>
          <Textarea id="response-translation" rows={4} value={translation} readOnly={!editable} onChange={(event) => setTranslation(event.target.value)} />
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="expert-comment" className="text-xs text-muted-foreground">Şərh</Label>
        <Textarea id="expert-comment" rows={2} value={comment} readOnly={!editable} onChange={(event) => setComment(event.target.value)} />
      </div>

      {editable && (
        <Button className="w-fit" disabled={identified === null || solvable === null || save.isPending} onClick={submit}>
          {save.isPending ? <Loader2 className="animate-spin" /> : <Save />}
          Cavabı yadda saxla
        </Button>
      )}
    </div>
  )
}

export function ExpertSection({ application }: { application: ApplicationDetails }) {
  const request = application.expertRequest
  if (!request) return null

  const lastSending = request.sendings.at(-1)
  const showResponse = application.actions.includes('SaveExpertResponse') || request.solvable !== null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-3">
          Ekspert sorğusu
          {lastSending && application.statusId === AT_EXPERT && (
            <Badge variant="secondary" className={cn('font-normal')}>
              Göndərişdən {formatElapsed(lastSending.date)} keçib
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5">
        {/* Remount after a save so the forms start from the stored values. */}
        <Template key={`${request.templateEn}|${request.templateZh}`} application={application} request={request} />
        <Separator />
        <Sending application={application} request={request} />
        {showResponse && (
          <>
            <Separator />
            <Response key={`${request.solvable}|${request.expertPrice}|${request.responseSendingId}|${request.sendings.length}`}
              application={application} request={request} />
          </>
        )}
      </CardContent>
    </Card>
  )
}
