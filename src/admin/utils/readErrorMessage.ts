function readMessageValue(value: unknown): string | null {
  if (typeof value === 'string') {
    return value.trim() || null;
  }

  if (!value || typeof value !== 'object') {
    return null;
  }

  if (Array.isArray(value)) {
    const messages = value
      .map((item) => readMessageValue(item))
      .filter((message): message is string => Boolean(message));
    return messages.length > 0 ? messages.join(', ') : null;
  }

  const record = value as Record<string, unknown>;
  const directMessage = readMessageValue(record.message) || readMessageValue(record.error);
  if (directMessage) return directMessage;

  if (Array.isArray(record.issues) && record.issues.length > 0) {
    const issue = record.issues[0] as Record<string, unknown>;
    const issueMessage = readMessageValue(issue.message);
    if (!issueMessage) return null;

    const path = Array.isArray(issue.path) ? issue.path.map(String).join('.') : '';
    return path ? `${path}: ${issueMessage}` : issueMessage;
  }

  return null;
}

/**
 * Read the most descriptive error message available from a Response object.
 * Falls back to the supplied default if the body is missing or unparseable.
 */
export async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.clone().json()) as unknown;
    const message = readMessageValue(data);
    if (message) return message;
  } catch {
    // body was not JSON — try text below
  }
  try {
    const text = (await res.text()).trim();
    if (text && text.length < 500) return text;
  } catch {
    // ignore
  }
  return `${fallback} (HTTP ${res.status})`;
}
