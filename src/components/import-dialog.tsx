import { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { FileUp, X, AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { textToDoc } from "@/lib/doc-content";

const ALLOWED = [".txt", ".md"];

function isAllowed(name: string) {
  return ALLOWED.some((ext) => name.toLowerCase().endsWith(ext));
}

export function ImportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);

  const reset = () => {
    setFile(null);
    setError(null);
    setDragging(false);
    setImporting(false);
  };

  const handleFiles = (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    if (!isAllowed(f.name)) {
      setFile(f);
      setError("Unsupported file type. Please upload a .txt or .md file.");
      return;
    }
    setFile(f);
    setError(null);
  };

  const handleImport = async () => {
    if (!file || error || !user) return;
    setImporting(true);
    try {
      const text = await file.text();
      const title = file.name.replace(/\.(txt|md)$/i, "") || "Imported document";
      const content = textToDoc(text, file.name.toLowerCase().endsWith(".md"));
      const { data, error: insertError } = await supabase
        .from("documents")
        .insert({ owner_id: user.id, title, content })
        .select("id")
        .single();
      if (insertError || !data) throw insertError ?? new Error("Import failed");
      toast.success("Document imported");
      onOpenChange(false);
      reset();
      navigate({ to: "/doc/$id", params: { id: data.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed");
      setImporting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import document</DialogTitle>
          <DialogDescription>
            Create a new document from a text file. Only{" "}
            <span className="font-medium text-foreground">.txt</span> and{" "}
            <span className="font-medium text-foreground">.md</span> files are
            supported.
          </DialogDescription>
        </DialogHeader>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            dragging ? "border-primary bg-accent/30" : "border-border"
          }`}
        >
          <div className="flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <FileUp className="size-6" />
          </div>
          <p className="mt-3 font-medium">Drag and drop a file here</p>
          <p className="text-sm text-muted-foreground">
            or click to select from your computer
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Supported formats: .txt, .md only
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() => inputRef.current?.click()}
          >
            Select file
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept=".txt,.md,text/plain,text/markdown"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>

        {file && (
          <div
            className={`flex items-center justify-between rounded-lg border px-3 py-2 ${
              error
                ? "border-destructive/40 bg-destructive/10"
                : "border-border bg-secondary"
            }`}
          >
            <span className="truncate text-sm font-medium">{file.name}</span>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setError(null);
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
        )}
        {error && (
          <p className="flex items-center gap-1.5 text-sm font-medium text-destructive">
            <AlertCircle className="size-4" />
            {error}
          </p>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleImport}
            disabled={!file || !!error || importing}
          >
            {importing && <Loader2 className="size-4 animate-spin" />}
            Import
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}