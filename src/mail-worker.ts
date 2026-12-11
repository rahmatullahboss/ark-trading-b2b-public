import PostalMime from 'postal-mime';
import {
  createInquiryMessage,
  ensureInquiryMailboxSchema,
  normalizeParsedInboundEmail,
  upsertInquiryFromInboundEmail,
} from './lib/inquiryMailbox';

type PostalMimeAddress = {
  address?: string;
  name?: string;
};

type PostalMimeEmail = {
  from?: PostalMimeAddress;
  replyTo?: PostalMimeAddress[];
  subject?: string;
  text?: string;
  html?: string;
  messageId?: string;
  inReplyTo?: string;
  references?: string[];
  headers?: Array<{ key?: string; value?: string }>;
};

type MailEnv = {
  DB: D1Database;
  FORWARD_TO_EMAIL?: string;
};

function normalizeForwardAddress(value?: string): string {
  return (value || '').trim().toLowerCase();
}

async function parseInboundEmail(message: ForwardableEmailMessage): Promise<PostalMimeEmail> {
  const parser = new PostalMime();
  const rawEmail = await new Response(message.raw).arrayBuffer();
  return parser.parse(rawEmail) as Promise<PostalMimeEmail>;
}

export default {
  async email(message: ForwardableEmailMessage, env: MailEnv, ctx: ExecutionContext) {
    await ensureInquiryMailboxSchema(env.DB);

    let parsed: PostalMimeEmail;
    try {
      parsed = await parseInboundEmail(message);
    } catch (error) {
      console.error('[Mail Worker] Failed to parse inbound email', error);
      message.setReject('Could not parse inbound email.');
      return;
    }

    const normalized = normalizeParsedInboundEmail(parsed);
    if (!normalized.senderEmail) {
      message.setReject('Missing sender email.');
      return;
    }

    const inquiry = await upsertInquiryFromInboundEmail(env.DB, normalized);
    await createInquiryMessage(env.DB, {
      inquiryId: inquiry.id,
      direction: 'inbound',
      channel: 'email',
      subject: normalized.subject || null,
      bodyText: normalized.bodyText || normalized.subject || 'Inbound email received.',
      bodyHtml: normalized.bodyHtml || null,
      senderEmail: normalized.senderEmail,
      senderName: normalized.senderName || null,
      recipientEmail: message.to,
      providerMessageId: normalized.providerMessageId || null,
      inReplyTo: normalized.inReplyTo || null,
      rawPayloadJson: normalized.rawPayload,
    });

    await env.DB.prepare('UPDATE inquiries SET is_read = 0 WHERE id = ?').bind(inquiry.id).run();

    const forwardTo = normalizeForwardAddress(env.FORWARD_TO_EMAIL);
    if (forwardTo && forwardTo !== normalizeForwardAddress(message.to)) {
      ctx.waitUntil(
        message.forward(forwardTo).catch((error) => {
          console.error('[Mail Worker] Forward failed', error);
        }),
      );
    }
  },
};
