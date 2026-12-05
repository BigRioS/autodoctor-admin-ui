import { Check, Loader2, Send } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { toast } from 'sonner'
import { useAcceptCounterOffer, useSendFinalPrice, useSendPriceOffer, useUsdRate } from '@/api/hooks'
import type { ApplicationDetails, PriceOffer } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { formatDate, formatDateTime, formatMoney } from '@/lib/format'

function Amount({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm font-medium tabular-nums">{children ?? '—'}</span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  )
}

const toAzn = (usd: number, rate: number) => formatMoney(Math.round(usd * rate * 100) / 100, 'AZN')

/** FR-32: the admin sees the market and expert prices, enters the final price and sees its AZN equivalent before sending. */
function OfferForm({ application }: { application: ApplicationDetails }) {
  const rate = useUsdRate(true)
  const send = useSendPriceOffer(application.id)
  const [price, setPrice] = useState('')
  const [travelFee, setTravelFee] = useState('')
  const priceValue = Number(price)
  const feeValue = Number(travelFee)
  const valid = priceValue > 0 && (!application.travelFeeRequired || (travelFee !== '' && feeValue >= 0))

  async function submit() {
    try {
      await send.mutateAsync({ price: priceValue, travelFee: application.travelFeeRequired ? feeValue : null })
      toast.success(application.abroad ? 'Avadanlıq sualı göndərildi, təklif ondan sonra gedəcək.' : 'Qiymət təklifi göndərildi.')
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Amount label="Bazar qiyməti (müraciətçi)">
          {application.marketPrice !== null ? formatMoney(application.marketPrice, application.marketPriceCurrency ?? '') : null}
        </Amount>
        <Amount label="Ekspert qiyməti">
          {application.expertRequest?.expertPrice != null ? formatMoney(application.expertRequest.expertPrice) : null}
        </Amount>
        <Amount label="Mərkəzi Bank məzənnəsi">
          {rate.data ? `1 USD = ${rate.data.aznPerUsd} AZN` : rate.isError ? 'alınmadı' : '…'}
          {rate.data && <span className="ml-1 font-normal text-muted-foreground">({formatDate(rate.data.date)})</span>}
        </Amount>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="grid gap-1.5">
          <Label htmlFor="offer-price" className="text-xs text-muted-foreground">Yekun qiymət (USD) *</Label>
          <Input id="offer-price" type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} />
          {rate.data && priceValue > 0 && <span className="text-xs text-muted-foreground">≈ {toAzn(priceValue, rate.data.aznPerUsd)}</span>}
        </div>
        {application.travelFeeRequired && (
          <div className="grid gap-1.5">
            <Label htmlFor="travel-fee" className="text-xs text-muted-foreground">Yol haqqı (USD) * — Bakıdan kənar</Label>
            <Input id="travel-fee" type="number" min="0" step="0.01" value={travelFee} onChange={(event) => setTravelFee(event.target.value)} />
            {rate.data && feeValue > 0 && <span className="text-xs text-muted-foreground">≈ {toAzn(feeValue, rate.data.aznPerUsd)}</span>}
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {application.abroad
          ? 'Xaricdəki müraciətçidən əvvəlcə ekspertin dediyi avadanlığı tapa bilib-bilmədiyi soruşulacaq, təklif ondan sonra göndəriləcək (yol haqqı tətbiq olunmur).'
          : 'Müraciətçi təklifi USD və AZN ilə alacaq: Razıyam / Əks-təklif / İmtina.'}
      </p>
      <Button className="w-fit" disabled={!valid || send.isPending || rate.isError} onClick={submit}>
        {send.isPending ? <Loader2 className="animate-spin" /> : <Send />}
        {application.abroad ? 'Avadanlıq sualını göndər' : 'Qiymət təklifini göndər'}
      </Button>
    </div>
  )
}

function OfferSummary({ offer, selfArrival }: { offer: PriceOffer; selfArrival: boolean }) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Amount label="İlkin qiymət" hint={formatDateTime(offer.sentDate)}>{formatMoney(offer.price)}</Amount>
        <Amount label="Yol haqqı" hint={selfArrival && offer.travelFee ? 'Müraciətçi Bakıya özü gələcək' : undefined}>
          {offer.travelFee !== null ? formatMoney(offer.travelFee) : null}
        </Amount>
        <Amount label="Əks-təklif">{offer.counterPrice !== null ? formatMoney(offer.counterPrice) : null}</Amount>
        <Amount label="Son qiymət">{offer.lastPrice !== null ? formatMoney(offer.lastPrice) : null}</Amount>
      </div>
      <Separator />
      <div className="grid gap-3 sm:grid-cols-4">
        <Amount label="Xidmət haqqı (cari)">{formatMoney(offer.servicePrice)}</Amount>
        <Amount label="Tətbiq olunan yol haqqı">{formatMoney(offer.appliedTravelFee)}</Amount>
        <Amount label="Cəmi" hint={`1 USD = ${offer.aznRate} AZN (${formatDate(offer.rateDate)})`}>
          {formatMoney(offer.total)} · {formatMoney(offer.totalAzn, 'AZN')}
        </Amount>
        <Amount label="Müraciətçinin qərarı" hint={offer.decisionDate ? formatDateTime(offer.decisionDate) : undefined}>
          {offer.decisionName ? (
            <Badge variant="secondary" className={offer.decisionName === 'Razıyam' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}>
              {offer.decisionName}
            </Badge>
          ) : (
            <span className="font-normal text-muted-foreground">Gözlənilir</span>
          )}
        </Amount>
      </div>
    </div>
  )
}

/** FR-35: the admin answers the single counter offer by accepting it or sending a last price. */
function CounterOfferActions({ application, offer }: { application: ApplicationDetails; offer: PriceOffer }) {
  const accept = useAcceptCounterOffer(application.id)
  const finalPrice = useSendFinalPrice(application.id)
  const [dialog, setDialog] = useState<'accept' | 'final' | null>(null)
  const [price, setPrice] = useState('')

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action()
      toast.success(success)
      setDialog(null)
    } catch (error) {
      toast.error((error as Error).message)
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 rounded-md bg-amber-50 p-3 ring-1 ring-amber-200">
        <span className="mr-auto text-sm">
          Müraciətçi xidmət haqqı üçün <b>{formatMoney(offer.counterPrice ?? 0)}</b> təklif edir (yol haqqı dəyişmir).
        </span>
        <Button size="sm" onClick={() => setDialog('accept')}>
          <Check />
          Əks-təklifi qəbul et
        </Button>
        <Button size="sm" variant="outline" onClick={() => setDialog('final')}>
          Son qiyməti göndər
        </Button>
      </div>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{dialog === 'accept' ? 'Əks-təklifi qəbul et' : 'Son qiyməti göndər'}</DialogTitle>
            <DialogDescription>
              {dialog === 'accept'
                ? `Xidmət haqqı ${formatMoney(offer.counterPrice ?? 0)} olacaq və müraciət ${application.abroad ? 'ödəniş' : 'vaxtın razılaşdırılması'} mərhələsinə keçəcək.`
                : 'Müraciətçi son qiymətə yalnız "Razıyam" və ya "İmtina" ilə cavab verə biləcək.'}
            </DialogDescription>
          </DialogHeader>
          {dialog === 'final' && (
            <div className="grid gap-1.5">
              <Label htmlFor="final-price">Son qiymət (USD)</Label>
              <Input id="final-price" type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} />
              {Number(price) > 0 && <span className="text-xs text-muted-foreground">≈ {toAzn(Number(price), offer.aznRate)}</span>}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>İmtina</Button>
            {dialog === 'accept' ? (
              <Button disabled={accept.isPending} onClick={() => run(() => accept.mutateAsync(), 'Əks-təklif qəbul edildi.')}>
                {accept.isPending && <Loader2 className="animate-spin" />}
                Qəbul et
              </Button>
            ) : (
              <Button disabled={!(Number(price) > 0) || finalPrice.isPending}
                onClick={() => run(() => finalPrice.mutateAsync(Number(price)), 'Son qiymət göndərildi.')}>
                {finalPrice.isPending && <Loader2 className="animate-spin" />}
                Göndər
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function PriceSection({ application }: { application: ApplicationDetails }) {
  const offer = application.priceOffer
  const canSend = application.actions.includes('SendPriceOffer')
  if (!offer && !canSend) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Qiymət</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {offer ? <OfferSummary offer={offer} selfArrival={application.selfArrival} /> : <OfferForm application={application} />}
        {offer && application.actions.includes('AcceptCounterOffer') && <CounterOfferActions application={application} offer={offer} />}
      </CardContent>
    </Card>
  )
}
