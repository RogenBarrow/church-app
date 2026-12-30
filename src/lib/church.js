// The fixed parts of the brand, the same on every screen (also on the login
// page, where nobody is logged in yet). What leaders can edit (vision,
// mission, values, contact, service times) is in the database: see the
// tables church_identity and service_times, and the Identidat screen.

export const church = {
	tagline: 'Di disipulo pa embahador',

	pillars: [
		{ name: 'Transformá', icon: 'transform' },
		{ name: 'Empoderá', icon: 'torch' },
		{ name: 'Manifestá', icon: 'crown' }
	]
};
