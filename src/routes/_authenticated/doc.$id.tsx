import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Share2,
  Cloud,
  Loader2,
  Eye,
  AlertCircle,
} from "lucide-react";
import type { Json } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { ShareModal } from "@/components/share-modal";

export const Route = createFileRoute("/_authenticated/doc/$id")({
  component: DocumentEditor,
});

type SaveStatus = "idle" | "saving" | "saved" | "error";
type Role = "owner" | "editor" | "viewer" | "none";

interface DocRow {
  id: string;
  title: string;
  content: Json;
  owner_id: string;
  updated_at: string;
}

function DocumentEditor() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [shareOpen, setShareOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState(false);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<{ title: string; content: Json | null }>({
    title: "",
    content: null,
  });

  const {
    data: doc,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["document", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("id, title, content, owner_id, updated_at")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as DocRow | null;
    },
    enabled: !!user,
  });

  const { data: role = "none" } = useQuery({
    queryKey: ["document-role", id, user?.id],
    queryFn: async (): Promise<Role> => {
      if (!doc || !user) return "none";
      if (doc.owner_id === user.id) return "owner";
      const { data } = await supabase
        .from("document_collaborators")
        .select("role")
        .eq("document_id", id)
        .eq("user_id", user.id)
        .maybeSingle();
      return (data?.role as Role) ?? "none";
    },
    enabled: !!doc && !!user,
  });

  useEffect(() => {
    if (doc) {
      setTitle(doc.title);
      latest.current = { title: doc.title, content: doc.content };
    }
  }, [doc]);

  const editable = role === "owner" || role === "editor";

  const persist = useCallback(async () => {
    if (!editable) return;
    const nextTitle = latest.current.title.trim();
    if (!nextTitle) {
      setTitleError(true);
      return;
    }
    setStatus("saving");
    const { error } = await supabase
      .from("documents")
      .update({
        title: nextTitle,
        content: latest.current.content ?? undefined,
      })
      .eq("id", id);
    setStatus(error ? "error" : "saved");
  }, [editable, id]);

  const scheduleSave = useCallback(() => {
    if (!editable) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setStatus("saving");
    saveTimer.current = setTimeout(persist, 800);
  }, [editable, persist]);

  const handleTitleChange = (value: string) => {
    setTitle(value);
    latest.current.title = value;
    setTitleError(!value.trim());
    scheduleSave();
  };

  const handleContentChange = (json: Json) => {
    latest.current.content = json;
    scheduleSave();
  };

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <AlertCircle className="size-7" />
        </div>
        <h1 className="mt-4 text-xl font-bold">Document not available</h1>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          This document doesn't exist, or you don't have permission to view it.
        </p>
        <Button className="mt-6" onClick={() => navigate({ to: "/dashboard" })}>
          Back to dashboard
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4 sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate({ to: "/dashboard" })}
          >
            <ArrowLeft className="size-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <input
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              disabled={!editable}
              placeholder="Untitled document"
              className="w-full truncate bg-transparent text-lg font-bold tracking-tight outline-none placeholder:text-muted-foreground disabled:cursor-default"
            />
            {titleError && (
              <p className="text-xs font-medium text-destructive">
                Title can't be empty
              </p>
            )}
          </div>

          <SaveIndicator status={status} editable={editable} />

          {!editable && (
            <Badge variant="secondary" className="gap-1">
              <Eye className="size-3" /> View only
            </Badge>
          )}
          {role === "owner" && (
            <Button onClick={() => setShareOpen(true)}>
              <Share2 className="size-4" />
              Share
            </Button>
          )}
        </div>
      </header>

      <main className="px-4 py-8 sm:px-6">
        <RichTextEditor
          content={doc.content}
          editable={editable}
          onChange={handleContentChange}
        />
      </main>

      {role === "owner" && (
        <ShareModal
          documentId={id}
          open={shareOpen}
          onOpenChange={setShareOpen}
        />
      )}
    </div>
  );
}

function SaveIndicator({
  status,
  editable,
}: {
  status: SaveStatus;
  editable: boolean;
}) {
  if (!editable) return null;
  if (status === "saving")
    return (
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" />
        Saving…
      </span>
    );
  if (status === "error")
    return (
      <span className="flex items-center gap-1.5 text-sm text-destructive">
        <AlertCircle className="size-3.5" />
        Save failed
      </span>
    );
  return (
    <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <Cloud className="size-3.5" />
      {status === "saved" ? "Saved" : "All changes saved"}
    </span>
  );
}