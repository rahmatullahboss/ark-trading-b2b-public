import type { Env } from '../worker';

export type PartnerRecord = {
  id: string;
  name: string;
  logo_url: string | null;
  link_url: string;
};

export function resolvePartnersDb(runtimeEnv?: Partial<Env> | null): D1Database | null {
  return runtimeEnv?.DB ?? null;
}

export async function getActivePartners(db: D1Database | null): Promise<PartnerRecord[]> {
  if (!db) return [];

  const { results } = await db.prepare(
    'SELECT id, name, logo_url, link_url FROM partners WHERE is_active = 1 ORDER BY sort_order ASC, created_at DESC'
  ).all<PartnerRecord>();

  return results ?? [];
}
