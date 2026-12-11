import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import SettingsImageField from '../components/SettingsImageField';
import SettingsImageListField from '../components/SettingsImageListField';
import SettingsRecordListField from '../components/SettingsRecordListField';
import TipTapEditor from '../components/TipTapEditor';
import { uploadCompressedImage } from '../utils/imageUpload';
import { getDefaultSiteSettings } from '../../lib/siteSettingsDefaults';
import {
  parseCategoryCardRecords,
  parseImageCardRecords,
  type CategoryCardRecord,
  type ImageCardRecord,
} from '../../lib/siteSettingsParsers';

type SettingsFormState = Record<string, string>;

type FieldType = 'text' | 'textarea' | 'richtext' | 'image' | 'images' | 'image_cards' | 'category_cards';

type FieldConfig = {
  key: string;
  label: string;
  type?: FieldType;
  helpText?: string;
  editorMinHeightClassName?: string;
};

type PageSection = {
  id: string;
  title: string;
  description: string;
  fields: FieldConfig[];
};

const pageSections: PageSection[] = [
  {
    id: 'global',
    title: 'Global',
    description: 'Common contact and brand info used across the site.',
    fields: [
      { key: 'contact_email', label: 'Contact Email' },
      { key: 'whatsapp_number', label: 'WhatsApp Number' },
      { key: 'whatsapp_display', label: 'WhatsApp Display' },
      { key: 'company_address', label: 'Company Address' },
      { key: 'default_meta_title', label: 'Default Meta Title' },
      { key: 'default_meta_description', label: 'Default Meta Description', type: 'textarea' },
    ],
  },
  {
    id: 'home',
    title: 'Home',
    description: 'Hero slider, why choose us, categories, and homepage sections.',
    fields: [
      { key: 'home_meta_title', label: 'Meta Title' },
      { key: 'home_meta_description', label: 'Meta Description', type: 'textarea' },
      { key: 'home_hero_badge', label: 'Hero Badge' },
      { key: 'home_hero_title', label: 'Hero Title', type: 'textarea', helpText: 'Use a new line for each title line.' },
      { key: 'home_intro_heading', label: 'Intro Heading' },
      { key: 'home_hero_description', label: 'Hero Description', type: 'richtext', editorMinHeightClassName: 'min-h-[220px]' },
      { key: 'home_primary_cta_label', label: 'Primary CTA Label' },
      { key: 'home_secondary_cta_label', label: 'Secondary CTA Label' },
      { key: 'home_hero_images', label: 'Hero Slider Images', type: 'images' },
      { key: 'home_why_section_title', label: 'Why Section Title' },
      {
        key: 'home_why_features',
        label: 'Why Feature Cards',
        type: 'image_cards',
        helpText: 'Each card supports title, description, image upload, and link.',
      },
      { key: 'home_featured_section_title', label: 'Featured Section Title' },
      { key: 'home_featured_section_images', label: 'Featured Images', type: 'images' },
      { key: 'home_shipments_section_title', label: 'Shipments Section Title' },
      { key: 'home_shipments_section_subtitle', label: 'Shipments Section Subtitle', type: 'richtext' },
      { key: 'home_shipments_section_images', label: 'Shipments Images', type: 'images' },
      { key: 'home_categories_section_title', label: 'Categories Section Title' },
      { key: 'home_categories_section_subtitle', label: 'Categories Section Subtitle', type: 'richtext' },
      {
        key: 'home_categories',
        label: 'Category Cards',
        type: 'category_cards',
        helpText: 'Each category supports label, category value, description, and image upload.',
      },
      { key: 'partner_section_title', label: 'Partner Section Title' },
      { key: 'partner_section_bg_image', label: 'Partner Section Background Image', type: 'image' },
    ],
  },
  {
    id: 'about',
    title: 'About',
    description: 'Company profile, representative message, signature, and timeline.',
    fields: [
      { key: 'about_meta_title', label: 'Meta Title' },
      { key: 'about_meta_description', label: 'Meta Description', type: 'textarea' },
      { key: 'about_page_title', label: 'Page Title' },
      { key: 'about_hero_description', label: 'Hero Description', type: 'richtext', editorMinHeightClassName: 'min-h-[180px]' },
      { key: 'about_hero_bg_image', label: 'Hero Background Image', type: 'image' },
      { key: 'about_office_image', label: 'Office / Company Image', type: 'image' },
      { key: 'about_representative_heading', label: 'Representative Heading' },
      { key: 'about_representative_message', label: 'Representative Message', type: 'richtext', editorMinHeightClassName: 'min-h-[260px]' },
      { key: 'about_representative_image', label: 'Representative Image', type: 'image' },
      { key: 'about_representative_signature_image', label: 'Signature Image', type: 'image' },
      {
        key: 'about_profile_rows',
        label: 'Profile Rows',
        type: 'textarea',
        helpText: 'One per line: label|value',
      },
      {
        key: 'about_history_rows',
        label: 'History Rows',
        type: 'textarea',
        helpText: 'One per line: date|event',
      },
      { key: 'about_contact_banner_tagline', label: 'Contact Banner Tagline', type: 'richtext', editorMinHeightClassName: 'min-h-[120px]' },
    ],
  },
  {
    id: 'services',
    title: 'Services',
    description: 'Service page hero, section images, inspection gallery, and CTA.',
    fields: [
      { key: 'services_meta_title', label: 'Meta Title' },
      { key: 'services_meta_description', label: 'Meta Description', type: 'textarea' },
      { key: 'services_page_title', label: 'Page Title' },
      { key: 'services_hero_description', label: 'Hero Description', type: 'richtext' },
      { key: 'services_hero_bg_image', label: 'Hero Background Image', type: 'image' },
      { key: 'services_logistics_title', label: 'Logistics Title' },
      { key: 'services_logistics_description', label: 'Logistics Description', type: 'richtext' },
      { key: 'services_logistics_points', label: 'Logistics Bullet Points', type: 'textarea' },
      { key: 'services_logistics_image', label: 'Logistics Image', type: 'image' },
      { key: 'services_container_title', label: 'Container Title' },
      { key: 'services_container_description', label: 'Container Description', type: 'richtext' },
      { key: 'services_container_points', label: 'Container Bullet Points', type: 'textarea' },
      { key: 'services_container_image', label: 'Container Image', type: 'image' },
      { key: 'services_auction_title', label: 'Auction Title' },
      { key: 'services_auction_description', label: 'Auction Description', type: 'richtext' },
      { key: 'services_auction_points', label: 'Auction Bullet Points', type: 'textarea' },
      { key: 'services_auction_image', label: 'Auction Image', type: 'image' },
      { key: 'services_inspection_title', label: 'Inspection Title' },
      { key: 'services_inspection_description', label: 'Inspection Description', type: 'richtext' },
      { key: 'services_inspection_checks', label: 'Inspection Checklist', type: 'textarea' },
      { key: 'services_inspection_images', label: 'Inspection Gallery Images', type: 'images' },
      { key: 'services_report_title', label: 'Report Title' },
      { key: 'services_report_description', label: 'Report Description', type: 'richtext' },
      { key: 'services_faq_intro', label: 'FAQ Intro', type: 'richtext' },
      { key: 'services_cta_title', label: 'CTA Title' },
      { key: 'services_cta_description', label: 'CTA Description', type: 'richtext' },
    ],
  },
  {
    id: 'contact',
    title: 'Contact',
    description: 'Contact page copy and hero assets.',
    fields: [
      { key: 'contact_meta_title', label: 'Meta Title' },
      { key: 'contact_meta_description', label: 'Meta Description', type: 'textarea' },
      { key: 'contact_hero_title', label: 'Hero Title' },
      { key: 'contact_hero_description', label: 'Hero Description', type: 'richtext', editorMinHeightClassName: 'min-h-[180px]' },
      { key: 'contact_hero_bg_image', label: 'Hero Background Image', type: 'image' },
      { key: 'contact_support_title', label: 'Support Title' },
      { key: 'contact_support_description', label: 'Support Description', type: 'richtext', editorMinHeightClassName: 'min-h-[180px]' },
      { key: 'contact_whatsapp_hint', label: 'WhatsApp Hint' },
      { key: 'contact_yard_label', label: 'Yard Label' },
      { key: 'contact_yard_value', label: 'Yard Value' },
      { key: 'contact_form_title', label: 'Form Title' },
      { key: 'contact_success_message', label: 'Success Message', type: 'richtext', editorMinHeightClassName: 'min-h-[120px]' },
    ],
  },
  {
    id: 'access',
    title: 'Access',
    description: 'Office/location page content and embedded map.',
    fields: [
      { key: 'access_meta_title', label: 'Meta Title' },
      { key: 'access_meta_description', label: 'Meta Description', type: 'textarea' },
      { key: 'access_page_title', label: 'Page Title' },
      { key: 'access_page_subtitle', label: 'Page Subtitle', type: 'richtext' },
      { key: 'access_section_title', label: 'Section Title' },
      { key: 'access_address_label', label: 'Address Label' },
      { key: 'access_address_value', label: 'Address Value', type: 'textarea' },
      { key: 'access_email_label', label: 'Email Label' },
      { key: 'access_email_value', label: 'Email Value' },
      { key: 'access_chat_label', label: 'Chat Label' },
      { key: 'access_chat_value', label: 'Chat Value', type: 'textarea' },
      { key: 'access_hours_label', label: 'Hours Label' },
      { key: 'access_hours_value', label: 'Hours Value', type: 'textarea' },
      { key: 'access_cta_label', label: 'CTA Label' },
      { key: 'access_map_embed_url', label: 'Map Embed URL', type: 'textarea' },
    ],
  },
  {
    id: 'inventory',
    title: 'Inventory',
    description: 'Inventory listing page hero and meta settings.',
    fields: [
      { key: 'inventory_meta_title', label: 'Meta Title' },
      { key: 'inventory_meta_description', label: 'Meta Description', type: 'textarea' },
      { key: 'inventory_hero_title', label: 'Hero Title' },
      { key: 'inventory_hero_subtitle', label: 'Hero Subtitle', type: 'richtext' },
      { key: 'inventory_hero_bg_image', label: 'Hero Background Image', type: 'image' },
    ],
  },
  {
    id: 'blog',
    title: 'Blog',
    description: 'Blog/news listing page hero and meta settings.',
    fields: [
      { key: 'blog_meta_title', label: 'Meta Title' },
      { key: 'blog_meta_description', label: 'Meta Description', type: 'textarea' },
      { key: 'blog_hero_badge', label: 'Hero Badge' },
      { key: 'blog_hero_title', label: 'Hero Title' },
      { key: 'blog_hero_subtitle', label: 'Hero Subtitle', type: 'richtext' },
      { key: 'blog_hero_bg_image', label: 'Hero Background Image', type: 'image' },
    ],
  },
  {
    id: 'gallery',
    title: 'Gallery',
    description: 'Gallery listing page hero and meta settings.',
    fields: [
      { key: 'gallery_meta_title', label: 'Meta Title' },
      { key: 'gallery_meta_description', label: 'Meta Description', type: 'textarea' },
      { key: 'gallery_hero_title', label: 'Hero Title' },
      { key: 'gallery_hero_subtitle', label: 'Hero Subtitle', type: 'richtext' },
    ],
  },
  {
    id: 'legal',
    title: 'Legal',
    description: 'Privacy policy and terms pages section-by-section content.',
    fields: [
      { key: 'privacy_meta_title', label: 'Privacy Meta Title' },
      { key: 'privacy_meta_description', label: 'Privacy Meta Description', type: 'textarea' },
      { key: 'privacy_title', label: 'Privacy Page Title' },
      { key: 'privacy_intro', label: 'Privacy Intro', type: 'richtext' },
      { key: 'privacy_sections', label: 'Privacy Sections', type: 'textarea', helpText: 'One per line: section_title|section_body' },
      { key: 'terms_meta_title', label: 'Terms Meta Title' },
      { key: 'terms_meta_description', label: 'Terms Meta Description', type: 'textarea' },
      { key: 'terms_title', label: 'Terms Page Title' },
      { key: 'terms_intro', label: 'Terms Intro', type: 'richtext' },
      { key: 'terms_sections', label: 'Terms Sections', type: 'textarea', helpText: 'One per line: section_title|section_body' },
    ],
  },
  {
    id: 'footer',
    title: 'Footer',
    description: 'Footer description, links, business hours, and entity block.',
    fields: [
      { key: 'footer_description', label: 'Footer Description', type: 'richtext' },
      {
        key: 'footer_equipment_links',
        label: 'Equipment Links',
        type: 'textarea',
        helpText: 'One per line: label|href',
      },
      {
        key: 'footer_export_links',
        label: 'Export Country Links',
        type: 'textarea',
        helpText: 'One per line: label|href',
      },
      {
        key: 'footer_brand_links',
        label: 'Brand Links',
        type: 'textarea',
        helpText: 'One per line: label|href',
      },
      { key: 'footer_business_hours_title', label: 'Business Hours Title' },
      { key: 'footer_business_hours_lines', label: 'Business Hours Lines', type: 'textarea' },
      { key: 'footer_entity_title', label: 'Entity Box Title' },
      { key: 'footer_entity_details', label: 'Entity Box Details', type: 'textarea' },
    ],
  },
  {
    id: 'dynamic',
    title: 'Dynamic SEO',
    description: 'Slug-based backend SEO and page-content overrides for export, brand, and category landing pages.',
    fields: [
      { key: 'export_hero_bg_image', label: 'Export Page Hero Background', type: 'image' },
      {
        key: 'export_page_overrides',
        label: 'Export Page Backend SEO / Content Overrides',
        type: 'textarea',
        helpText: 'Scalar: slug|field|value. Example: uae|meta_title|Custom title. Blocks: slug|faq|question|answer, slug|import_regulation|text, slug|popular_category|category-slug.',
      },
      { key: 'brand_hero_bg_image', label: 'Brand Page Hero Background', type: 'image' },
      {
        key: 'brand_page_overrides',
        label: 'Brand Page Backend SEO / Content Overrides',
        type: 'textarea',
        helpText: 'Scalar: slug|field|value. Example: komatsu|meta_description|... Blocks: slug|key_feature|text.',
      },
      { key: 'category_hero_bg_image', label: 'Category Page Hero Background', type: 'image' },
      {
        key: 'category_page_overrides',
        label: 'Category Page Backend SEO / Content Overrides',
        type: 'textarea',
        helpText: 'Scalar: slug|field|value. Example: excavators|meta_title|... Blocks: slug|faq|question|answer, slug|buying_tip|text, slug|top_brand|brand, slug|related_category|category-slug.',
      },
    ],
  },
];

