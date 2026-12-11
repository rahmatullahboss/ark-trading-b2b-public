import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Quote,
  Link2,
  Heading2,
  Heading3,
  Pilcrow,
  Undo2,
  Redo2,
  ImagePlus,
  Table2,
  Paintbrush,
  Highlighter,
} from 'lucide-react';

type RichTextEditorProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onRequestImageUpload?: (file: File) => Promise<string>;
};

function normalizeHtml(value: string): string {
  return value
    .replace(/<div><br><\/div>/gi, '')
    .replace(/<p><br><\/p>/gi, '')
    .trim();
}

function isVisuallyEmpty(value: string): boolean {
  const textOnly = value
    .replace(/<br\s*\/?>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim();
  return textOnly.length === 0;
}

type ToolbarButtonProps = {
  icon: ReactNode;
  label: string;
  onClick: () => void;
};

function ToolbarButton({ icon, label, onClick }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:border-amber-500 hover:text-amber-600"
      aria-label={label}
      title={label}
    >
      {icon}
    </button>
  );
}

export default function RichTextEditor({
  label,
  value,
  onChange,
  placeholder = 'Write here...',
  onRequestImageUpload,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    const currentHtml = normalizeHtml(editor.innerHTML);
    const nextHtml = normalizeHtml(value);

    if (currentHtml !== nextHtml) {
      editor.innerHTML = nextHtml || '';
    }
  }, [value]);

  const focusEditor = () => {
    editorRef.current?.focus();
  };

  const runCommand = (command: string, commandValue?: string) => {
    focusEditor();
    // @ts-ignore
    document.execCommand(command, false, commandValue);
    onChange(normalizeHtml(editorRef.current?.innerHTML || ''));
  };

  const runStyleCommand = (command: 'foreColor' | 'hiliteColor', color: string) => {
    focusEditor();
    // @ts-ignore
    document.execCommand('styleWithCSS', false, 'true');
    // @ts-ignore
    document.execCommand(command, false, color);
    onChange(normalizeHtml(editorRef.current?.innerHTML || ''));
  };

  const applyHeading = (tag: 'p' | 'h2' | 'h3' | 'blockquote') => {
    runCommand('formatBlock', tag);
  };

  const insertLink = () => {
    const url = window.prompt('Enter URL');
    if (!url) return;
    runCommand('createLink', url);
  };

  const handleInput = () => {
    onChange(normalizeHtml(editorRef.current?.innerHTML || ''));
  };

  const insertTable = () => {
    const tableHtml = `
      <table>
        <thead>
          <tr>
            <th>Heading 1</th>
            <th>Heading 2</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Value 1</td>
            <td>Value 2</td>
          </tr>
          <tr>
            <td>Value 3</td>
            <td>Value 4</td>
          </tr>
        </tbody>
      </table>
      <p></p>
    `;
    runCommand('insertHTML', tableHtml);
  };

  const triggerImagePicker = () => {
    fileInputRef.current?.click();
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onRequestImageUpload) return;

    setIsUploading(true);
    try {
      const imageUrl = await onRequestImageUpload(file);
      runCommand('insertHTML', `<figure><img src="${imageUrl}" alt="" loading="lazy" /></figure><p></p>`);
    } catch (error) {
      console.error('Editor image upload failed', error);
    } finally {
      setIsUploading(false);
    }
  };

  const showPlaceholder = isVisuallyEmpty(value);

  return (
    <div>
      {label && <label className="block text-sm font-medium text-slate-700 mb-2">{label}</label>}
      <div className="rounded-xl border border-slate-300 bg-white shadow-sm">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 bg-slate-50 p-3">
          <ToolbarButton icon={<Undo2 size={16} />} label="Undo" onClick={() => runCommand('undo')} />
          <ToolbarButton icon={<Redo2 size={16} />} label="Redo" onClick={() => runCommand('redo')} />
          <ToolbarButton icon={<Pilcrow size={16} />} label="Paragraph" onClick={() => applyHeading('p')} />
          <ToolbarButton icon={<Heading2 size={16} />} label="Heading 2" onClick={() => applyHeading('h2')} />
          <ToolbarButton icon={<Heading3 size={16} />} label="Heading 3" onClick={() => applyHeading('h3')} />
          <ToolbarButton icon={<Bold size={16} />} label="Bold" onClick={() => runCommand('bold')} />
          <ToolbarButton icon={<Italic size={16} />} label="Italic" onClick={() => runCommand('italic')} />
          <ToolbarButton icon={<Underline size={16} />} label="Underline" onClick={() => runCommand('underline')} />
          <ToolbarButton icon={<List size={16} />} label="Bulleted List" onClick={() => runCommand('insertUnorderedList')} />
          <ToolbarButton icon={<ListOrdered size={16} />} label="Numbered List" onClick={() => runCommand('insertOrderedList')} />
          <ToolbarButton icon={<Quote size={16} />} label="Blockquote" onClick={() => applyHeading('blockquote')} />
          <ToolbarButton icon={<Link2 size={16} />} label="Insert Link" onClick={insertLink} />
          <ToolbarButton icon={<ImagePlus size={16} />} label="Insert Image" onClick={triggerImagePicker} />
          <ToolbarButton icon={<Table2 size={16} />} label="Insert Table" onClick={insertTable} />
          <ToolbarButton icon={<Paintbrush size={16} />} label="Text Color" onClick={() => runStyleCommand('foreColor', '#b91c1c')} />
          <ToolbarButton icon={<Highlighter size={16} />} label="Highlight" onClick={() => runStyleCommand('hiliteColor', '#fef08a')} />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImagePick}
            className="hidden"
            disabled={isUploading}
          />
        </div>

        <div className="relative min-h-[280px]">
          {showPlaceholder && (
            <div className="pointer-events-none absolute left-4 top-4 text-sm text-slate-400">
              {placeholder}
            </div>
          )}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={handleInput}
            className="min-h-[280px] px-4 py-4 text-sm leading-7 text-slate-800 focus:outline-none"
          />
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        This editor saves clean HTML for the public blog pages. Images are compressed and uploaded to R2 before insertion.
      </p>
    </div>
  );
}
