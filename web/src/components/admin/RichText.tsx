"use client";
/** ویرایشگر متن (توضیحات محصول، برگه‌ها). خروجی HTML که در سرور پاک‌سازی می‌شود. */
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useState } from "react";

export function RichText({ name, initial }: { name: string; initial: string }) {
  const [html, setHtml] = useState(initial);
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false } })],
    content: initial,
    immediatelyRender: false,
    editorProps: { attributes: { dir: "rtl" } },
    onUpdate: ({ editor }) => setHtml(editor.getHTML()),
  });
  const B = ({ cmd, on, label }: { cmd: () => void; on?: boolean; label: string }) => (
    <button type="button" aria-pressed={!!on} onClick={cmd}>{label}</button>
  );
  return (
    <div className="editor">
      <input type="hidden" name={name} value={html} />
      {editor && (
        <div className="tb">
          <B label="B" on={editor.isActive("bold")} cmd={() => editor.chain().focus().toggleBold().run()} />
          <B label="I" on={editor.isActive("italic")} cmd={() => editor.chain().focus().toggleItalic().run()} />
          <B label="تیتر ۲" on={editor.isActive("heading", { level: 2 })} cmd={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
          <B label="تیتر ۳" on={editor.isActive("heading", { level: 3 })} cmd={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} />
          <B label="• فهرست" on={editor.isActive("bulletList")} cmd={() => editor.chain().focus().toggleBulletList().run()} />
          <B label="۱. فهرست" on={editor.isActive("orderedList")} cmd={() => editor.chain().focus().toggleOrderedList().run()} />
          <B label="نقل‌قول" on={editor.isActive("blockquote")} cmd={() => editor.chain().focus().toggleBlockquote().run()} />
          <B
            label="پیوند"
            on={editor.isActive("link")}
            cmd={() => {
              const url = window.prompt("نشانی پیوند:", editor.getAttributes("link").href || "https://");
              if (url === null) return;
              if (!url) editor.chain().focus().unsetLink().run();
              else editor.chain().focus().setLink({ href: url }).run();
            }}
          />
          <B label="↶" cmd={() => editor.chain().focus().undo().run()} />
          <B label="↷" cmd={() => editor.chain().focus().redo().run()} />
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
