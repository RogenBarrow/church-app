// Makes the emails that Supabase sends for us, in the same look as the app's
// own emails:
//
//   pnpm emails
//
// They land in supabase/templates/. Supabase doesn't read them from there:
// copy each one into the dashboard (Authentication → Email Templates).
//
// {{ .SiteURL }} and {{ .TokenHash }} are filled in by Supabase. Never put
// such a pair of braces inside another pair: Supabase then refuses the whole
// template and quietly sends its own standard email.

import { mkdirSync, writeFileSync } from 'node:fs';
import { emailHtml } from '../src/lib/server/emailLayout.js';

const FOLDER = new URL('../supabase/templates/', import.meta.url);

/** The link: to the page /auth/confirm of the app, with what it needs to log in */
const link = (/** @type {string} */ type, next = '/set-password') =>
	`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=${type}&next=${next}`;

const ONCE = 'E link ta traha un biaha so, i despues di un tempu e ta vense.';

export const templates = {
	// Dashboard: "Invite user"
	invite: {
		label: 'Invitashon',
		title: 'Bon biní na ARISE',
		paragraphs: [
			'Bo ta invitá pa usa e app di ARISE. Den e app bo ta mira ki dia bo ta sirbi, bo ta laga nos sa si bo por, i bo ta mira e programa i e eventonan.',
			'Primi riba e boton pa habri bo kuenta i skohe un kontraseña.'
		],
		button: { label: 'Aseptá e invitashon', url: link('invite') },
		note: `${ONCE} Si bo no tabata spera e invitashon aki, bo no mester hasi nada.`
	},
	// Dashboard: "Reset password"
	recovery: {
		label: 'Bo kuenta',
		title: 'Kontraseña nobo',
		paragraphs: ['Primi riba e boton pa skohe un kontraseña nobo pa e app di ARISE.'],
		button: { label: 'Skohe un kontraseña', url: link('recovery') },
		note: `${ONCE} Si no ta abo a pidi esaki, bo no mester hasi nada: bo kontraseña ta keda meskos.`
	},
	// Dashboard: "Confirm sign up"
	confirmation: {
		label: 'Bo kuenta',
		title: 'Konfirmá bo email',
		paragraphs: [
			'Danki pa registrá den e app di ARISE. Primi riba e boton pa konfirmá ku e adrès di email aki ta di bo.',
			'Despues un pastor òf atministradó ta habri bo akseso. Bo ta haña un email ora esei ta kla.'
		],
		button: { label: 'Konfirmá mi email', url: link('email', '/') },
		note: `${ONCE} Si no ta abo a registrá, bo no mester hasi nada.`
	}
};

/** @param {keyof typeof templates} name */
export const render = (name) => emailHtml({ origin: '{{ .SiteURL }}', ...templates[name] });

// Only when started with `pnpm emails`, not when a test imports this file
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop() ?? '')) {
	mkdirSync(FOLDER, { recursive: true });
	for (const name of /** @type {(keyof typeof templates)[]} */ (Object.keys(templates))) {
		writeFileSync(new URL(`${name}.html`, FOLDER), render(name));
		console.log(`supabase/templates/${name}.html`);
	}
}
