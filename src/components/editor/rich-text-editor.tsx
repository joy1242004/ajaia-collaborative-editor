import { useEffect } from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import type { Json } from "@/integrations/supabase/types";
import { EditorToolbar } from "./editor-toolbar";

interface Props {
  content: Json;
  editable: boolean;
  onChange?: (json: Json) => void;
  onEditorReady?: (editor: Editor) => void;
}

export function RichTextEditor({
  content,
  editable,
  onChange,
  onEditorReady,
}: Props) {
  const editor = useEditor({
    editable,
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder: "Start typing to add more context…",
      }),
    ],
    content: content as object,
    editorProps: {
      attributes: { class: "tiptap" },
    },
    onUpdate: ({ editor }) => {
      onChange?.(editor.getJSON() as unknown as Json);
    },
  });

  useEffect(() => {
    if (editor) editor.setEditable(editable);
  }, [editor, editable]);

  useEffect(() => {
    if (editor && onEditorReady) onEditorReady(editor);
  }, [editor, onEditorReady]);

  return (
    <div>
      {editable && editor && <EditorToolbar editor={editor} />}
      <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-card px-8 py-10 shadow-sm sm:px-12">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}