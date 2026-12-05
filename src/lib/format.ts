const pad = (value: number) => String(value).padStart(2, '0')

/** dd.MM.yyyy HH:mm — browsers render the az-AZ Intl format inconsistently (e.g. "2026 M12 5"). */
export function formatDateTime(value: string | null | undefined) {
  if (!value) return '—'
  const date = new Date(value)
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function formatDuration(totalMinutes: number) {
  const minutes = Math.abs(totalMinutes)
  const hours = Math.floor(minutes / 60)
  return hours > 0 ? `${hours} saat ${minutes % 60} dəq` : `${minutes} dəq`
}

export function formatMoney(amount: number, currency = 'USD') {
  return `${amount.toFixed(2)} ${currency}`
}

/** "2026-12-04" -> "04.12.2026" */
export function formatDate(value: string) {
  const [year, month, day] = value.split('-')
  return `${day}.${month}.${year}`
}

/** Time passed since an instant, e.g. since the brief was sent to the expert (FR-77). */
export function formatElapsed(value: string) {
  return formatDuration(Math.max(Math.floor((Date.now() - new Date(value).getTime()) / 60_000), 0))
}

/** Bounds of a local calendar day as instants, so the backend filters by the admin's day. */
export function dayStart(date: string) {
  return new Date(`${date}T00:00:00`).toISOString()
}

export function nextDayStart(date: string) {
  const day = new Date(`${date}T00:00:00`)
  day.setDate(day.getDate() + 1)
  return day.toISOString()
}
