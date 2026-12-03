import type * as React from "react"
import { cn } from "cn"

const COVER_THEMES = [
  {
    bgVar: "var(--cover-1-bg)",
    accentVar: "var(--cover-1-accent)",
  },
  {
    bgVar: "var(--cover-2-bg)",
    accentVar: "var(--cover-2-accent)",
  },
  {
    bgVar: "var(--cover-3-bg)",
    accentVar: "var(--cover-3-accent)",
  },
  {
    bgVar: "var(--cover-4-bg)",
    accentVar: "var(--cover-4-accent)",
  },
  {
    bgVar: "var(--cover-5-bg)",
    accentVar: "var(--cover-5-accent)",
  },
] as const

function hashString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

interface BookCoverProps {
  title: string
  author: string
  categoryName: string
  isbn?: string
  compact?: boolean
  className?: string
}

/**
 * Minimalist archival typographic book plate generated strictly from
 * existing BOOK + CATEGORY attributes using matte theme CSS custom properties.
 */
export function BookCover({
  title,
  author,
  categoryName,
  isbn,
  compact = false,
  className,
}: BookCoverProps) {
  const theme = COVER_THEMES[hashString(categoryName) % COVER_THEMES.length]

  const coverStyle = {
    backgroundColor: theme.bgVar,
  } satisfies React.CSSProperties

  return (
    <div
      style={coverStyle}
      className={cn(
        "relative flex overflow-hidden border-b border-border/70 text-foreground select-none",
        compact
          ? "h-24 w-18 shrink-0 rounded-lg border"
          : "h-42 w-full",
        className
      )}
    >
      {/* Subtle book-binding spine edge */}
      <div
        className="w-1 shrink-0 opacity-75"
        style={{ backgroundColor: theme.accentVar }}
      />

      <div
        className={cn(
          "relative flex min-w-0 flex-1 flex-col justify-between",
          compact ? "p-2" : "p-4"
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="max-w-full truncate text-[10px] font-semibold tracking-wider uppercase"
            style={{ color: theme.accentVar }}
          >
            {categoryName}
          </span>
          {!compact && isbn ? (
            <span className="shrink-0 font-mono text-[10px] text-muted-foreground/75 tabular-nums">
              {isbn.slice(-7)}
            </span>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <h3
            className={cn(
              "font-semibold tracking-tight text-foreground",
              compact
                ? "line-clamp-3 text-[10px] leading-tight"
                : "line-clamp-2 text-[14px] leading-snug"
            )}
          >
            {title}
          </h3>
          {!compact ? (
            <div className="space-y-1.5">
              <div className="h-px w-7 bg-border" />
              <p className="line-clamp-1 text-[11px] font-medium text-muted-foreground">
                {author}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
