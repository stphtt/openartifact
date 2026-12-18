/**
 * Serialize changes to a user's artifact library across Worker instances. D1 and R2
 * cannot share a transaction. Hold the claim until every storage operation settles.
 * @param {Ctx} c
 * @param {number} userId
 * @param {() => Promise<Response | void>} run
 */
export async function withArtifactMutation(c, userId, run) {
	const claim = await c.env.DB.prepare(`
		INSERT INTO artifact_mutation_claims (user_id)
		SELECT id FROM users WHERE id = ?
		ON CONFLICT (user_id) DO NOTHING
	`).bind(userId).run();
	if (!claim.meta.changes) {
		const owner = await c.env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(userId).first();
		return owner ? c.json({ error: 'another library change is in progress' }, 409) : c.json({ error: 'not found' }, 404);
	}
	try {
		return await run();
	} finally {
		await c.env.DB.prepare('DELETE FROM artifact_mutation_claims WHERE user_id = ?').bind(userId).run();
	}
}

/** @param {Ctx} c @param {import('hono').Next} next */
export async function serializeArtifactMutations(c, next) {
	if (c.req.method === 'GET' || c.req.method === 'HEAD' || c.req.method === 'OPTIONS') return next();
	return withArtifactMutation(c, c.get('user').id, next);
}
