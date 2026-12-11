import type { MessageBatch, Queue } from '@cloudflare/workers-types';
import {
  buildEmailShell,
  type NewsletterQueueMessage,
  type SubscriberLocale,
} from './lib/newsletter';
import { CONTACT_EMAIL, SITE_DOMAIN } from './lib/config';
import { createEmailAuditEvent, createEmailAuditEvents } from './lib/emailAudit';
import { buildMarketingEmailHtml, sendMarketingEmail, type EmailAttachment } from './routes/marketing';

type ConsumerEnv = {
  DB: D1Database;
  BREVO_API_KEY?: string;
  BREVO_FROM_EMAIL?: string;
  BREVO_FROM_NAME?: string;
  NEWSLETTER_REPLY_TO?: string;
  NEWSLETTER_QUEUE?: Queue<NewsletterQueueMessage>;
};

type Campaign = {
  id: string;
  resource_type: 'product' | 'blog';
  resource_id: string;
  subject_en: string;
  subject_ja: string;
  status: string;
};

type Subscriber = {
  id: string;
  email: string;
  locale: SubscriberLocale;
  unsubscribe_token: string;
};

type Product = {
  id: string;
  name_en: string;
  name_ja: string;
  brand: string | null;
  model: string | null;
  year: string | null;
  price: string | null;
  condition: string | null;
  operating_hours: string | null;
  mileage: string | null;
  thumbnail: string | null;
};

type BlogPost = {
  slug: string;
  title_en: string;
  title_ja: string;
  content_en: string;
  content_ja: string;
};

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function getExcerpt(content: string): string {
  return `${stripTags(content).slice(0, 220)}${stripTags(content).length > 220 ? '...' : ''}`;
}

