import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

type Role = "viewer" | "editor";

interface Profile {
  id: string;
  full_name: string;
  email: string;
}

interface Collaborator {
  id: string;
  user_id: string;
  role: Role;
  profile: Profile | null;
}

export function ShareModal({
  documentId,
  open,
  onOpenChange,
}: {
  documentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedUser, setSelectedUser] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<Role>("editor");
  const [adding, setAdding] = useState(false);

  const { data: profiles = [] } = useQuery({
    queryKey: ["profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .order("full_name");
      if (error) throw error;
      return data as Profile[];
    },
    enabled: open,
  });

  const { data: collaborators = [], isLoading } = useQuery({
    queryKey: ["collaborators", documentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("document_collaborators")
        .select("id, user_id, role, profile:profiles(id, full_name, email)")
        .eq("document_id", documentId);
      if (error) throw error;
      return data as unknown as Collaborator[];
    },
    enabled: open,
  });

  const collaboratorIds = new Set(collaborators.map((c) => c.user_id));
  const availableUsers = profiles.filter(
    (p) => p.id !== user?.id && !collaboratorIds.has(p.id),
  );

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["collaborators", documentId] });
    queryClient.invalidateQueries({ queryKey: ["shared-documents"] });
  };

  const handleAdd = async () => {
    if (!selectedUser) {
      toast.error("Select a person to add.");
      return;
    }
    setAdding(true);
    const { error } = await supabase.from("document_collaborators").insert({
      document_id: documentId,
      user_id: selectedUser,
      role: selectedRole,
    });
    setAdding(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSelectedUser("");
    refresh();
    toast.success("Collaborator added");
  };

  const handleRoleChange = async (id: string, role: Role) => {
    const { error } = await supabase
      .from("document_collaborators")
      .update({ role })
      .eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    refresh();
  };

  const handleRemove = async (id: string) => {
    const { error } = await supabase
      .from("document_collaborators")
      .delete()
      .eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    refresh();
    toast.success("Collaborator removed");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Manage access</DialogTitle>
          <DialogDescription>
            Share this document with other people and choose what they can do.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <p className="text-sm font-semibold">Add people</p>
          <div className="flex gap-2">
            <Select value={selectedUser} onValueChange={setSelectedUser}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Select a person…" />
              </SelectTrigger>
              <SelectContent>
                {availableUsers.length === 0 ? (
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    Everyone already has access
                  </div>
                ) : (
                  availableUsers.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.full_name} ({p.email})
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            <Select
              value={selectedRole}
              onValueChange={(v) => setSelectedRole(v as Role)}
            >
              <SelectTrigger className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="editor">Editor</SelectItem>
                <SelectItem value="viewer">Viewer</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={handleAdd} disabled={adding || !selectedUser}>
              {adding ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <UserPlus className="size-4" />
              )}
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-semibold">Current collaborators</p>
          <div className="rounded-lg border border-border">
            <div className="flex items-center gap-3 border-b border-border px-3 py-2.5">
              <Avatar className="size-8">
                <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                  {(user?.user_metadata?.full_name ?? "?")
                    .slice(0, 1)
                    .toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <p className="text-sm font-medium">You</p>
                <p className="text-xs text-muted-foreground">{user?.email}</p>
              </div>
              <span className="text-sm text-muted-foreground">Owner</span>
            </div>

            {isLoading ? (
              <div className="px-3 py-4 text-sm text-muted-foreground">
                Loading…
              </div>
            ) : collaborators.length === 0 ? (
              <div className="px-3 py-4 text-sm text-muted-foreground">
                No collaborators yet.
              </div>
            ) : (
              collaborators.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center gap-3 border-b border-border px-3 py-2.5 last:border-b-0"
                >
                  <Avatar className="size-8">
                    <AvatarFallback className="bg-accent text-accent-foreground text-xs font-semibold">
                      {(c.profile?.full_name ?? "?")
                        .slice(0, 1)
                        .toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <p className="text-sm font-medium">
                      {c.profile?.full_name ?? "Unknown"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {c.profile?.email}
                    </p>
                  </div>
                  <Select
                    value={c.role}
                    onValueChange={(v) => handleRoleChange(c.id, v as Role)}
                  >
                    <SelectTrigger className="h-8 w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="editor">Editor</SelectItem>
                      <SelectItem value="viewer">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-destructive"
                    onClick={() => handleRemove(c.id)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}