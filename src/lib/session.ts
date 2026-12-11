/**
 * Session helper — KV-first with D1 fallback.
 *
 * Strategy:
 *  - Reads: try KV (fast, edge-cached). On null/error → query D1 sessions table.
 *  - Writes: write to KV (best-effort) AND D1 (always). If KV write quota is
 *    exhausted the session is still valid via D1.
 *  - Deletes: delete from both KV and D1.
 *
 * This ensures the site stays fully operational even when the KV free-tier
 * write/read quota is exhausted.
 */

/** Get userId for a sessionId — KV first, D1 fallback. */
export async function getSession(
  kv: KVNamespace,
  db: D1Database,
  sessionId: string,
): Promise<string | null> {
  // 1. Fast path: KV edge cache
  try {
    const kvUserId = await kv.get(sessionId);
    if (kvUserId) return kvUserId;
  } catch (err) {
    console.warn('[session] KV.get failed, falling back to D1:', err);
  }

  // 2. Fallback: D1 session table
  try {
    const row = await db
      .prepare('SELECT user_id, expires_at FROM sessions WHERE id = ?')
      .bind(sessionId)
      .first<{ user_id: string; expires_at: number }>();

    if (!row) return null;

    // Honour expiry (D1 has no built-in TTL)
    if (row.expires_at < Math.floor(Date.now() / 1000)) {
      // Clean up expired session lazily (non-blocking)
      db.prepare('DELETE FROM sessions WHERE id = ?').bind(sessionId).run().catch(() => {});
      return null;
    }

    return row.user_id;
  } catch (err) {
    console.error('[session] D1 fallback failed:', err);
    return null;
  }
}

/** Create a session — writes to KV (best-effort) AND D1 (authoritative). */
export async function putSession(
  kv: KVNamespace,
  db: D1Database,
  sessionId: string,
  userId: string,
  ttlSeconds: number,
): Promise<void> {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;

  // KV write (best-effort — quota may be exhausted)
  try {
    await kv.put(sessionId, userId, { expirationTtl: ttlSeconds });
  } catch (err) {
    console.warn('[session] KV.put failed (quota?), session stored in D1 only:', err);
  }

  // D1 write (always) — UPSERT so re-login refreshes expiry
  try {
    await db
      .prepare(
        `INSERT INTO sessions (id, user_id, expires_at)
         VALUES (?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET user_id = excluded.user_id, expires_at = excluded.expires_at`,
      )
      .bind(sessionId, userId, expiresAt)
      .run();
  } catch (err) {
    console.error('[session] D1.put failed:', err);
  }
}

/** Delete a session from both KV and D1. */
export async function deleteSession(
  kv: KVNamespace,
  db: D1Database,
  sessionId: string,
): Promise<void> {
  await Promise.allSettled([
    kv.delete(sessionId),
    db.prepare('DELETE FROM sessions WHERE id = ?').bind(sessionId).run(),
  ]);
}