const allFieldKeys = pageSections.flatMap((section) => section.fields.map((field) => field.key));

const defaultState = allFieldKeys.reduce<SettingsFormState>((accumulator, key) => {
  accumulator[key] = '';
  return accumulator;
}, {});

const serializeImageCards = (items: ImageCardRecord[]) => JSON.stringify(items);
const serializeCategoryCards = (items: CategoryCardRecord[]) => JSON.stringify(items);

const uploadRichTextImage = async (file: File) => {
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image is too large (max 10MB)');
  }

  const uploaded = await uploadCompressedImage(file);
  return uploaded.url;
};

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldConfig;
  value: string;
  onChange: (value: string) => void;
}) {
  if (field.type === 'images') {
    return <SettingsImageListField label={field.label} value={value} onChange={onChange} />;
  }

  if (field.type === 'image') {
    return <SettingsImageField label={field.label} value={value} onChange={onChange} />;
  }

  if (field.type === 'image_cards') {
    return (
      <SettingsRecordListField<ImageCardRecord>
        label={field.label}
        value={value}
        onChange={onChange}
        helpText={field.helpText}
        parseValue={parseImageCardRecords}
        serializeValue={serializeImageCards}
        createEmptyItem={() => ({ title: '', description: '', image: '', href: '' })}
        fields={[
          { key: 'title', label: 'Title' },
          { key: 'description', label: 'Description', type: 'textarea' },
          { key: 'href', label: 'Link URL', placeholder: '/services#inspection' },
          { key: 'image', label: 'Card Image', type: 'image' },
        ]}
      />
    );
  }

  if (field.type === 'category_cards') {
    return (
      <SettingsRecordListField<CategoryCardRecord>
        label={field.label}
        value={value}
        onChange={onChange}
        helpText={field.helpText}
        parseValue={parseCategoryCardRecords}
        serializeValue={serializeCategoryCards}
        createEmptyItem={() => ({ label: '', value: '', description: '', image: '' })}
        fields={[
          { key: 'label', label: 'Label' },
          { key: 'value', label: 'Category Value', placeholder: 'excavator' },
          { key: 'description', label: 'Description' },
          { key: 'image', label: 'Card Image', type: 'image' },
        ]}
      />
    );
  }

  if (field.type === 'richtext') {
    return (
      <div className="md:col-span-2">
        <TipTapEditor
          label={field.label}
          content={value}
          onChange={onChange}
          helpText={field.helpText}
          placeholder="Write formatted content..."
          onRequestImageUpload={uploadRichTextImage}
          minHeightClassName={field.editorMinHeightClassName}
        />
      </div>
    );
  }

  const useTextarea = field.type === 'textarea';

  return (
    <label className={useTextarea ? 'block md:col-span-2' : 'block'}>
      <span className="mb-2 block text-sm font-medium text-slate-700">{field.label}</span>
      {useTextarea ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows={field.helpText ? 6 : 4}
          className="min-h-[120px] w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      ) : (
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      )}
      {field.helpText ? (
        <span className="mt-2 block text-xs text-slate-500">{field.helpText}</span>
      ) : null}
    </label>
  );
}

