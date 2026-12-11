import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import ImageExt from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';
import { Color } from '@tiptap/extension-color';
import { TextStyle } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import { useCallback, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { uploadCompressedImage } from '../utils/imageUpload';
import {
  Bold, Italic, Underline as UnderlineIcon, Heading2, Heading3, Pilcrow,
  List, ListOrdered, Quote, Link as LinkIcon, Image,
  AlignLeft, AlignCenter, AlignRight, AlignJustify, Highlighter, Palette, Undo2, Redo2, Trash2,
} from 'lucide-react';

const FONT_FAMILIES = [
  { label: 'Default (Inter)', value: '' },
  { label: 'Inter', value: 'Inter, sans-serif' },
  { label: 'Noto Sans JP', value: '"Noto Sans JP", sans-serif' },
  { label: 'Noto Serif JP', value: '"Noto Serif JP", serif' },
  { label: 'Roboto', value: 'Roboto, sans-serif' },
  { label: 'Open Sans', value: '"Open Sans", sans-serif' },
  { label: 'Lato', value: 'Lato, sans-serif' },
  { label: 'Montserrat', value: 'Montserrat, sans-serif' },
  { label: 'Playfair Display', value: '"Playfair Display", serif' },
  { label: 'Merriweather', value: 'Merriweather, serif' },
  { label: 'Georgia (Serif)', value: 'Georgia, serif' },
  { label: 'Courier New (Mono)', value: '"Courier New", monospace' },
  { label: 'Fira Mono', value: '"Fira Mono", monospace' },
];

const FONT_SIZES = [
  { label: 'Default', value: '' },
  { label: '12px', value: '12px' },
  { label: '14px', value: '14px' },
  { label: '16px', value: '16px' },
  { label: '18px', value: '18px' },
  { label: '20px', value: '20px' },
  { label: '24px', value: '24px' },
  { label: '30px', value: '30px' },
  { label: '36px', value: '36px' },
  { label: '48px', value: '48px' },
  { label: '60px', value: '60px' },
];

const RichTextStyle = TextStyle.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      fontFamily: {
        default: null,
        parseHTML: (element) => element.style.fontFamily || null,
        renderHTML: (attributes) => {
          if (!attributes.fontFamily) return {};
          return { style: `font-family: ${attributes.fontFamily}` };
        },
      },
      fontSize: {
        default: null,
        parseHTML: (element) => element.style.fontSize || null,
        renderHTML: (attributes) => {
          if (!attributes.fontSize) return {};
          return { style: `font-size: ${attributes.fontSize}` };
        },
      },
    };
  },
});

type TipTapEditorProps = {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  label?: string;
  helpText?: string;
  onRequestImageUpload?: (file: File) => Promise<string>;
  minHeightClassName?: string;
};

function ToolbarButton({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`p-1.5 rounded transition-colors ${
        active
          ? 'bg-amber-100 text-amber-700'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
      } disabled:opacity-40 disabled:cursor-not-allowed`}
    >
      {children}
    </button>
  );
}

