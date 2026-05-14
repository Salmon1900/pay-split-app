"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function JoinGroupForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/groups/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const json = (await res.json()) as { groupId?: string; error?: string };
    setLoading(false);
    if (!res.ok) {
      setError(json.error ?? "Request failed");
      return;
    }
    if (json.groupId) {
      router.push(`/groups/${json.groupId}`);
      router.refresh();
      return;
    }
    router.refresh();
  }

  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Join with code</h2>
      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        <label className="block space-y-1 text-sm">
          <span className="text-zinc-700 dark:text-zinc-300">Invite code</span>
          <input
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 font-mono uppercase dark:border-zinc-700 dark:bg-zinc-950"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            required
            placeholder="A1B2C3D4"
          />
        </label>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md border border-zinc-300 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          {loading ? "Joining…" : "Join group"}
        </button>
      </form>
    </div>
  );
}
