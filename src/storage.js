/** D1 allows at most 100 bound parameters per query, so id lists are sent in chunks below that. */
var PARAM_CHUNK = 90;
/** R2 deletes at most 1000 keys per call. */
var R2_DELETE_CHUNK = 1e3;
function chunks(arr, size = PARAM_CHUNK) {
	const out = [];
	for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
	return out;
}
async function deleteKeys(bucket, keys) {
	for (const part of chunks(keys, R2_DELETE_CHUNK)) await bucket.delete(part);
}
/** Removes every object and row for the given artifacts. Objects first, so a crash leaves rows that still point at nothing rather than orphaned bytes. */
async function deleteAllFiles(env, artifactIds) {
	for (const ids of chunks(artifactIds)) {
		const placeholders = ids.map(() => "?").join(",");
		const { results } = await env.DB.prepare(`SELECT r2_key FROM artifact_files WHERE artifact_id IN (${placeholders})`).bind(...ids).all();
		await deleteKeys(env.BUCKET, results.map((r) => r.r2_key));
		await env.DB.prepare(`DELETE FROM artifact_files WHERE artifact_id IN (${placeholders})`).bind(...ids).run();
	}
}

export { chunks, deleteAllFiles, deleteKeys };
