import "server-only"
import nodemailer from "nodemailer"
import { formatDateMY, formatRM } from "@/lib/format"

export interface FineEmailPayload {
  toEmail: string
  memberName: string
  bookTitle: string
  copyId: number
  dueDate: string
  returnDate?: string | null
  overdueDays: number
  fineAmount: number
}

export interface EmailSendResult {
  delivered: boolean
  mode: "resend" | "smtp" | "ethereal" | "preview-log"
  previewUrl?: string
  summary: string
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function buildFineEmailHtml(payload: FineEmailPayload): string {
  const safeMemberName = escapeHtml(payload.memberName)
  const safeBookTitle = escapeHtml(payload.bookTitle)
  const isReturned = Boolean(payload.returnDate)
  const subtitle = isReturned ? "Overdue Fine Notification" : "Overdue Return Reminder"
  const introText = isReturned
    ? "This is a notification regarding an overdue fine recorded on your library account:"
    : "This is a reminder that your borrowed book is currently overdue and accruing a daily late fine:"
  const amountLabel = isReturned ? "Total Fine Amount" : "Estimated Accrued Fine"
  return `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
      <div style="background: #1e293b; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px;">Library Book Borrowing Management System</h2>
        <p style="margin: 4px 0 0; font-size: 13px; color: #cbd5e1;">${subtitle}</p>
      </div>
      <div style="padding: 24px;">
        <p style="margin-top: 0;">Dear <strong>${safeMemberName}</strong>,</p>
        <p>${introText}</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #475569;">Book Title</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; font-weight: 600;">${safeBookTitle}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #475569;">Book Copy ID</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">#${payload.copyId}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #475569;">Due Date</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${formatDateMY(payload.dueDate)}</td>
          </tr>
          ${
            payload.returnDate
              ? `<tr>
                  <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #475569;">Return Date</td>
                  <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${formatDateMY(payload.returnDate)}</td>
                </tr>`
              : ""
          }
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #475569;">Days Overdue</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${payload.overdueDays} day(s) &times; RM 0.50/day</td>
          </tr>
          <tr>
            <td style="padding: 10px 8px; color: #0f172a; font-weight: 700;">${amountLabel}</td>
            <td style="padding: 10px 8px; color: #b91c1c; font-weight: 700; font-size: 16px;">${formatRM(payload.fineAmount)}</td>
          </tr>
        </table>
        <p style="font-size: 13px; color: #475569;">
          Please return any overdue copy and settle fines at the library counter. New borrowing requests and loan extensions are blocked until all overdue books are returned and unpaid fines are settled.
        </p>
        <p style="margin-bottom: 0; font-size: 13px; color: #64748b;">Regards,<br/>Library Administration (LBBMS)</p>
      </div>
    </div>
  `
}

/**
 * Multi-Mode Email Sender (Classroom & Campus Wi-Fi Resilient):
 * 1) Priority 1: Resend HTTPS API (port 443) when RESEND_API_KEY is configured in .env.local.
 * 2) Priority 2: Configured SMTP (local Mailpit on 127.0.0.1:1025 without auth, or remote SMTP with auth).
 * 3) Fallback: Ethereal test SMTP, or clean local terminal preview log so demos never crash.
 */
export async function sendFineNotificationEmail(
  payload: FineEmailPayload
): Promise<EmailSendResult> {
  const isReturned = Boolean(payload.returnDate)
  const subject = isReturned
    ? `[LBBMS] Overdue Fine Notice (${formatRM(payload.fineAmount)}) - ${payload.bookTitle}`
    : `[LBBMS] Overdue Return Reminder (${payload.overdueDays}d late · Est. ${formatRM(payload.fineAmount)}) - ${payload.bookTitle}`
  const html = buildFineEmailHtml(payload)
  const text = isReturned
    ? `Dear ${payload.memberName}, an overdue fine of ${formatRM(payload.fineAmount)} (${payload.overdueDays} days past ${formatDateMY(payload.dueDate)}) has been recorded for "${payload.bookTitle}" (Copy #${payload.copyId}). Please settle the fine at the library counter.`
    : `Dear ${payload.memberName}, your borrowed copy "${payload.bookTitle}" (Copy #${payload.copyId}) is ${payload.overdueDays} day(s) overdue (due ${formatDateMY(payload.dueDate)}), accruing an estimated fine of ${formatRM(payload.fineAmount)}. Please return the book and settle any fine at the library counter.`

  const resendApiKey = process.env.RESEND_API_KEY?.trim()
  const resendFrom =
    process.env.RESEND_FROM?.trim() || "LBBMS Library <onboarding@resend.dev>"
  const smtpHost = process.env.SMTP_HOST?.trim()
  const smtpUser = process.env.SMTP_USER?.trim()
  const smtpPass = process.env.SMTP_PASS?.trim()
  const smtpPort = Number(process.env.SMTP_PORT ?? 587)
  const smtpFrom = process.env.SMTP_FROM?.trim() || smtpUser || "noreply@library.uthm.local"

  // Priority 1: Resend HTTPS API (works on port 443 even when campus Wi-Fi blocks SMTP 587/465)
  if (resendApiKey) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [payload.toEmail],
          subject,
          html,
          text,
        }),
        signal: AbortSignal.timeout(10000),
      })

      if (response.ok) {
        return {
          delivered: true,
          mode: "resend",
          summary: `Fine notification email sent via Resend to ${payload.toEmail}.`,
        }
      }

      const errorBody = await response.text()
      console.warn(
        `[LBBMS Email] Resend API returned ${response.status}: ${errorBody}. Falling back...`
      )
    } catch (error) {
      console.warn("[LBBMS Email] Resend API request failed, falling back:", error)
    }
  }

  // Priority 2: Configured SMTP (supports both local Mailpit without auth & remote SMTP with auth)
  if (smtpHost) {
    const isLocalSmtp =
      smtpHost === "127.0.0.1" || smtpHost === "localhost" || smtpHost === "::1"
    const hasAuth = Boolean(smtpUser && smtpPass)

    if (isLocalSmtp || hasAuth) {
      try {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          connectionTimeout: 6000,
          greetingTimeout: 6000,
          socketTimeout: 10000,
          ...(hasAuth
            ? { auth: { user: smtpUser, pass: smtpPass!.replace(/\s+/g, "") } }
            : {}),
        })

        await transporter.sendMail({
          from: smtpFrom,
          to: payload.toEmail,
          subject,
          text,
          html,
        })

        const localInboxUrl =
          isLocalSmtp && smtpPort === 1025
            ? process.env.MAILPIT_WEB_URL?.trim() || "http://localhost:8025"
            : undefined

        return {
          delivered: true,
          mode: "smtp",
          previewUrl: localInboxUrl,
          summary: isLocalSmtp
            ? `Fine notification email delivered to local Mailpit inbox for ${payload.toEmail}.`
            : `Fine notification email sent via SMTP to ${payload.toEmail}.`,
        }
      } catch (error) {
        console.warn("[LBBMS Email] Configured SMTP failed, falling back to local preview log:", error)
      }
    }
  }

  // Fallback 1: Ethereal ephemeral test account (if outbound SMTP is reachable)
  try {
    const testAccount = await nodemailer.createTestAccount()
    const transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      connectionTimeout: 6000,
      greetingTimeout: 6000,
      socketTimeout: 10000,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    })

    const info = await transporter.sendMail({
      from: `"LBBMS Library" <${testAccount.user}>`,
      to: payload.toEmail,
      subject,
      text,
      html,
    })

    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined
    console.info(`[LBBMS Email - Ethereal Preview] To: ${payload.toEmail} | URL: ${previewUrl ?? "N/A"}`)

    return {
      delivered: true,
      mode: "ethereal",
      previewUrl,
      summary: `Email preview generated via Ethereal SMTP for ${payload.toEmail}.`,
    }
  } catch {
    // Fallback 2: Fully offline safe local preview log
    console.info(
      `[LBBMS Email - Offline Local Preview]\nTo: ${payload.toEmail}\nSubject: ${subject}\nBody: ${text}`
    )
    return {
      delivered: false,
      mode: "preview-log",
      summary: `Email offline fallback: fine notice for ${payload.toEmail} (${formatRM(payload.fineAmount)}) logged locally.`,
    }
  }
}
