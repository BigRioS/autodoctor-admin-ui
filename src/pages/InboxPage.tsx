import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useInbox, useLookups } from '@/api/hooks'
import type { InboxFilter } from '@/api/types'
import { SlaBadge } from '@/components/SlaBadge'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { dayStart, formatDateTime, nextDayStart } from '@/lib/format'

const READY_TO_SEND = 4 // ST-04: "ekspertə göndərilməyənlər" (FR-51)
const PAGE_SIZE = 20
const ALL = 'all'

/** Filters live in the URL, so a reload or a shared link keeps them. */
function useFilterParams() {
  const [params, setParams] = useSearchParams()
  const number = (key: string) => (params.get(key) ? Number(params.get(key)) : undefined)
  const values = {
    statusId: number('status'),
    countryId: number('country'),
    adminId: number('admin'),
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    search: params.get('q') ?? '',
    page: number('page') ?? 1,
  }

  function update(changes: Record<string, string | number | undefined>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === '') next.delete(key)
      else next.set(key, String(value))
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next, { replace: true })
  }

  return { values, update, clear: () => setParams({}, { replace: true }), hasFilters: params.size > 0 }
}

function FilterSelect({
  label,
  value,
  items,
  onChange,
  disabled,
}: {
  label: string
  value: number | undefined
  items: { id: number; name: string }[]
  onChange: (value: number | undefined) => void
  disabled?: boolean
}) {
  const options = [{ value: ALL, label: 'Hamısı' }, ...items.map((item) => ({ value: String(item.id), label: item.name }))]
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Select
        items={options}
        value={value === undefined ? ALL : String(value)}
        onValueChange={(selected) => onChange(!selected || selected === ALL ? undefined : Number(selected))}
        disabled={disabled}
      >
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export function InboxPage() {
  const navigate = useNavigate()
  const { values, update, clear, hasFilters } = useFilterParams()
  const [searchText, setSearchText] = useState(values.search)
  const lookups = useLookups()

  // Debounced search: query the API once typing pauses.
  useEffect(() => {
    if (searchText === values.search) return
    const timer = setTimeout(() => update({ q: searchText.trim() }), 300)
    return () => clearTimeout(timer)
  }, [searchText]) // eslint-disable-line react-hooks/exhaustive-deps

  const filter: InboxFilter = {
    statusId: values.statusId,
    countryId: values.countryId,
    adminId: values.adminId,
    registeredFrom: values.from ? dayStart(values.from) : undefined,
    registeredTo: values.to ? nextDayStart(values.to) : undefined,
    search: values.search || undefined,
    page: values.page,
  }
  const inbox = useInbox(filter)
  const notSentToExpert = values.statusId === READY_TO_SEND

  const total = inbox.data?.totalCount ?? 0
  const firstRow = total === 0 ? 0 : (values.page - 1) * PAGE_SIZE + 1
  const lastRow = Math.min(values.page * PAGE_SIZE, total)

  return (
    <div className="grid gap-4">
      <div className="flex items-end justify-between">
        <h1 className="text-2xl font-semibold">Müraciətlər</h1>
        {inbox.isFetching && <span className="text-xs text-muted-foreground">Yenilənir…</span>}
      </div>

      <Card>
        <CardContent className="grid gap-4">
          <div className="relative">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Nömrə (AD-000012), marka/model və ya Telegram ID"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <FilterSelect
              label="Status"
              value={values.statusId}
              items={lookups.data?.statuses ?? []}
              onChange={(statusId) => update({ status: statusId })}
              disabled={notSentToExpert}
            />
            <FilterSelect label="Ölkə" value={values.countryId} items={lookups.data?.countries ?? []} onChange={(countryId) => update({ country: countryId })} />
            <FilterSelect label="Admin" value={values.adminId} items={lookups.data?.admins ?? []} onChange={(adminId) => update({ admin: adminId })} />
            <div className="grid gap-1.5">
              <Label htmlFor="from" className="text-xs text-muted-foreground">Qeydiyyat: başlanğıc</Label>
              <Input id="from" type="date" value={values.from} onChange={(event) => update({ from: event.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="to" className="text-xs text-muted-foreground">Qeydiyyat: son</Label>
              <Input id="to" type="date" value={values.to} onChange={(event) => update({ to: event.target.value })} />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={notSentToExpert} onCheckedChange={(checked) => update({ status: checked ? READY_TO_SEND : undefined })} />
              Ekspertə göndərilməyənlər
            </label>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={() => { setSearchText(''); clear() }}>
                <X />
                Filtrləri sıfırla
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nömrə</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Ölkə / şəhər</TableHead>
              <TableHead>Marka / model</TableHead>
              <TableHead>Götürən admin</TableHead>
              <TableHead>Qeydiyyat</TableHead>
              <TableHead>SLA</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {inbox.isPending &&
              Array.from({ length: 5 }, (_, index) => (
                <TableRow key={index}>
                  <TableCell colSpan={7}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {inbox.isError && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-destructive">{inbox.error.message}</TableCell>
              </TableRow>
            )}
            {inbox.data?.items.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">Müraciət tapılmadı.</TableCell>
              </TableRow>
            )}
            {inbox.data?.items.map((item) => (
              <TableRow key={item.id} className="cursor-pointer" onClick={() => navigate(`/applications/${item.id}`)}>
                <TableCell className="font-medium">{item.number}</TableCell>
                <TableCell>
                  <StatusBadge statusId={item.statusId} name={item.statusName} />
                </TableCell>
                <TableCell>{[item.countryName, item.cityName].filter(Boolean).join(', ') || '—'}</TableCell>
                <TableCell>{[item.brand, item.model].filter(Boolean).join(' ') || '—'}</TableCell>
                <TableCell>{item.adminName ?? <span className="text-muted-foreground">Götürülməyib</span>}</TableCell>
                <TableCell>{formatDateTime(item.registerDate)}</TableCell>
                <TableCell>
                  <SlaBadge sla={item.sla} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="flex items-center justify-between border-t px-4 py-3 text-sm">
          <span className="text-muted-foreground">
            {firstRow}–{lastRow} / {total}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={values.page <= 1} onClick={() => update({ page: values.page - 1 })}>
              <ChevronLeft />
              Əvvəlki
            </Button>
            <Button variant="outline" size="sm" disabled={lastRow >= total} onClick={() => update({ page: values.page + 1 })}>
              Növbəti
              <ChevronRight />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
