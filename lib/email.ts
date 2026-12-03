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
  mode: "smtp" | "ethereal" | "preview-log"
  previewUrl?: string
  summary: string
}

function buildFineEmailHtml(payload: FineEmailPayload): string {
  return `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
      <div style="background: #1e293b; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px;">Library Book Borrowing Management System</h2>
        <p style="margin: 4px 0 0; font-size: 13px; color: #cbd5e1;">Overdue Fine Notification</p>
      </div>
      <div style="padding: 24px;">
        <p style="margin-top: 0;">Dear <strong>${payload.memberName}</strong>,</p>
        <p>This is a notification regarding an overdue fine recorded on your library account:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #475569;">Book Title</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; font-weight: 600;">${payload.bookTitle}</td>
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
            <td style="padding: 10px 8px; color: #0f172a; font-weight: 700;">Total Fine Amount</td>
            <td style="padding: 10px 8px; color: #b91c1c; font-weight: 700; font-size: 16px;">${formatRM(payload.fineAmount)}</td>
          </tr>
        </table>
        <p style="font-size: 13px; color: #475569;">
          Please settle this fine at the library counter. New borrowing requests and loan extensions are blocked until all overdue books are returned and unpaid fines are settled.
        </p>
        <p style="margin-bottom: 0; font-size: 13px; color: #64748b;">Regards,<br/>Library Administration (LBBMS)</p>
      </div>
    </div>
  `
}

/**
 * Dual-Mode Nodemailer sender:
 * 1) Uses configured SMTP (e.g., Gmail SMTP App Password / Mailtrap) when SMTP_HOST, SMTP_USER, and SMTP_PASS exist.
 * 2) Otherwise attempts Ethereal test SMTP, and if offline gracefully logs a local preview so classroom demos never crash.
 */
export async function sendFineNotificationEmail(
  payload: FineEmailPayload
): Promise<EmailSendResult> {
  const subject = `[LBBMS] Overdue Fine Notice (${formatRM(payload.fineAmount)}) - ${payload.bookTitle}`
  const html = buildFineEmailHtml(payload)
  const text = `Dear ${payload.memberName}, an overdue fine of ${formatRM(payload.fineAmount)} (${payload.overdueDays} days past ${formatDateMY(payload.dueDate)}) has been recorded for "${payload.bookTitle}" (Copy #${payload.copyId}). Please settle the fine at the library counter.`

  const smtpHost = process.env.SMTP_HOST?.trim()
  const smtpUser = process.env.SMTP_USER?.trim()
  const smtpPass = process.env.SMTP_PASS?.trim()
  const smtpPort = Number(process.env.SMTP_PORT ?? 587)
  const smtpFrom = process.env.SMTP_FROM?.trim() || smtpUser || "noreply@library.uthm.local"

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      })

      await transporter.sendMail({
        from: smtpFrom,
        to: payload.toEmail,
        subject,
        text,
        html,
      })

      return {
        delivered: true,
        mode: "smtp",
        summary: `Fine notification email sent via SMTP to ${payload.toEmail}.`,
      }
    } catch (error) {
      console.warn("[LBBMS Email] Configured SMTP failed, falling back to local preview log:", error)
    }
  }

  // Fallback 1: Ethereal ephemeral test account (if internet available)
  try {
    const testAccount = await nodemailer.createTestAccount()
    const transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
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
      summary: `SMTP offline mode: fine notice for ${payload.toEmail} (${formatRM(payload.fineAmount)}) logged locally.`,
    }
  }
}
