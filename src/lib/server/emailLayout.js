// The look of every email, in the style of the app: the navy strip with the
// logo, a small orange label, a heavy uppercase title, one orange button.
//
// Used in two places, so all emails look the same:
//   notifications.js        the emails the app sends itself
//   scripts/auth-emails.js  the templates for Supabase (invitation, password)
//
// Email programs understand far less than a browser: no stylesheet, no
// classes, and Outlook even ignores padding on a link. So this is built the
// old way: tables, and a style="…" on every element. The colours of
// src/routes/layout.css are written out here.

import { church } from '../church.js';

const NAVY = '#002e53';
const ORANGE = '#ff6f0d';
const BUTTON = '#c95100'; // the darker orange: white text on it is easy to read
const LABEL = '#b54900';
const INK = '#0b2238';
const MUTED = '#5b6878';
const PAPER = '#f6f5f2';
const LINE = '#e3e1db';
const FONT = "'Avenir Next',Avenir,'Nunito Sans','Segoe UI',Helvetica,Arial,sans-serif";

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
 * `paragraphs` and `note` may contain HTML (<strong>), so anything typed by
 * people must go through escapeHtml first.
 *
 * @param {{
 *   origin: string,
 *   label: string,
 *   title: string,
 *   paragraphs: string[],
 *   button?: { label: string, url: string } | null,
 *   note?: string
 * }} content
 *
 * origin: where the app lives, for the logo.
 * label: the small orange line above the title.
 * note: small grey text under the button.
 */
export function emailHtml({ origin, label, title, paragraphs, button, note }) {
	const body = paragraphs
		.map(
			(p) =>
				`<p style="margin:0 0 14px;font-family:${FONT};font-size:16px;line-height:1.6;color:${INK}">${p}</p>`
		)
		.join('\n							');

	// The colour is on the cell AND on the link: Outlook uses the first, the
	// others the second
	const link = button
		? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 8px">
								<tr>
									<td bgcolor="${BUTTON}" style="border-radius:12px;background-color:${BUTTON}">
										<a href="${escapeHtml(button.url)}" style="display:inline-block;padding:14px 26px;border-radius:12px;background-color:${BUTTON};font-family:${FONT};font-size:16px;font-weight:800;line-height:1.2;color:#ffffff;text-decoration:none">${escapeHtml(button.label)}</a>
									</td>
								</tr>
							</table>`
		: '';

	const small = note
		? `<p style="margin:18px 0 0;padding-top:16px;border-top:1px solid ${LINE};font-family:${FONT};font-size:14px;line-height:1.6;color:${MUTED}">${note}</p>`
		: '';

	// The logo has its own navy background, so it also reads well in a mail
	// program that turns the email dark. Many programs hide pictures at first:
	// then the alt text shows, styled to look like the name.
	return `<!doctype html>
<html lang="pap">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>${escapeHtml(title)}</title>
	</head>
	<body style="margin:0;padding:0;background-color:${PAPER}">
		<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAPER}" style="background-color:${PAPER}">
			<tr>
				<td align="center" style="padding:28px 14px">
					<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;border:1px solid ${LINE};border-radius:20px;border-collapse:separate;overflow:hidden;background-color:#ffffff">
						<tr>
							<td bgcolor="${NAVY}" style="padding:22px 32px;background-color:${NAVY};border-bottom:4px solid ${ORANGE};border-radius:19px 19px 0 0">
								<img src="${escapeHtml(origin)}/email-logo.png" width="132" height="36" alt="ARISE" style="display:block;border:0;font-family:${FONT};font-size:26px;font-weight:900;line-height:36px;letter-spacing:1px;color:#ffffff" />
							</td>
						</tr>
						<tr>
							<td style="padding:32px 32px 30px">
							<p style="margin:0 0 10px;font-family:${FONT};font-size:12px;font-weight:800;letter-spacing:2px;line-height:1.4;text-transform:uppercase;color:${LABEL}"><span style="color:${ORANGE}">&mdash;</span>&nbsp; ${escapeHtml(label)}</p>
							<h1 style="margin:0 0 18px;font-family:${FONT};font-size:28px;font-weight:900;line-height:1.1;text-transform:uppercase;color:${NAVY}">${escapeHtml(title)}</h1>
							${body}
							${link}
							${small}
							</td>
						</tr>
					</table>
					<p style="max-width:560px;margin:18px auto 0;font-family:${FONT};font-size:13px;line-height:1.6;color:${MUTED}">
						<strong style="color:${LABEL}">${escapeHtml(church.tagline)}</strong><br />
						Bo ta haña e email aki for di e app di ARISE.
					</p>
				</td>
			</tr>
		</table>
	</body>
</html>
`;
}
