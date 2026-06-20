import { useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { FileText, Plus, Upload, Loader2, Users, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/app-header";
import { ImportDialog } from "@/components/import-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

interface OwnedDoc {
  id: string;
  title: string;
  updated_at: string;
}

interface SharedDoc {
  id: string;
  role: "viewer" | "editor";
  document: {
    id: string;
    title: string;
    updated_at: string;
    owner: { full_name: string } | null;
  } | null;
}

function Dashboard() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [importOpen, setImportOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data: owned = [], isLoading: ownedLoading } = useQuery({
    queryKey: ["my-documents", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("id, title, updated_at")
        .eq("owner_id", user!.id)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data as OwnedDoc[];
    },
    enabled: !!user,
  });

  const { data: shared = [], isLoading: sharedLoading } = useQuery({
    queryKey: ["shared-documents", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("document_collaborators")
        .select(
          "id, role, document:documents(id, title, updated_at, owner:profiles(full_name))",
        )
        .eq("user_id", user!.id);
      if (error) throw error;
      return data as unknown as SharedDoc[];
    },
    enabled: !!user,
  });

  const createDocument = async () => {
    if (!user) return;
    setCreating(true);
    const { data, error } = await supabase
      .from("documents")
      .insert({ owner_id: user.id, title: "Untitled document" })
      .select("id")
      .single();
    setCreating(false);
    if (error || !data) {
      toast.error(error?.message ?? "Could not create document");
      return;
    }
    navigate({ to: "/doc/$id", params: { id: data.id } });
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    const { error } = await supabase
      .from("documents")
      .delete()
      .eq("id", deleteId);
    setDeleteId(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    queryClient.invalidateQueries({ queryKey: ["my-documents"] });
    toast.success("Document deleted");
  };

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <p className="mt-1 text-muted-foreground">
              Welcome back, {profile?.full_name}.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="size-4" />
              Import file
            </Button>
            <Button onClick={createDocument} disabled={creating}>
              {creating ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              New document
            </Button>
          </div>
        </div>

        <section className="mt-10">
          <h2 className="text-xl font-bold tracking-tight">My documents</h2>
          {ownedLoading ? (
            <LoadingGrid />
          ) : owned.length === 0 ? (
            <EmptyState
              message="You haven't created any documents yet."
              actionLabel="Create your first document"
              onAction={createDocument}
            />
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {owned.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  id={doc.id}
                  title={doc.title}
                  updatedAt={doc.updated_at}
                  onDelete={() => setDeleteId(doc.id)}
                />
              ))}
            </div>
          )}
        </section>

        <section className="mt-12">
          <h2 className="text-xl font-bold tracking-tight">Shared with me</h2>
          {sharedLoading ? (
            <LoadingGrid />
          ) : shared.filter((s) => s.document).length === 0 ? (
            <EmptyState message="No documents have been shared with you yet." />
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shared
                .filter((s) => s.document)
                .map((s) => (
                  <DocumentCard
                    key={s.id}
                    id={s.document!.id}
                    title={s.document!.title}
                    updatedAt={s.document!.updated_at}
                    ownerName={s.document!.owner?.full_name}
                    role={s.role}
                  />
                ))}
            </div>
          )}
        </section>
      </main>

      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />

      <AlertDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this document?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the document and its access for all
              collaborators. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function DocumentCard({
  id,
  title,
  updatedAt,
  ownerName,
  role,
  onDelete,
}: {
  id: string;
  title: string;
  updatedAt: string;
  ownerName?: string;
  role?: "viewer" | "editor";
  onDelete?: () => void;
}) {
  return (
    <div className="group relative flex flex-col rounded-xl border border-border bg-card p-1 shadow-sm transition-shadow hover:shadow-md">
      <Link
        to="/doc/$id"
        params={{ id }}
        className="flex flex-col rounded-lg p-4"
      >
        <div className="relative flex h-28 items-center justify-center rounded-lg bg-secondary">
          <FileText className="size-8 text-muted-foreground/50" />
          {role && (
            <Badge
              variant="secondary"
              className="absolute right-2 top-2 uppercase"
            >
              {role}
            </Badge>
          )}
        </div>
        <h3 className="mt-3 truncate font-semibold">{title}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Last edited{" "}
          {formatDistanceToNow(new Date(updatedAt), { addSuffix: true })}
        </p>
        {ownerName && (
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <Users className="size-3" />
            {ownerName}
          </p>
        )}
      </Link>
      {onDelete && (
        <Button
          variant="ghost"
          size="icon"
          onClick={onDelete}
          className="absolute right-2 top-2 size-8 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}

function LoadingGrid() {
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-48 animate-pulse rounded-xl border border-border bg-card"
        />
      ))}
    </div>
  );
}

function EmptyState({
  message,
  actionLabel,
  onAction,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
      {actionLabel && onAction && (
        <Button variant="outline" className="mt-4" onClick={onAction}>
          <Plus className="size-4" />
          {actionLabel}
        </Button>
      )}
    </div>
  );
}