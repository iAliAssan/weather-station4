"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message ?? "ورود ناموفق بود.");
      }
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ورود ناموفق بود.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <Card className="w-full max-w-sm rounded-2xl border-border/70 p-6 shadow-sm">
        <div className="mb-6 text-center">
          <svg viewBox="0 0 64 64" className="mx-auto h-12 w-12" aria-hidden>
            <rect width="64" height="64" rx="14" className="fill-primary" />
            <circle cx="24" cy="24" r="9" className="fill-amber-400" />
            <path d="M28 50a8 8 0 0 1 15.5-2.7A6.5 6.5 0 0 1 46 60H32a6 6 0 0 1-4-10z" className="fill-background" />
          </svg>
          <h1 className="mt-3 text-lg font-black">ورود مدیران</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            ایستگاه هواشناسی مهدی‌آباد
          </p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="username" className="text-xs">نام کاربری</Label>
            <Input
              id="username"
              dir="ltr"
              className="h-10 text-left text-sm"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-xs">رمز عبور</Label>
            <Input
              id="password"
              dir="ltr"
              type="password"
              className="h-10 text-left text-sm"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          {error ? (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
              {error}
            </p>
          ) : null}
          <Button type="submit" className="h-10 w-full gap-2" disabled={loading}>
            <LogIn className="h-4 w-4" />
            {loading ? "در حال ورود…" : "ورود"}
          </Button>
        </form>
        <Link
          href="/"
          className="mt-5 flex items-center justify-center gap-1 text-[11px] text-muted-foreground hover:text-primary"
        >
          <ArrowRight className="h-3 w-3" />
          بازگشت به سایت
        </Link>
      </Card>
    </div>
  );
}
