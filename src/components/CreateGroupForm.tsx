"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function CreateGroupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [invite, setInvite] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInvite(null);
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const json = (await res.json()) as { groupId?: string; inviteCode?: string; error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(json.error ?? "Request failed");
      return;
    }
    if (json.inviteCode) {
      setInvite(json.inviteCode);
    }
    setName("");
    router.refresh();
  }

  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">New group</h2>
      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        <label className="block space-y-1 text-sm">
          <span className="text-zinc-700 dark:text-zinc-300">Name</span>
          <input
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Weekend trip"
          />
        </label>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        {invite ? (
          <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
            Invite code: <span className="font-mono font-semibold">{invite}</span>
          </p>
        ) : null}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-zinc-900 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {loading ? "Creating…" : "Create group"}
        </button>
      </form>
    </div>
  );
}
