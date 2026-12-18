/**
* Every dir summary's column list. `content_updated_at` is the newest artifact anywhere in the
* subtree; the walk is capped at MAX_DIR_DEPTH like every other recursive helper in this file.
*/
var DIR_COLUMNS = `d.id, d.name, d.parent_id, d.created_at, d.is_home, (SELECT COUNT(*) FROM artifacts a WHERE a.dir_id = d.id AND a.archived_at IS NULL) AS artifact_count, (WITH RECURSIVE sub(id, n) AS (SELECT d.id, 1 UNION ALL SELECT c.id, sub.n + 1 FROM dirs c JOIN sub ON c.parent_id = sub.id WHERE sub.n < 5) SELECT MAX(a.content_updated_at) FROM artifacts a JOIN sub ON a.dir_id = sub.id WHERE a.archived_at IS NULL) AS content_updated_at`;
/**
* Every recursive step carries a counter capped at MAX_DIR_DEPTH, so a walk terminates on any
* table contents — including a parent cycle that no legal write can produce but a corrupt row
* could. Termination must not depend on the data being well formed: a looping CTE would wedge
* every route touching that branch, with no way to repair it through the API.
*/
/** 1 for a root dir, 0 if the dir does not exist. */
async function dirDepth(db, id) {
	return (await db.prepare(`WITH RECURSIVE up(id, parent_id, n) AS (SELECT id, parent_id, 1 FROM dirs WHERE id = ? UNION ALL SELECT d.id, d.parent_id, up.n + 1 FROM dirs d JOIN up ON d.id = up.parent_id WHERE up.n < 5) SELECT MAX(n) AS depth FROM up`).bind(id).first())?.depth ?? 0;
}
/** Ancestors of the dir, root first, excluding the dir itself. */
async function ancestorDirs(db, id) {
	const { results } = await db.prepare(`WITH RECURSIVE up(id, parent_id, n) AS (SELECT id, parent_id, 0 FROM dirs WHERE id = ? UNION ALL SELECT d.id, d.parent_id, up.n + 1 FROM dirs d JOIN up ON d.id = up.parent_id WHERE up.n < 5 ) SELECT ${DIR_COLUMNS} FROM up JOIN dirs d ON d.id = up.id WHERE up.n > 0 ORDER BY up.n DESC`).bind(id).all();
	return results;
}
/** Ids of every dir below the given one, excluding it. */
async function descendantDirIds(db, id) {
	const { results } = await db.prepare(`WITH RECURSIVE down(id, n) AS (SELECT id, 1 FROM dirs WHERE parent_id = ? UNION ALL SELECT d.id, down.n + 1 FROM dirs d JOIN down ON d.parent_id = down.id WHERE down.n < 5) SELECT DISTINCT id FROM down`).bind(id).all();
	return results.map((r) => r.id).filter((child) => child !== id);
}
/**
* Renames and re-parents in one statement, refusing (false) when the new parent is the dir itself
* or sits inside its subtree. The guard has to live in the UPDATE: a separate read-then-write lets
* two concurrent moves each see a legal tree and together commit a cycle.
*/
async function updateDirPlacement(db, id, name, parentId) {
	return (await db.prepare(`WITH RECURSIVE down(id, n) AS (SELECT id, 1 FROM dirs WHERE id = ? UNION ALL SELECT d.id, down.n + 1 FROM dirs d JOIN down ON d.parent_id = down.id WHERE down.n < 5) UPDATE dirs SET name = ?, parent_id = ? WHERE id = ? AND (? IS NULL OR ? NOT IN (SELECT id FROM down))`).bind(id, name, parentId, id, parentId, parentId).run()).meta.changes > 0;
}
/** Levels the subtree occupies: 1 for a leaf. A move fits when depth(target) + height <= MAX_DIR_DEPTH. */
async function subtreeHeight(db, id) {
	return (await db.prepare(`WITH RECURSIVE down(id, n) AS (SELECT id, 1 FROM dirs WHERE id = ? UNION ALL SELECT d.id, down.n + 1 FROM dirs d JOIN down ON d.parent_id = down.id WHERE down.n < 5) SELECT MAX(n) AS height FROM down`).bind(id).first())?.height ?? 0;
}

export { DIR_COLUMNS, ancestorDirs, descendantDirIds, dirDepth, subtreeHeight, updateDirPlacement };
