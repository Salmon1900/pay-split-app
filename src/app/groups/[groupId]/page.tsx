import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ExpenseForm } from "@/components/ExpenseForm";
import { SettleUpButton } from "@/components/SettleUpButton";
import { computeNetBalances, simplifyDebts } from "@/lib/balances";
import { formatIls } from "@/lib/format";
import { loadGroupLedger } from "@/lib/load-group-ledger";
import { createClient } from "@/lib/supabase/server";

async function resolveParams(
  params: { groupId: string } | Promise<{ groupId: string }>
): Promise<string> {
  return (await Promise.resolve(params)).groupId;
}

export default async function GroupPage({
  params,
}: {
  params: { groupId: string } | Promise<{ groupId: string }>;
}) {
  const groupId = await resolveParams(params);
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: membership } = await supabase
    .from("group_members")
    .select("role")
    .eq("group_id", groupId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    notFound();
  }

  const { data: group, error: groupError } = await supabase
    .from("groups")
    .select("id, name, invite_code, created_at")
    .eq("id", groupId)
    .single();

  if (groupError || !group) {
    notFound();
  }

  const { data: memberRows } = await supabase
    .from("group_members")
    .select("user_id, role")
    .eq("group_id", groupId);

  const memberIds = (memberRows ?? []).map((m) => m.user_id as string);
  const { data: profiles } = await supabase.from("profiles").select("id, display_name").in("id", memberIds);

  const nameById = new Map<string, string>();
  for (const p of profiles ?? []) {
    nameById.set(p.id as string, (p.display_name as string) || "Member");
  }

  const members = memberIds.map((id) => ({
    id,
    label: nameById.get(id) ?? "Member",
  }));

  const { data: expenses } = await supabase
    .from("expenses")
    .select("id, title, amount, expense_date, paid_by_user_id")
    .eq("group_id", groupId)
    .order("expense_date", { ascending: false });

  const { data: settlements } = await supabase
    .from("settlements")
    .select("id, from_user_id, to_user_id, amount, bit_reference, created_at")
    .eq("group_id", groupId)
    .order("created_at", { ascending: false })
    .limit(25);

  const ledger = await loadGroupLedger(supabase, groupId);
  const balances = computeNetBalances(ledger);
  const suggested = simplifyDebts(balances);

  const balanceLines = memberIds.map((id) => ({
    id,
    label: nameById.get(id) ?? "Member",
    amount: balances.get(id) ?? 0,
  }));

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-500">
            <Link className="hover:underline" href="/dashboard">
              Groups
            </Link>{" "}
            / {group.name}
          </p>
          <h1 className="mt-2 text-2xl font-semibold">{group.name}</h1>
          {membership.role === "owner" ? (
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Invite code: <span className="font-mono font-semibold">{group.invite_code}</span>
            </p>
          ) : null}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <ExpenseForm groupId={groupId} members={members} currentUserId={user.id} />

        <div className="space-y-6">
          <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Balances</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Positive means others owe this person; negative means this person owes the group.
            </p>
            <ul className="mt-4 space-y-2 text-sm">
              {balanceLines.map((b) => (
                <li key={b.id} className="flex justify-between gap-3">
                  <span>{b.label}</span>
                  <span className="font-mono">{formatIls(b.amount)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Suggested transfers</h3>
              {suggested.length === 0 ? (
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Everyone is even.</p>
              ) : (
                <ul className="mt-2 space-y-2 text-sm">
                  {suggested.map((t, idx) => (
                    <li key={`${t.fromUserId}-${t.toUserId}-${idx}`}>
                      {nameById.get(t.fromUserId) ?? "Member"} pays {nameById.get(t.toUserId) ?? "Member"}{" "}
                      <span className="font-mono">{formatIls(t.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="mt-5">
              <SettleUpButton
                groupId={groupId}
                disabled={suggested.length === 0}
                disabledReason={suggested.length === 0 ? "No outstanding balances to settle." : undefined}
              />
            </div>
          </section>

          <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Members</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {(memberRows ?? []).map((m) => (
                <li key={m.user_id as string} className="flex justify-between gap-3">
                  <span>{nameById.get(m.user_id as string) ?? "Member"}</span>
                  <span className="text-zinc-500">{m.role as string}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Recent expenses</h2>
        {(expenses ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">No expenses yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-200 dark:divide-zinc-800">
            {(expenses ?? []).map((e) => (
              <li key={e.id as string} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                <div>
                  <p className="font-medium">{e.title as string}</p>
                  <p className="text-xs text-zinc-500">
                    Paid by {nameById.get(e.paid_by_user_id as string) ?? "Member"} · {e.expense_date as string}
                  </p>
                </div>
                <p className="font-mono text-sm">{formatIls(Number(e.amount))}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Recent settlements</h2>
        {(settlements ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">No settlements recorded yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-200 dark:divide-zinc-800">
            {(settlements ?? []).map((s) => (
              <li key={s.id as string} className="py-3 text-sm">
                <p>
                  {nameById.get(s.from_user_id as string) ?? "Member"} →{" "}
                  {nameById.get(s.to_user_id as string) ?? "Member"} ·{" "}
                  <span className="font-mono">{formatIls(Number(s.amount))}</span>
                </p>
                <p className="text-xs text-zinc-500">
                  BIT ref: <span className="font-mono">{(s.bit_reference as string) ?? "—"}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