function Toolbar({
  editor,
  onRequestImageUpload,
}: {
  editor: ReturnType<typeof useEditor>;
  onRequestImageUpload?: (file: File) => Promise<string>;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const colorInputRef = useRef<HTMLInputElement>(null);

  const setTextStyle = useCallback((attrs: Record<string, string | null>) => {
    if (!editor) return;
    editor.chain().focus().setMark('textStyle', attrs).run();
  }, [editor]);

  const handleImageUpload = useCallback(async (file: File) => {
    if (!editor) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image must be under 10MB');
      return;
    }
    try {
      const imageUrl = onRequestImageUpload
        ? await onRequestImageUpload(file)
        : (await uploadCompressedImage(file)).url;
      editor.chain().focus().setImage({ src: imageUrl }).run();
      toast.success('Image inserted');
    } catch {
      toast.error('Failed to upload image');
    }
  }, [editor, onRequestImageUpload]);

  const deleteSelectedImage = useCallback(() => {
    if (!editor || !editor.isActive('image')) return;
    editor.chain().focus().deleteSelection().run();
    toast.success('Image removed');
  }, [editor]);

  if (!editor) return null;

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-slate-200 bg-slate-50 px-2 py-1.5 rounded-t-xl">
      {/* Undo/Redo */}
      <ToolbarButton onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} title="Undo">
        <Undo2 size={16} />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} title="Redo">
        <Redo2 size={16} />
      </ToolbarButton>

      <div className="w-px h-5 bg-slate-300 mx-1" />

      {/* Paragraph / Headings */}
      <ToolbarButton onClick={() => editor.chain().focus().setParagraph().run()} active={editor.isActive('paragraph')} title="Paragraph">
        <Pilcrow size={16} />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} active={editor.isActive('heading', { level: 2 })} title="Heading 2">
        <Heading2 size={16} />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} active={editor.isActive('heading', { level: 3 })} title="Heading 3">
        <Heading3 size={16} />
      </ToolbarButton>

      <div className="w-px h-5 bg-slate-300 mx-1" />

      {/* Formatting */}
      <ToolbarButton onClick={() => editor.chain().focus().toggleBold().run()} active={editor.isActive('bold')} title="Bold">
        <Bold size={16} />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive('italic')} title="Italic">
        <Italic size={16} />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleUnderline().run()} active={editor.isActive('underline')} title="Underline">
        <UnderlineIcon size={16} />
      </ToolbarButton>

      <div className="w-px h-5 bg-slate-300 mx-1" />

      {/* Lists */}
      <ToolbarButton onClick={() => editor.chain().focus().toggleBulletList().run()} active={editor.isActive('bulletList')} title="Bullet List">
        <List size={16} />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleOrderedList().run()} active={editor.isActive('orderedList')} title="Numbered List">
        <ListOrdered size={16} />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().toggleBlockquote().run()} active={editor.isActive('blockquote')} title="Blockquote">
        <Quote size={16} />
      </ToolbarButton>

      <div className="w-px h-5 bg-slate-300 mx-1" />

      {/* Alignment */}
      <ToolbarButton onClick={() => editor.chain().focus().setTextAlign('left').run()} active={editor.isActive({ textAlign: 'left' })} title="Align Left">
        <AlignLeft size={16} />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().setTextAlign('center').run()} active={editor.isActive({ textAlign: 'center' })} title="Align Center">
        <AlignCenter size={16} />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().setTextAlign('right').run()} active={editor.isActive({ textAlign: 'right' })} title="Align Right">
        <AlignRight size={16} />
      </ToolbarButton>
      <ToolbarButton onClick={() => editor.chain().focus().setTextAlign('justify').run()} active={editor.isActive({ textAlign: 'justify' })} title="Justify">
        <AlignJustify size={16} />
      </ToolbarButton>

      <div className="w-px h-5 bg-slate-300 mx-1" />

      {/* Link */}
      <ToolbarButton
        onClick={() => {
          if (editor.isActive('link')) {
            editor.chain().focus().unsetLink().run();
            return;
          }
          const url = window.prompt('Enter URL');
          if (url) {
            editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
          }
        }}
        active={editor.isActive('link')}
        title="Link"
      >
        <LinkIcon size={16} />
      </ToolbarButton>

      {/* Image */}
      <ToolbarButton onClick={() => fileInputRef.current?.click()} title="Insert Image">
        <Image size={16} />
      </ToolbarButton>
      <ToolbarButton
        onClick={deleteSelectedImage}
        active={editor.isActive('image')}
        disabled={!editor.isActive('image')}
        title="Delete selected image"
      >
        <Trash2 size={16} />
      </ToolbarButton>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImageUpload(file);
          e.currentTarget.value = '';
        }}
      />

      <div className="w-px h-5 bg-slate-300 mx-1" />

      {/* Color */}
      <ToolbarButton onClick={() => colorInputRef.current?.click()} active={editor.isActive('textStyle')} title="Text Color">
        <Palette size={16} />
      </ToolbarButton>
      <input
        ref={colorInputRef}
        type="color"
        className="sr-only"
        onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
      />

      {/* Highlight */}
      <ToolbarButton onClick={() => editor.chain().focus().toggleHighlight().run()} active={editor.isActive('highlight')} title="Highlight">
        <Highlighter size={16} />
      </ToolbarButton>

      <div className="w-px h-5 bg-slate-300 mx-1" />

      <select
        aria-label="Font family"
        title="Font family"
        className="h-8 rounded border border-slate-300 bg-white px-2 text-xs text-slate-700"
        defaultValue=""
        onChange={(e) => {
          const value = e.target.value;
          setTextStyle({ fontFamily: value || null });
        }}
      >
        {FONT_FAMILIES.map((font) => (
          <option key={font.label} value={font.value}>{font.label}</option>
        ))}
      </select>

      <select
        aria-label="Font size"
        title="Font size"
        className="h-8 rounded border border-slate-300 bg-white px-2 text-xs text-slate-700"
        defaultValue=""
        onChange={(e) => {
          const value = e.target.value;
          setTextStyle({ fontSize: value || null });
        }}
      >
        {FONT_SIZES.map((size) => (
          <option key={size.label} value={size.value}>{size.label}</option>
        ))}
      </select>
    </div>
  );
}

export default function TipTapEditor({
  content,
  onChange,
  placeholder,
  label,
  helpText,
  onRequestImageUpload,
  minHeightClassName = 'min-h-[300px]',
}: TipTapEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' },
      }),
      ImageExt.configure({ inline: false }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder: placeholder || 'Write your email content here...' }),
      RichTextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
    ],
    content,
    onUpdate: ({ editor: e }) => {
      onChange(e.getHTML());
    },
    editorProps: {
      attributes: {
        class: `prose prose-sm max-w-none px-4 py-3 ${minHeightClassName} focus:outline-none`,
      },
    },
  });

  useEffect(() => {
    if (!editor) return;

    const nextContent = content || '';
    if (editor.getHTML() !== nextContent) {
      editor.commands.setContent(nextContent, { emitUpdate: false });
    }
  }, [content, editor]);

  return (
    <div>
      {label ? <label className="mb-2 block text-sm font-medium text-slate-700">{label}</label> : null}
      <div className="admin-rich-text-editor overflow-hidden rounded-xl border border-slate-300 focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-100">
        <Toolbar editor={editor} onRequestImageUpload={onRequestImageUpload} />
        <EditorContent editor={editor} />
      </div>
      {helpText ? <p className="mt-2 text-xs text-slate-500">{helpText}</p> : null}
    </div>
  );
}