export default function SiteSettings() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [locale, setLocale] = useState<'ja' | 'en'>('ja');
  const [activePage, setActivePage] = useState<string>(pageSections[0].id);
  const [values, setValues] = useState<SettingsFormState>(defaultState);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const activeSection = useMemo(
    () => pageSections.find((section) => section.id === activePage) ?? pageSections[0],
    [activePage],
  );

  useEffect(() => {
    let cancelled = false;

    const fetchSettings = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/settings/admin?locale=${locale}`);
        if (!res.ok) throw new Error('Failed to load settings');
        const data = (await res.json()) as { settings?: Record<string, string> };
        const defaults = getDefaultSiteSettings(locale);

        if (!cancelled) {
          setValues({
            ...defaultState,
            ...Object.fromEntries(
              Object.entries(defaults).map(([key, value]) => [key, value == null ? '' : String(value)]),
            ),
            ...(data.settings || {}),
          });
        }
      } catch {
        if (!cancelled) toast.error('Failed to load site settings');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchSettings();
    return () => {
      cancelled = true;
    };
  }, [locale]);

  useEffect(() => {
    const scrollContainer = containerRef.current?.closest('main');
    if (scrollContainer instanceof HTMLElement) {
      scrollContainer.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activePage, locale]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/settings/admin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale, values }),
      });

      if (!res.ok) throw new Error('Failed to save settings');
      toast.success('Site settings saved');
    } catch {
      toast.error('Failed to save site settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading...</div>;
  }

  return (
    <div ref={containerRef} className="space-y-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:p-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Site Settings</h1>
          <p className="text-sm text-slate-500">
            Every major marketing page is split into its own settings group for easier editing.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={locale}
            onChange={(event) => setLocale(event.target.value as 'ja' | 'en')}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="ja">Japanese</option>
            <option value="en">English</option>
          </select>
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {pageSections.map((section) => (
          <button
            key={section.id}
            type="button"
            onClick={() => setActivePage(section.id)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              activePage === section.id
                ? 'bg-slate-900 text-white'
                : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {section.title}
          </button>
        ))}
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">{activeSection.title}</h2>
          <p className="text-sm text-slate-500">{activeSection.description}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {activeSection.fields.map((field) => (
            <FieldInput
              key={field.key}
              field={field}
              value={values[field.key] ?? ''}
              onChange={(nextValue) =>
                setValues((current) => ({
                  ...current,
                  [field.key]: nextValue,
                }))
              }
            />
          ))}
        </div>
      </section>
    </div>
  );
}
