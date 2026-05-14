import Link from "next/link";
import { SignOutButton } from "@/components/SignOutButton";

export function NavBar({ email }: { email: string | null }) {
  return (
    <header className="border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            PaySplit
          </Link>
          {email ? (
            <nav className="flex items-center gap-4 text-sm">
              <Link className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400" href="/dashboard">
                Groups
              </Link>
            </nav>
          ) : null}
        </div>
        <div className="flex items-center gap-3 text-sm text-zinc-600 dark:text-zinc-400">
          {email ? (
            <>
              <span className="hidden sm:inline truncate max-w-[200px]">{email}</span>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link className="hover:text-zinc-900 dark:hover:text-zinc-100" href="/login">
                Log in
              </Link>
              <Link
                className="rounded-md bg-zinc-900 px-3 py-1.5 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                href="/signup"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
