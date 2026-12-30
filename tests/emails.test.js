// Tests the emails: the shared layout, and the templates for Supabase.
//   pnpm test

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { render, templates } from '../scripts/auth-emails.js';
import { emailHtml, escapeHtml } from '../src/lib/server/emailLayout.js';

const names = /** @type {(keyof typeof templates)[]} */ (Object.keys(templates));

test('the files in supabase/templates are up to date (run: pnpm emails)', () => {
	for (const name of names) {
		const file = new URL(`../supabase/templates/${name}.html`, import.meta.url);
		assert.equal(readFileSync(file, 'utf8'), render(name), name);
	}
});

test('Supabase can read the templates', () => {
	for (const name of names) {
		const html = render(name);
		// Take out every correct {{ .Name }}: no brace may be left. One pair inside
		// another makes Supabase refuse the template.
		const rest = html.replace(/\{\{ \.(SiteURL|TokenHash) \}\}/g, '');
		assert.ok(!/[{}]/.test(rest), `${name} has a stray brace`);
		assert.match(
			html,
			/href="\{\{ \.SiteURL \}\}\/auth\/confirm\?token_hash=\{\{ \.TokenHash \}\}/
		);
	}
});

test('text typed by people cannot become HTML', () => {
	const html = emailHtml({
		origin: 'https://example.com',
		label: 'x',
		title: '<script>',
		paragraphs: [escapeHtml('<b>Hope</b> & "joy"')],
		button: { label: 'Go', url: 'https://example.com/?a=1&b="x"' }
	});
	assert.ok(!html.includes('<script>'));
	assert.ok(html.includes('&lt;b&gt;Hope&lt;/b&gt; &amp; &quot;joy&quot;'));
	assert.ok(html.includes('?a=1&amp;b=&quot;x&quot;'));
});
