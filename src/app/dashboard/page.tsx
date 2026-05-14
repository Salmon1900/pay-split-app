import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CreateGroupForm } from "@/components/CreateGroupForm";
import { JoinGroupForm } from "@/components/JoinGroupForm";

type GroupRow = {
  id: string;
  name: string;
  invite_code: string;
  created_at: string;
};

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: memberships, error } = await supabase
    .from("group_members")
    .select("role, groups (id, name, invite_code, created_at)")
    .eq("user_id", user.id);

  if (error) {
    return <p className="text-sm text-red-600">Could not load groups: {error.message}</p>;
  }

  const groups =
    (memberships ?? [])
      .map((m) => {
        const g = m.groups as unknown;
        if (!g || typeof g !== "object" || !("id" in g)) return null;
        return { ...(g as GroupRow), role: m.role as string };
      })
      .filter(Boolean) as (GroupRow & { role: string })[];

  groups.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Your groups</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Create a group and share the invite code so others can join.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <CreateGroupForm />
        <JoinGroupForm />
      </div>

      <div className="space-y-3">
        {groups.length === 0 ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">You are not in any group yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
            {groups.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/groups/${g.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                >
                  <div>
                    <p className="font-medium">{g.name}</p>
                    <p className="text-xs text-zinc-500">
                      {g.role === "owner" ? `Invite: ${g.invite_code}` : "Member"}
                    </p>
                  </div>
                  <span className="text-sm text-zinc-500">Open</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
