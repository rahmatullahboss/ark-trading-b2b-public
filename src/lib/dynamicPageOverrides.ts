export type DynamicOverrideEntry = {
  slug: string;
  key: string;
  value: string;
};

function normalizeToken(value: string): string {
  return value.trim().toLowerCase();
}

export function parseDynamicOverrideEntries(value: string): DynamicOverrideEntry[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split('|').map((part) => part.trim()))
    .filter((parts) => parts.length >= 3)
    .map(([slug, key, ...rest]) => ({
      slug: normalizeToken(slug),
      key: normalizeToken(key),
      value: rest.join('|').trim(),
    }))
    .filter((entry) => entry.slug && entry.key && entry.value);
}

export function getDynamicOverrideBySlug(
  slug: string,
  value: string,
): Record<string, string> {
  const normalizedSlug = normalizeToken(slug);

  return parseDynamicOverrideEntries(value).reduce<Record<string, string>>((accumulator, entry) => {
    if (entry.slug === normalizedSlug) {
      accumulator[entry.key] = entry.value;
    }

    return accumulator;
  }, {});
}

const BLOCK_LABELS = new Set(['question', 'answer', 'text']);

export function getDynamicOverrideBlocks(
  slug: string,
  value: string,
  key: string,
): string[][] {
  const normalizedSlug = normalizeToken(slug);
  const normalizedKey = normalizeToken(key);

  const matchingLines = value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split('|').map((part) => part.trim()))
    .filter((parts) => parts.length >= 4)
    .filter(([entrySlug, entryKey]) => (
      normalizeToken(entrySlug) === normalizedSlug &&
      normalizeToken(entryKey) === normalizedKey
    ));

  const blocks: string[][] = [];
  let pendingQuestion: string | null = null;

  for (const parts of matchingLines) {
    const [, , ...rest] = parts;

    // Labeled format: slug|key|label|content  (3rd element is a known label)
    if (BLOCK_LABELS.has(rest[0])) {
      const label = rest[0];
      const content = rest.slice(1).join('|').trim();
      if (!content) continue;

      if (label === 'question') {
        pendingQuestion = content;
      } else if (label === 'answer') {
        blocks.push(pendingQuestion ? [pendingQuestion, content] : [content]);
        pendingQuestion = null;
      } else {
        blocks.push([content]);
      }
    } else {
      // Inline format: slug|key|val1|val2  (exactly 4 parts)
      const content = rest.filter(Boolean);
      if (content.length > 0) blocks.push(content);
    }
  }

  if (pendingQuestion) blocks.push([pendingQuestion]);

  return blocks;
}
