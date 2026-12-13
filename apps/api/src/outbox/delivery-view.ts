/**
 * What the admin's Email delivery screen may show about a queued email (ADM-20 follow-up). Subjects name applicants
 * and enquirers, mail-server errors quote addresses, and acknowledgements go to members of the public, so the screen
 * gets a type label, an error category with its code, and a masked address for public recipients. Nothing free-text.
 */

/** A label per template: what kind of email it is, never what it says. */
export const OUTBOX_TEMPLATE_LABELS: Record<string, string> = {
    'lead-staff': 'Staff notification: new enquiry',
    'lead-ack': 'Receipt to enquirer',
    'quote-staff': 'Staff notification: estimator quote request',
    'quote-ack': 'Receipt to quote requester (estimator)',
    'quote-request-staff': 'Staff notification: quote request',
    'quote-request-ack': 'Receipt to quote requester',
    'application-staff': 'Staff notification: new job application',
    'application-ack': 'Receipt to job applicant',
};

/** Templates whose recipient is a member of the public, not staff. */
const PUBLIC_RECIPIENT = /-ack$/;

export function deliveryTypeLabel(template: string | null): string {
    return (template && OUTBOX_TEMPLATE_LABELS[template]) || 'Other email';
}

/** `sara.h@gmail.com` → `s•••@gmail.com` for public recipients; staff inboxes stay readable. */
export function deliveryRecipient(template: string | null, to: string | null): string | null {
    if (!to) return null;
    if (!template || !PUBLIC_RECIPIENT.test(template)) return to;
    const at = to.lastIndexOf('@');
    return at > 0 ? `${to[0]}•••${to.slice(at)}` : '•••';
}

const CATEGORIES: { label: string; test: RegExp }[] = [
    { label: 'Mail server unreachable', test: /ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EHOSTUNREACH|ECONNRESET|ESOCKET|AggregateError|getaddrinfo|timed? ?out/i },
    { label: 'Mail server sign-in failed', test: /EAUTH|\b535\b|\b534\b|authentication|invalid login|username and password/i },
    { label: 'Recipient address rejected', test: /\b55[0-3]\b|5\.1\.[0-9]|recipient|mailbox (unavailable|not found)|user unknown|no such user/i },
    { label: 'Sender address rejected', test: /\b5\.7\.1\b.*sender|sender address|not allowed to send|relay(ing)? (denied|not permitted)/i },
    { label: 'Message rejected by the mail server', test: /\b554\b|\b5\.7\.[0-9]\b|spam|policy|blocked|rejected/i },
    { label: 'Mail server busy, will retry', test: /\b4[25][0-9]\b|try again later|rate limit|too many/i },
    { label: 'Email settings missing', test: /not configured|no smtp|missing (smtp|host)|ECONFIG/i },
    { label: 'Email template error', test: /template|handlebars|partial|parse error/i },
    { label: 'Interrupted while sending', test: /^Interrupted while sending$/ },
];

/** A Node error code (ECONNREFUSED) or SMTP reply code (535 / 5.7.8): safe to show, useful to whoever fixes it. */
const CODE = /\b(E[A-Z]{3,15})\b|\b([45]\d\d)\b|\b([45]\.\d{1,3}\.\d{1,3})\b/;

export function describeDeliveryError(lastError: string | null): string | null {
    if (!lastError) return null;
    const category = CATEGORIES.find((c) => c.test.test(lastError))?.label ?? 'Sending failed';
    const match = CODE.exec(lastError);
    const code = match ? (match[1] ?? match[2] ?? match[3]) : null;
    return code ? `${category} (${code})` : category;
}
