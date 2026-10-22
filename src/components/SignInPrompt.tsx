import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";

import { Button } from "@/components/ui/button";

export function SignInPrompt({ text }: { text: string }) {
  return (
    <div className="panel flex flex-col items-center gap-3 p-6 text-center">
      <Lock className="h-6 w-6 text-primary" />
      <p className="text-sm text-muted-foreground">{text}</p>
      <Button asChild size="sm">
        <Link to="/auth">Zaloguj się</Link>
      </Button>
    </div>
  );
}

export function PageShell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-5xl px-4 py-8">{children}</main>;
}
