import { createFileRoute } from "@tanstack/react-router";

const DEMO_USERS = [
  { email: "alice@demo.com", password: "Demo123!", full_name: "Alice" },
  { email: "bob@demo.com", password: "Demo123!", full_name: "Bob" },
  { email: "carol@demo.com", password: "Demo123!", full_name: "Carol" },
];

// Idempotent seeding of the three fixed demo accounts. Safe to call multiple
// times; it only ever touches these specific demo users.
export const Route = createFileRoute("/api/public/seed-demo")({
  server: {
    handlers: {
      POST: async () => {
        const { supabaseAdmin } = await import(
          "@/integrations/supabase/client.server"
        );

        const results: Record<string, string> = {};
        const { data: list } = await supabaseAdmin.auth.admin.listUsers();

        for (const u of DEMO_USERS) {
          const existing = list?.users.find((x) => x.email === u.email);

          let userId: string;
          if (existing) {
            userId = existing.id;
            await supabaseAdmin.auth.admin.updateUserById(userId, {
              password: u.password,
              email_confirm: true,
              user_metadata: { full_name: u.full_name },
            });
            results[u.email] = "updated";
          } else {
            const { data: created, error } =
              await supabaseAdmin.auth.admin.createUser({
                email: u.email,
                password: u.password,
                email_confirm: true,
                user_metadata: { full_name: u.full_name },
              });
            if (error || !created.user) {
              results[u.email] = `error: ${error?.message ?? "unknown"}`;
              continue;
            }
            userId = created.user.id;
            results[u.email] = "created";
          }

          await supabaseAdmin.from("profiles").upsert(
            { id: userId, email: u.email, full_name: u.full_name },
            { onConflict: "id" },
          );
        }

        return Response.json({ ok: true, results });
      },
    },
  },
});