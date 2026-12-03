export const FINE_RATE_PER_DAY = 0.5
export const MAX_BORROWING_LIMIT = 3
export const STANDARD_BORROWING_DAYS = 14
export const MAX_EXTENSION_DAYS = 7

export function formatRM(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0)
  return `RM ${Number.isFinite(num) ? num.toFixed(2) : "0.00"}`
}

export function formatDateMY(dateStr: string | null | undefined): string {
  if (!dateStr) return "—"
  const parts = dateStr.slice(0, 10).split("-")
  if (parts.length !== 3) return dateStr
  const [year, month, day] = parts
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ]
  const monthIndex = Number(month) - 1
  if (monthIndex < 0 || monthIndex > 11) return dateStr
  return `${Number(day)} ${months[monthIndex]} ${year}`
}

export function getTodayISO(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.slice(0, 10).split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  const year = dt.getUTCFullYear()
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0")
  const day = String(dt.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function diffDaysISO(laterISO: string, earlierISO: string): number {
  const [y1, m1, d1] = laterISO.slice(0, 10).split("-").map(Number)
  const [y2, m2, d2] = earlierISO.slice(0, 10).split("-").map(Number)
  const t1 = Date.UTC(y1, m1 - 1, d1)
  const t2 = Date.UTC(y2, m2 - 1, d2)
  return Math.floor((t1 - t2) / (1000 * 60 * 60 * 24))
}

export function calculateOverdueDays(
  dueDateISO: string | null | undefined,
  referenceDateISO?: string | null
): number {
  if (!dueDateISO) return 0
  const compareDate = referenceDateISO ?? getTodayISO()
  const diff = diffDaysISO(compareDate, dueDateISO)
  return diff > 0 ? diff : 0
}

export function calculateFineAmount(overdueDays: number): number {
  if (overdueDays <= 0) return 0
  return Number((overdueDays * FINE_RATE_PER_DAY).toFixed(2))
}
