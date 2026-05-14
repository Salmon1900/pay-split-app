"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

export function ExpenseForm({
  groupId,
  members,
  currentUserId,
}: {
  groupId: string;
  members: { id: string; label: string }[];
  currentUserId: string;
}) {
  const router = useRouter();
  const initialSelected = useMemo(
    () => Object.fromEntries(members.map((m) => [m.id, true])),
    [members]
  );
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selected, setSelected] = useState<Record<string, boolean>>(initialSelected);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function toggle(id: string) {
    setSelected((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const participantIds = members.filter((m) => selected[m.id]).map((m) => m.id);
    if (participantIds.length === 0) {
      setError("Select at least one participant.");
      return;
    }
    if (!participantIds.includes(currentUserId)) {
      setError("You must include yourself in the split (you are the payer).");
      return;
    }
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError("Enter a valid amount.");
      return;
    }

    setLoading(true);
    const res = await fetch(`/api/groups/${groupId}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        amount: parsed,
        participantIds,
        expenseDate,
      }),
    });
    const json = (await res.json()) as { error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(json.error ?? "Could not save expense");
      return;
    }
    setTitle("");
    setAmount("");
    setSelected({ ...initialSelected });
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Log expense</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1 text-sm sm:col-span-2">
          <span className="text-zinc-700 dark:text-zinc-300">Title</span>
          <input
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            placeholder="Dinner, groceries, taxi…"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-zinc-700 dark:text-zinc-300">Amount (ILS)</span>
          <input
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-zinc-700 dark:text-zinc-300">Date</span>
          <input
            type="date"
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            required
          />
        </label>
      </div>
      <div>
        <p className="text-sm text-zinc-700 dark:text-zinc-300">Split equally among</p>
        <ul className="mt-2 space-y-2">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-2 text-sm">
              <input
                id={`m-${m.id}`}
                type="checkbox"
                checked={Boolean(selected[m.id])}
                onChange={() => toggle(m.id)}
              />
              <label htmlFor={`m-${m.id}`} className="cursor-pointer">
                {m.label}
                {m.id === currentUserId ? <span className="text-zinc-500"> (you, payer)</span> : null}
              </label>
            </li>
          ))}
        </ul>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-md bg-zinc-900 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {loading ? "Saving…" : "Save expense"}
      </button>
    </form>
  );
}