function ensureAbsoluteUrl(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${SITE_DOMAIN}${trimmed}`;
  return `${SITE_DOMAIN}/${trimmed}`;
}

const PRODUCT_CTA_IMAGE_KEY = 'site-view-photos-cta.gif';
const PRODUCT_CTA_IMAGE_VERSION = '20260421a';
const REPRESENTATIVE_IMAGE_VERSION = '20260421c';

async function sendEmail(
  env: ConsumerEnv,
  input: {
    to: string;
    subject: string;
    html: string;
  }
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  if (!env.BREVO_API_KEY) {
    return { ok: false, error: 'BREVO_API_KEY is not configured.' };
  }

  if (!env.BREVO_FROM_EMAIL) {
    return { ok: false, error: 'BREVO_FROM_EMAIL is not configured.' };
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': env.BREVO_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: {
        email: env.BREVO_FROM_EMAIL,
        name: env.BREVO_FROM_NAME || 'Ark Trading',
      },
      to: [{ email: input.to }],
      subject: input.subject,
      htmlContent: input.html,
      replyTo: {
        email: env.NEWSLETTER_REPLY_TO || CONTACT_EMAIL,
      },
    }),
  });

  if (!res.ok) {
    return { ok: false, error: await res.text() };
  }

  const data = (await res.json()) as { messageId?: string };
  return { ok: true, messageId: data.messageId };
}

async function buildCampaignEmail(
  db: D1Database,
  campaign: Campaign,
  subscriber: Subscriber
): Promise<{ subject: string; html: string } | null> {
  if (campaign.resource_type === 'product') {
    const product = await db.prepare(
      `
        SELECT id, name_en, name_ja, brand, model, year, price, condition, operating_hours, mileage, thumbnail, url_slug
        FROM products
        WHERE id = ?
      `
    ).bind(campaign.resource_id).first<Product & { url_slug?: string | null }>();

    if (!product) return null;

    const locale = subscriber.locale;
    const name = locale === 'ja' ? (product.name_ja || product.name_en) : product.name_en;
    const intro =
      locale === 'ja'
        ? 'Ark Tradingの新着在庫情報をお届けします。'
        : 'A new inventory update is available from Ark Trading.';
    const ctaLabel = locale === 'ja' ? '写真を見る' : 'View Photos';
    const representativeImageUrl = `${SITE_DOMAIN}/assets/site-representative-email.jpg?v=${REPRESENTATIVE_IMAGE_VERSION}`;
    const representativeName = 'Mubinul Hoque';
    const representativeTitle = locale === 'ja' ? '輸出サポート' : 'Export Support';
    const ctaImageUrl = `${SITE_DOMAIN}/api/upload/${PRODUCT_CTA_IMAGE_KEY}?v=${PRODUCT_CTA_IMAGE_VERSION}`;
    const productImageUrl = ensureAbsoluteUrl(product.thumbnail);
    
    const bodyHtml = `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%; border-collapse:collapse; margin-bottom:20px;">
        <tr>
          <td style="padding:0 0 16px;">
            ${productImageUrl ? `
            <div style="border-radius:16px; overflow:hidden; border:1px solid #e2e8f0; text-align:center; background:#f8fafc;">
              <img src="${productImageUrl}" alt="${name}" width="608" style="display:block; width:100%; max-width:608px; height:auto; border:0; margin:0 auto; background:#f8fafc;" />
            </div>
            ` : ''}
          </td>
        </tr>
        <tr>
          <td style="padding:0 0 8px;">
            <div style="border-radius:16px; border:1px solid #e2e8f0; background:#ffffff; padding:14px 12px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%; border-collapse:collapse;">
                <tr>
                  <td style="width:108px; vertical-align:middle; padding:0 12px 0 0;">
                    <img src="${representativeImageUrl}" alt="${representativeName}" width="100" style="display:block; width:100px; max-width:100px; height:auto; border:0; margin:0 auto;" />
                  </td>
                  <td style="vertical-align:middle; text-align:left;">
                    <div style="font-size:16px; line-height:1.25; font-weight:700; color:#0f172a;">${representativeName}</div>
                    <div style="font-size:13px; line-height:1.4; color:#64748b;">${representativeTitle}</div>
                  </td>
                </tr>
              </table>
            </div>
          </td>
        </tr>
      </table>
      <div style="font-size:15px; line-height:1.8; color:#0f172a; background: #f8fafc; padding: 18px 16px; border-radius: 16px; border: 1px solid #e2e8f0;">
        <p style="margin:0 0 16px; font-size: 18px; color: #0f172a;"><strong>${name}</strong></p>
        <table style="width: 100%; border-collapse: collapse; font-size: 15px;">
          <tr><td style="padding: 6px 0; color: #475569; width: 40%; border-bottom: 1px solid #e2e8f0;">${locale === 'ja' ? 'メーカー' : 'Brand'}:</td><td style="padding: 6px 0; font-weight: 500; border-bottom: 1px solid #e2e8f0;">${product.brand || '-'}</td></tr>
          <tr><td style="padding: 6px 0; color: #475569; border-bottom: 1px solid #e2e8f0;">${locale === 'ja' ? 'モデル' : 'Model'}:</td><td style="padding: 6px 0; font-weight: 500; border-bottom: 1px solid #e2e8f0;">${product.model || '-'}</td></tr>
          <tr><td style="padding: 6px 0; color: #475569; border-bottom: 1px solid #e2e8f0;">${locale === 'ja' ? '年式' : 'Year'}:</td><td style="padding: 6px 0; font-weight: 500; border-bottom: 1px solid #e2e8f0;">${product.year || '-'}</td></tr>
          ${product.condition ? `<tr><td style="padding: 6px 0; color: #475569; border-bottom: 1px solid #e2e8f0;">${locale === 'ja' ? '状態' : 'Condition'}:</td><td style="padding: 6px 0; font-weight: 500; border-bottom: 1px solid #e2e8f0;">${product.condition}</td></tr>` : ''}
          ${product.operating_hours ? `<tr><td style="padding: 6px 0; color: #475569; border-bottom: 1px solid #e2e8f0;">${locale === 'ja' ? '稼働時間' : 'Hours'}:</td><td style="padding: 6px 0; font-weight: 500; border-bottom: 1px solid #e2e8f0;">${product.operating_hours}</td></tr>` : ''}
          ${product.mileage ? `<tr><td style="padding: 6px 0; color: #475569; border-bottom: 1px solid #e2e8f0;">${locale === 'ja' ? '走行距離' : 'Mileage'}:</td><td style="padding: 6px 0; font-weight: 500; border-bottom: 1px solid #e2e8f0;">${product.mileage}</td></tr>` : ''}
          <tr><td style="padding: 12px 0 0 0; color: #475569;">${locale === 'ja' ? '価格' : 'Price'}:</td><td style="padding: 12px 0 0 0; font-weight: 700; color: #dc2626; font-size: 16px;">${product.price || 'Ask for Price'}</td></tr>
        </table>
      </div>
    `;

    return {
      subject: locale === 'ja' ? campaign.subject_ja : campaign.subject_en,
      html: buildEmailShell({
        locale,
        heading: name,
        intro,
        bodyHtml,
        ctaLabel,
        ctaUrl: `${SITE_DOMAIN}${locale === 'ja' ? '' : '/en'}/inventory/${product.url_slug ?? product.id}`,
        unsubscribeToken: subscriber.unsubscribe_token,
        ctaTheme: 'attention',
        ctaImageUrl,
        ctaImageWidth: 320,
        ctaImageHeight: 108,
      }),
    };
  }

  const post = await db.prepare(
    `
      SELECT slug, title_en, title_ja, content_en, content_ja
      FROM blog_posts
      WHERE id = ?
    `
  ).bind(campaign.resource_id).first<BlogPost>();

  if (!post) return null;

  const locale = subscriber.locale;
  const title = locale === 'ja' ? post.title_ja : post.title_en;
  const excerpt = locale === 'ja' ? getExcerpt(post.content_ja) : getExcerpt(post.content_en);
  const intro =
    locale === 'ja'
      ? 'Ark Tradingの最新情報をお届けします。'
      : 'A new update is available from Ark Trading.';
  const ctaLabel = locale === 'ja' ? '記事を読む' : 'Read the update';
  const bodyHtml = `<p style="margin:0; font-size:15px; line-height:1.8; color:#0f172a;">${excerpt}</p>`;

  return {
    subject: locale === 'ja' ? campaign.subject_ja : campaign.subject_en,
    html: buildEmailShell({
      locale,
      heading: title,
      intro,
      bodyHtml,
      ctaLabel,
      ctaUrl: `${SITE_DOMAIN}${locale === 'ja' ? '' : '/en'}/blog/${post.slug}`,
      unsubscribeToken: subscriber.unsubscribe_token,
    }),
  };
}

async function processCampaign(
  env: ConsumerEnv,
  campaignId: string,
  options?: { type?: 'all'|'group'|'emails', groupId?: string, emails?: string[] }
) {
  const campaign = await env.DB.prepare(
    `
      SELECT id, resource_type, resource_id, subject_en, subject_ja, status
      FROM email_campaigns
      WHERE id = ?
    `
  ).bind(campaignId).first<Campaign>();

  if (!campaign || campaign.status === 'sent') return;

  await env.DB.prepare(
    `UPDATE email_campaigns SET status = 'processing' WHERE id = ?`
  ).bind(campaignId).run();
  await createEmailAuditEvent(env.DB, {
    entityType: 'campaign',
    entityId: campaignId,
    eventType: 'campaign_processing_started',
    campaignId,
    actorType: 'system',
    metadata: {
      resource_type: campaign.resource_type,
      resource_id: campaign.resource_id,
    },
  });

  let subscribersQuery = `
      SELECT id, email, locale, unsubscribe_token
      FROM subscribers
      WHERE status = 'active'
  `;
  const bindings: any[] = [];

  if (options?.type === 'group') {
    if (!options.groupId) {
      console.error('[Newsletter Consumer] Missing groupId for group campaign');
      // Do not fall back to sending to all users. Abort processing.
      await env.DB.prepare(`UPDATE email_campaigns SET status = 'failed', failed_count = 1 WHERE id = ?`).bind(campaignId).run();
      return;
    }
    subscribersQuery = `
      SELECT s.id, s.email, s.locale, s.unsubscribe_token
      FROM subscribers s
      JOIN email_group_members egm ON egm.email = s.email
      WHERE s.status = 'active' AND egm.group_id = ?
    `;
    bindings.push(options.groupId);
  } else if (options?.type === 'emails' && options.emails && options.emails.length > 0) {
    const placeholders = options.emails.map(() => '?').join(',');
    subscribersQuery = `
      SELECT id, email, locale, unsubscribe_token
      FROM subscribers
      WHERE status = 'active' AND email IN (${placeholders})
    `;
    bindings.push(...options.emails);
  }

  subscribersQuery += ` ORDER BY created_at ASC`;

  const subscribers = await env.DB.prepare(subscribersQuery)
    .bind(...bindings)
    .all<Subscriber>();

  const subscriberList = subscribers.results ?? [];

  let sentCount = 0;
  let failedCount = 0;
  const auditEvents: Parameters<typeof createEmailAuditEvents>[1] = [];

  for (const subscriber of subscriberList) {
    const existing = await env.DB.prepare(
      `
        SELECT status
        FROM email_deliveries
        WHERE campaign_id = ? AND subscriber_id = ?
      `
    ).bind(campaignId, subscriber.id).first<{ status: string }>();

    if (existing?.status === 'sent') {
      sentCount += 1;
      auditEvents.push({
        entityType: 'campaign',
        entityId: campaignId,
        eventType: 'campaign_recipient_skipped',
        campaignId,
        email: subscriber.email,
        actorType: 'system',
        metadata: {
          subscriber_id: subscriber.id,
          reason: 'already_sent',
        },
      });
      continue;
    }

    const content = await buildCampaignEmail(env.DB, campaign, subscriber);

    if (!content) {
      failedCount += 1;
      await env.DB.prepare(
        `
          INSERT INTO email_deliveries (id, campaign_id, subscriber_id, email, locale, status, error)
          VALUES (?, ?, ?, ?, ?, 'failed', ?)
          ON CONFLICT(campaign_id, subscriber_id) DO UPDATE SET
            status = 'failed',
            error = excluded.error
        `
      ).bind(
        crypto.randomUUID(),
        campaignId,
        subscriber.id,
        subscriber.email,
        subscriber.locale,
        'Campaign content could not be generated.'
      ).run();
      auditEvents.push({
        entityType: 'campaign',
        entityId: campaignId,
        eventType: 'campaign_recipient_failed',
        campaignId,
        email: subscriber.email,
        actorType: 'system',
        metadata: {
          subscriber_id: subscriber.id,
          error: 'Campaign content could not be generated.',
        },
      });
      continue;
    }

    const result = await sendEmail(env, {
      to: subscriber.email,
      subject: content.subject,
      html: content.html,
    });

    if (result.ok) {
      sentCount += 1;
      await env.DB.batch([
        env.DB.prepare(
          `
            INSERT INTO email_deliveries (id, campaign_id, subscriber_id, email, locale, status, provider_message_id, sent_at)
            VALUES (?, ?, ?, ?, ?, 'sent', ?, CURRENT_TIMESTAMP)
            ON CONFLICT(campaign_id, subscriber_id) DO UPDATE SET
              status = 'sent',
              provider_message_id = excluded.provider_message_id,
              error = NULL,
              sent_at = CURRENT_TIMESTAMP
          `
        ).bind(
          crypto.randomUUID(),
          campaignId,
          subscriber.id,
          subscriber.email,
          subscriber.locale,
          result.messageId || null
        ),
        env.DB.prepare(
          `UPDATE subscribers SET last_sent_at = CURRENT_TIMESTAMP WHERE id = ?`
        ).bind(subscriber.id),
      ]);
      auditEvents.push({
        entityType: 'campaign',
        entityId: campaignId,
        eventType: 'campaign_recipient_sent',
        campaignId,
        email: subscriber.email,
        actorType: 'system',
        metadata: {
          subscriber_id: subscriber.id,
          provider_message_id: result.messageId || null,
        },
      });
      continue;
    }

    failedCount += 1;
    await env.DB.prepare(
      `
        INSERT INTO email_deliveries (id, campaign_id, subscriber_id, email, locale, status, error)
        VALUES (?, ?, ?, ?, ?, 'failed', ?)
        ON CONFLICT(campaign_id, subscriber_id) DO UPDATE SET
          status = 'failed',
          error = excluded.error
      `
    ).bind(
      crypto.randomUUID(),
      campaignId,
      subscriber.id,
      subscriber.email,
      subscriber.locale,
      result.error || 'Unknown email error.'
    ).run();
    auditEvents.push({
      entityType: 'campaign',
      entityId: campaignId,
      eventType: 'campaign_recipient_failed',
      campaignId,
      email: subscriber.email,
      actorType: 'system',
      metadata: {
        subscriber_id: subscriber.id,
        error: result.error || 'Unknown email error.',
      },
    });
  }

  const finalStatus =
    failedCount === 0 ? 'sent' : sentCount === 0 ? 'failed' : 'partial';

  await env.DB.prepare(
    `
      UPDATE email_campaigns
      SET status = ?, total_recipients = ?, sent_count = ?, failed_count = ?, sent_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `
  ).bind(finalStatus, subscriberList.length, sentCount, failedCount, campaignId).run();

  auditEvents.push({
    entityType: 'campaign',
    entityId: campaignId,
    eventType: 'campaign_completed',
    campaignId,
    actorType: 'system',
    metadata: {
      final_status: finalStatus,
      total_recipients: subscriberList.length,
      sent_count: sentCount,
      failed_count: failedCount,
    },
  });
  await createEmailAuditEvents(env.DB, auditEvents);
}


type ManualEmailRecord = {
  id: string;
  subject: string;
  body_html: string;
  status: string;
};

type ManualEmailRecipient = {
  id: string;
  email: string;
  status: string;
};

type ManualEmailAttachmentRow = {
  filename: string;
  content_type: string;
  content_base64: string;
};

// 10 recipients × 3 attempts × 20s timeout stays well below the 15-minute queue consumer limit.
export const MANUAL_EMAIL_RECIPIENTS_PER_JOB = 10;

async function persistManualEmailAuditEvents(
  db: D1Database,
  events: Parameters<typeof createEmailAuditEvents>[1],
): Promise<void> {
  try {
    await createEmailAuditEvents(db, events);
  } catch (error) {
    console.error('[Newsletter Consumer] Failed to persist manual email audit events', error);
  }
}

export async function processManualEmail(env: ConsumerEnv, emailId: string): Promise<void> {
  const email = await env.DB.prepare(
    `SELECT id, subject, body_html, status
     FROM manual_emails
     WHERE id = ?`
  ).bind(emailId).first<ManualEmailRecord>();

  if (!email) {
    return;
  }

  const [recipientResult, attachmentResult] = await Promise.all([
    env.DB.prepare(
      `SELECT id, email, status
       FROM manual_email_recipients
       WHERE email_id = ?
       ORDER BY email ASC`
    ).bind(emailId).all<ManualEmailRecipient>(),
    env.DB.prepare(
      `SELECT filename, content_type, content_base64
       FROM manual_email_attachments
       WHERE email_id = ?
       ORDER BY sort_order ASC`
    ).bind(emailId).all<ManualEmailAttachmentRow>(),
  ]);

  const recipients = recipientResult.results ?? [];
  const pendingRecipients = recipients.filter((recipient) => recipient.status === 'pending');
  const recipientsToProcess = pendingRecipients.slice(0, MANUAL_EMAIL_RECIPIENTS_PER_JOB);
  const remainingPendingCount = pendingRecipients.length - recipientsToProcess.length;
  const attachments: EmailAttachment[] = (attachmentResult.results ?? []).map((attachment) => ({
    filename: attachment.filename,
    contentType: attachment.content_type,
    content: attachment.content_base64,
  }));

  await env.DB.prepare(
    `UPDATE manual_emails
     SET status = 'processing'
     WHERE id = ?`
  ).bind(emailId).run();

  let sentCount = recipients.filter((recipient) => recipient.status === 'sent').length;
  let failedCount = recipients.filter((recipient) => recipient.status === 'failed').length;
  const fullHtml = buildMarketingEmailHtml(email.subject, email.body_html);
  const auditEvents: Parameters<typeof createEmailAuditEvents>[1] = [
    {
      entityType: 'manual_email',
      entityId: emailId,
      eventType: 'manual_email_dispatch_started',
      actorType: 'system',
      metadata: {
        pending_recipients: pendingRecipients.length,
        processing_recipients: recipientsToProcess.length,
        total_recipients: recipients.length,
        attachment_count: attachments.length,
      },
    },
  ];

  for (const recipient of recipientsToProcess) {
    const result = await sendMarketingEmail(env, {
      to: recipient.email,
      subject: email.subject,
      html: fullHtml,
      attachments: attachments.length > 0 ? attachments : undefined,
      idempotencyKey: recipient.id,
    });

    if (result.ok) {
      sentCount += 1;
      await env.DB.prepare(
        `UPDATE manual_email_recipients
         SET status = 'sent', provider_message_id = ?, error = NULL, sent_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      ).bind(result.messageId || null, recipient.id).run();
      auditEvents.push({
        entityType: 'manual_email',
        entityId: emailId,
        eventType: 'manual_email_recipient_sent',
        email: recipient.email,
        actorType: 'system',
        metadata: {
          provider_message_id: result.messageId || null,
        },
      });
    } else {
      failedCount += 1;
      await env.DB.prepare(
        `UPDATE manual_email_recipients
         SET status = 'failed', error = ?
         WHERE id = ?`
      ).bind(result.error || 'Unknown error', recipient.id).run();
      auditEvents.push({
        entityType: 'manual_email',
        entityId: emailId,
        eventType: 'manual_email_recipient_failed',
        email: recipient.email,
        actorType: 'system',
        metadata: {
          error: result.error || 'Unknown error',
        },
      });
    }
  }

  if (remainingPendingCount > 0) {
    await env.DB.prepare(
      `UPDATE manual_emails
       SET status = 'processing', sent_count = ?, failed_count = ?
       WHERE id = ?`
    ).bind(sentCount, failedCount, emailId).run();

    if (!env.NEWSLETTER_QUEUE) {
      throw new Error('NEWSLETTER_QUEUE binding is not configured for manual email continuation.');
    }

    await env.NEWSLETTER_QUEUE.send({
      kind: 'dispatch-manual-email',
      emailId,
    });

    auditEvents.push({
      entityType: 'manual_email',
      entityId: emailId,
      eventType: 'manual_email_chunk_queued',
      actorType: 'system',
      metadata: {
        processed_recipients: recipientsToProcess.length,
        remaining_recipients: remainingPendingCount,
        sent_count: sentCount,
        failed_count: failedCount,
      },
    });
    await persistManualEmailAuditEvents(env.DB, auditEvents);
    return;
  }

  const finalStatus =
    failedCount === 0 && sentCount === recipients.length
      ? 'sent'
      : sentCount === 0
        ? 'failed'
        : 'partial';

  await env.DB.prepare(
    `UPDATE manual_emails
     SET status = ?, sent_count = ?, failed_count = ?, sent_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).bind(finalStatus, sentCount, failedCount, emailId).run();

  auditEvents.push({
    entityType: 'manual_email',
    entityId: emailId,
    eventType: 'manual_email_completed',
    actorType: 'system',
    metadata: {
      final_status: finalStatus,
      total_recipients: recipients.length,
      sent_count: sentCount,
      failed_count: failedCount,
    },
  });
  await persistManualEmailAuditEvents(env.DB, auditEvents);
}

export default {
  async queue(batch: MessageBatch<NewsletterQueueMessage>, env: ConsumerEnv) {
    for (const message of batch.messages) {
      try {
        if (message.body.kind === 'dispatch-campaign') {
          await processCampaign(env, message.body.campaignId, {
            type: message.body.recipientType,
            groupId: message.body.recipientGroupId,
            emails: message.body.recipientEmails,
          });
        } else if (message.body.kind === 'dispatch-manual-email') {
          await processManualEmail(env, message.body.emailId);
        }

        message.ack();
      } catch (error) {
        console.error('[Newsletter Consumer] Failed to process queue message', error);
        message.retry();
      }
    }
  },
};
