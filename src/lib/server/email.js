// Sending an email through Mailtrap (Email Sending).
//
// Mailtrap has an HTTP API: one POST request with the email as JSON, and a
// secret token that proves the request comes from us. No extra package is
// needed: Node's own fetch() does it.
//
// This file lives in $lib/server, so SvelteKit refuses to bundle it into
// browser code: the token can never leak to a visitor.
//
// Settings (in .env, see .env.example):
//   MAILTRAP_API_TOKEN   the token (Mailtrap → Sending Domains → Integration → API)
//   MAIL_FROM            the sender, an address at your verified domain
//   MAIL_FROM_NAME       the name shown next to it (default: ARISE)
//
// Without the token or the sender nothing is sent: the email is written to
// the server's log instead, and the app works as before. Handy on a laptop,
// where you don't want test clicks to email real people.

import { env } from '$env/dynamic/private';

const MAILTRAP_URL = 'https://send.api.mailtrap.io/api/send';

/** Is sending set up on this server? */
export function canSendEmail() {
	return Boolean(env.MAILTRAP_API_TOKEN && env.MAIL_FROM);
}

/**
 * Sends one email. Never throws: a notification that fails must not undo or
 * block what the user was doing (approving a service, picking a member).
 * The caller gets told how it went.
 *
 * `text` is the email as plain text (for email programs without HTML),
 * `html` the same email with the look. `category` is a label, to tell the
 * kinds of email apart in Mailtrap's statistics.
 *
 * @param {{
 *   to: string,
 *   toName?: string | null,
 *   subject: string,
 *   text: string,
 *   html: string,
 *   category?: string
 * }} email
 * @returns {Promise<'sent' | 'not-configured' | 'failed'>}
 */
export async function sendEmail({ to, toName, subject, text, html, category }) {
	if (!canSendEmail()) {
		console.info(`[email not sent: Mailtrap is not set up] to ${to}: ${subject}\n${text}\n`);
		return 'not-configured';
	}

	try {
		const response = await fetch(MAILTRAP_URL, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${env.MAILTRAP_API_TOKEN}`,
				'Content-Type': 'application/json',
				// Mailtrap may block requests that don't say who they are
				'User-Agent': 'church-app'
			},
			body: JSON.stringify({
				from: { email: env.MAIL_FROM, name: env.MAIL_FROM_NAME || 'ARISE' },
				to: [toName ? { email: to, name: toName } : { email: to }],
				subject,
				text,
				html,
				category
			}),
			// Don't keep the user waiting forever if Mailtrap doesn't answer
			signal: AbortSignal.timeout(8000)
		});

		if (!response.ok) {
			// Mailtrap answers { success: false, errors: [...] }. Logged for
			// whoever runs the server; the address is not: logs get shared.
			console.error(`[email failed] ${response.status} ${await response.text()}`);
			return 'failed';
		}

		return 'sent';
	} catch (cause) {
		console.error('[email failed]', cause);
		return 'failed';
	}
}
