import Link from "next/link";
import { SignupForm } from "./ui";

export default function SignupPage() {
  return (
    <div className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Create your account</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Already have one?{" "}
          <Link className="underline" href="/login">
            Log in
          </Link>
        </p>
      </div>
      <SignupForm />
    </div>
  );
}
