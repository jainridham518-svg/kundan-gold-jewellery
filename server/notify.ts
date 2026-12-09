// ==========================================
// Admin Phone Alerts
// ==========================================
// Every storefront booking, visit appointment and reservation is pushed straight to
// the showroom owner's phone from the server, so the shop still gets the enquiry even
// if the customer closes the tab instead of pressing "Share on WhatsApp".
//
// Delivery goes through Twilio (WhatsApp sender preferred, plain SMS as a fallback).
// Alerts are strictly best-effort: when nothing is configured the helpers resolve as a
// no-op, and no alert failure can ever break or delay a customer booking.
//
// Environment:
//   TWILIO_ACCOUNT_SID    Twilio account SID
//   TWILIO_AUTH_TOKEN     Twilio auth token
//   TWILIO_WHATSAPP_FROM  WhatsApp sender, e.g. whatsapp:+14155238886 (sandbox) or your
//                         approved WhatsApp Business number
//   TWILIO_SMS_FROM       SMS sender fallback, e.g. +14155238886 (used only when no
//                         WhatsApp sender is configured)
//   ADMIN_ALERT_PHONE     Owner phone(s) in +91 form, comma-separated for multiple
//   ADMIN_ALERT_DRY_RUN   "1" prints the alert to the log instead of sending it

const TWILIO_API_BASE = 'https://api.twilio.com/2010-04-01/Accounts';
const MAX_BODY_LENGTH = 1500;

export interface AdminAlert {
  title: string;
  lines: string[];
}

export interface AlertResult {
  sent: boolean;
  channel?: 'whatsapp' | 'sms';
  detail?: string;
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

function formatRupees(value: number): string {
  return `Rs ${inr.format(Math.round(value))}`;
}

function normalizePhone(raw: string): string {
  if (raw.startsWith('+')) return raw;
  const digits = raw.replace(/\D/g, '');
  return `+91${digits.slice(-10)}`;
}

function parseRecipients(raw: string | undefined): string[] {
  return (raw || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map(normalizePhone);
}

function withWhatsAppPrefix(number: string): string {
  return number.startsWith('whatsapp:') ? number : `whatsapp:${number}`;
}

export function formatAdminAlert({ title, lines }: AdminAlert): string {
  return [title, '', ...lines.filter((line) => line && line.trim().length > 0)]
    .join('\n')
    .slice(0, MAX_BODY_LENGTH);
}

export function isAdminAlertConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      (process.env.TWILIO_WHATSAPP_FROM?.trim() || process.env.TWILIO_SMS_FROM?.trim()) &&
      parseRecipients(process.env.ADMIN_ALERT_PHONE).length > 0
  );
}

/**
 * Push one alert to every configured owner phone. Never throws.
 */
export async function sendAdminAlert(alert: AdminAlert): Promise<AlertResult> {
  const body = formatAdminAlert(alert);
  const recipients = parseRecipients(process.env.ADMIN_ALERT_PHONE);

  if (process.env.ADMIN_ALERT_DRY_RUN === '1') {
    console.log(`[admin-alert] dry run -> ${recipients.join(', ') || '(no ADMIN_ALERT_PHONE set)'}\n${body}`);
    return { sent: false, detail: 'dry-run' };
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const whatsappFrom = process.env.TWILIO_WHATSAPP_FROM?.trim();
  const smsFrom = process.env.TWILIO_SMS_FROM?.trim();
  const sender = whatsappFrom || smsFrom;

  if (!accountSid || !authToken) return { sent: false, detail: 'twilio credentials not configured' };
  if (!sender) return { sent: false, detail: 'no twilio sender configured' };
  if (recipients.length === 0) return { sent: false, detail: 'ADMIN_ALERT_PHONE not configured' };

  const channel: 'whatsapp' | 'sms' = whatsappFrom ? 'whatsapp' : 'sms';
  const authorization = `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`;

  const delivered = await Promise.all(
    recipients.map(async (phone) => {
      const params = new URLSearchParams({
        To: whatsappFrom ? withWhatsAppPrefix(phone) : phone,
        From: whatsappFrom ? withWhatsAppPrefix(whatsappFrom) : (smsFrom as string),
        Body: body,
      });

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const res = await fetch(
          `${TWILIO_API_BASE}/${encodeURIComponent(accountSid)}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: authorization,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: params.toString(),
            signal: controller.signal,
          }
        );
        if (!res.ok) {
          const detail = await res.text().catch(() => '');
          console.warn(`[admin-alert] delivery to ${phone} failed (${res.status}): ${detail.slice(0, 300)}`);
          return false;
        }
        return true;
      } catch (err: any) {
        console.warn(`[admin-alert] delivery to ${phone} errored: ${err?.message || err}`);
        return false;
      } finally {
        clearTimeout(timer);
      }
    })
  );

  return { sent: delivered.some(Boolean), channel };
}

/**
 * Showroom visit appointment request.
 */
export function buildBookingAlert(input: {
  id: string;
  customerName: string;
  customerPhone: string;
  date: string;
  timeSlot: string;
  interest: string;
  notes?: string | null;
}): AdminAlert {
  return {
    title: 'New showroom appointment - Kundan Gold',
    lines: [
      `Booking ID: ${input.id}`,
      `Customer: ${input.customerName} (${input.customerPhone})`,
      `Date: ${input.date} at ${input.timeSlot}`,
      `Interested in: ${input.interest}`,
      input.notes ? `Notes: ${input.notes}` : '',
    ],
  };
}

/**
 * Cart reservation / order booking, including every selected item.
 */
export function buildOrderAlert(input: {
  orderId: string;
  customerName: string;
  customerPhone: string;
  items: Array<{
    productName: string;
    productId: string;
    metal: string;
    purity: string;
    weightInGrams: number;
    quantity: number;
    totalEstimatedPrice: number;
  }>;
  totalWeightGrams: number;
  totalEstimatedAmount: number;
  paymentMethod: string;
  notes?: string | null;
}): AdminAlert {
  const itemLines = input.items.map((item, index) => {
    const size = item.quantity > 1 ? ` x ${item.quantity}` : '';
    return `${index + 1}. ${item.productName} (${item.productId})${size} - ${item.purity} ${item.metal}, ${item.weightInGrams}g, ${formatRupees(item.totalEstimatedPrice)}`;
  });

  return {
    title: 'New booking reservation - Kundan Gold',
    lines: [
      `Order ID: ${input.orderId}`,
      `Customer: ${input.customerName} (${input.customerPhone})`,
      '',
      'Selected items:',
      ...itemLines,
      '',
      `Total weight: ${input.totalWeightGrams}g`,
      `Estimated total: ${formatRupees(input.totalEstimatedAmount)}`,
      `Payment mode: ${input.paymentMethod.replace('_', ' ').toUpperCase()}`,
      input.notes ? `Notes: ${input.notes}` : '',
    ],
  };
}
