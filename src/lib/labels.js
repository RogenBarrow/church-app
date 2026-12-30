// The text (and colours) shown for the enum values stored in the database.
// One place, so every page shows the same words.
//
// The *Classes go on a badge:  <span class={['badge', serviceStatusClasses[status]]}>
// A badge always shows the words too, never the colour alone.

/** @type {Record<string, string>} */
export const assignmentStatusLabels = {
	pending: 'Not answered yet',
	accepted: 'Accepted',
	declined: 'Declined'
};

/** @type {Record<string, string>} */
export const assignmentStatusClasses = {
	pending: 'bg-accent-100 text-accent-800',
	accepted: 'bg-green-100 text-green-800',
	declined: 'bg-red-100 text-red-800'
};

/** @type {Record<string, string>} */
export const serviceStatusLabels = {
	draft: 'Draft',
	submitted: 'Submitted for approval',
	approved: 'Approved'
};

/** @type {Record<string, string>} */
export const serviceStatusClasses = {
	draft: 'bg-accent-100 text-accent-800',
	submitted: 'bg-brand-100 text-brand-800',
	approved: 'bg-green-100 text-green-800'
};

/** @type {Record<string, string>} */
export const rsvpLabels = {
	going: 'Going',
	maybe: 'Maybe',
	not_going: "Can't go"
};

/** @type {Record<string, string>} */
export const rsvpClasses = {
	going: 'bg-green-100 text-green-800',
	maybe: 'bg-accent-100 text-accent-800',
	not_going: 'bg-slate-200 text-slate-800'
};

/** @type {Record<string, string>} */
export const roleLabels = {
	member: 'Member',
	administrator: 'Administrator',
	pastor: 'Pastor'
};
