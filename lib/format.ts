export const FINE_RATE_PER_DAY = 0.5
export const MAX_BORROWING_LIMIT = 3
export const STANDARD_BORROWING_DAYS = 14
export const MAX_EXTENSION_DAYS = 7

export function formatRM(amount: number | string | null | undefined): string {
  const numericAmount = Number(amount ?? 0)
  return `RM ${Number.isFinite(numericAmount) ? numericAmount.toFixed(2) : "0.00"}`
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
  const [inputYear, inputMonth, inputDay] = dateISO.slice(0, 10).split("-").map(Number)
  const targetDate = new Date(Date.UTC(inputYear, inputMonth - 1, inputDay + days))
  const year = targetDate.getUTCFullYear()
  const month = String(targetDate.getUTCMonth() + 1).padStart(2, "0")
  const day = String(targetDate.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function diffDaysISO(laterISO: string, earlierISO: string): number {
  const [laterYear, laterMonth, laterDay] = laterISO.slice(0, 10).split("-").map(Number)
  const [earlierYear, earlierMonth, earlierDay] = earlierISO.slice(0, 10).split("-").map(Number)
  const laterTimestamp = Date.UTC(laterYear, laterMonth - 1, laterDay)
  const earlierTimestamp = Date.UTC(earlierYear, earlierMonth - 1, earlierDay)
  return Math.floor((laterTimestamp - earlierTimestamp) / (1000 * 60 * 60 * 24))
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
