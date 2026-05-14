"use client";

import { useMember } from "@/lib/tenant-sdk-next/client";
import { Button } from "@/components/ui/Button";

export function SignInPanel() {
  const { signIn, status } = useMember();
  return (
    <div className="mx-auto mt-32 max-w-md text-center">
      <h1 className="font-serif text-3xl">Maison</h1>
      <p className="mt-1 text-xs uppercase tracking-[0.2em] text-ink-400">aipapito</p>
      <p className="mt-3 text-ink-300">Sign in with the Google account on your aipapito membership.</p>
      <Button
        className="mt-8"
        size="lg"
        onClick={() => void signIn()}
        disabled={status === "loading"}
      >
        Sign in with Google
      </Button>
    </div>
  );
}
