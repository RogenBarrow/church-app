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
 * Text typed by people (a name, a theme) goes into the HTML of the email.
 * These five characters mean something in HTML, so they are replaced by
 * their harmless spelling: a theme like "<b>Hope</b>" is shown as typed,
 * not acted on.
 * @param {string | null | undefined} text
 */
export function escapeHtml(text) {
	return String(text ?? '')
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

/**
 * The look of every email: the name of the church, a title, a few
 * paragraphs, and at most one button.
 *
 * Email programs understand far less CSS than a browser: no stylesheet, no
 * classes. So every element carries its own style="…", and the colours of
 * the brand are written out (navy #002E53, orange #FF6F0D).
 *
 * `paragraphs` may contain HTML (<strong>), so anything typed by people
 * must go through escapeHtml first.
 *
 * @param {{
 *   title: string,
 *   paragraphs: string[],
 *   button?: { label: string, url: string } | null
 * }} content
 */
export function emailHtml({ title, paragraphs, button }) {
	const body = paragraphs
		.map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5;color:#1e293b">${p}</p>`)
		.join('');

	const link = button
		? `<p style="margin:22px 0 6px">
				<a href="${escapeHtml(button.url)}" style="display:inline-block;background:#FF6F0D;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none;padding:11px 20px;border-radius:12px">${escapeHtml(button.label)}</a>
			</p>`
		: '';

	return `<!doctype html>
<html lang="pap">
	<body style="margin:0;padding:24px 12px;background:#f6f5f2;font-family:'Avenir Next',Avenir,'Segoe UI',Helvetica,Arial,sans-serif">
		<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:10px;border-top:4px solid #FF6F0D;padding:26px 24px">
			<p style="margin:0 0 18px;font-size:13px;font-weight:bold;letter-spacing:2px;color:#002E53">ARISE</p>
			<h1 style="margin:0 0 16px;font-size:21px;line-height:1.3;color:#002E53">${escapeHtml(title)}</h1>
			${body}
			${link}
		</div>
		<p style="max-width:520px;margin:14px auto 0;font-size:12px;line-height:1.5;color:#64748b;text-align:center">
			Bo ta haña e email aki pasobra bo ta parti di un departamento òf un programa di ARISE.
		</p>
	</body>
</html>`;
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
