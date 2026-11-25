"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import { useEffect } from "react";

export function RichTextEditor({
  name,
  defaultValue = "",
}: {
  name: string;
  defaultValue?: string;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Link.configure({ openOnClick: false }),
      Image,
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: defaultValue,
  });

  useEffect(() => {
    if (editor && defaultValue && editor.getHTML() !== defaultValue) {
      editor.commands.setContent(defaultValue);
    }
  }, [defaultValue, editor]);

  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="flex flex-wrap gap-1 border-b p-2">
        {[
          ["H2", () => editor?.chain().focus().toggleHeading({ level: 2 }).run()],
          ["H3", () => editor?.chain().focus().toggleHeading({ level: 3 }).run()],
          ["Bold", () => editor?.chain().focus().toggleBold().run()],
          ["Italic", () => editor?.chain().focus().toggleItalic().run()],
          ["Quote", () => editor?.chain().focus().toggleBlockquote().run()],
          ["List", () => editor?.chain().focus().toggleBulletList().run()],
          ["Number", () => editor?.chain().focus().toggleOrderedList().run()],
          ["Link", () => {
            const url = window.prompt("Link URL");
            if (url) editor?.chain().focus().setLink({ href: url }).run();
          }],
          ["Image", () => {
            const url = window.prompt("Image URL");
            if (url) editor?.chain().focus().setImage({ src: url }).run();
          }],
          ["Table", () => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()],
        ].map(([label, action]) => (
          <button
            className="h-8 rounded border px-2 text-xs hover:bg-secondary"
            key={String(label)}
            onClick={() => (action as () => void)()}
            type="button"
          >
            {String(label)}
          </button>
        ))}
      </div>
      <EditorContent editor={editor} className="article-content min-h-72 px-4 py-3" />
      <textarea
        name={name}
        value={editor?.getHTML() ?? defaultValue}
        readOnly
        className="sr-only"
      />
    </div>
  );
}
