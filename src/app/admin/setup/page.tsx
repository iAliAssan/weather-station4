"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AdminSetupPage() {
  const router = useRouter();
  const [setupRequired, setSetupRequired] = useState<boolean | null>(null);
  const [form, setForm] = useState({
    setupKey: "",
    username: "",
    displayName: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<{ field: string; message: string }[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/admin/setup")
      .then((r) => r.json())
      .then((j) => setSetupRequired(j?.data?.setupRequired !== false))
      .catch(() => setSetupRequired(null));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setDetails([]);
    try {
      const res = await fetch("/api/admin/setup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        if (json?.error?.details) setDetails(json.error.details);
        throw new Error(json?.error?.message ?? "راه‌اندازی ناموفق بود.");
      }
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "راه‌اندازی ناموفق بود.");
    } finally {
      setLoading(false);
    }
  };

  if (setupRequired === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
        <Card className="max-w-sm rounded-2xl p-6 text-center shadow-sm">
          <h1 className="text-base font-bold">راه‌اندازی قبلاً انجام شده است</h1>
          <p className="mt-2 text-xs leading-6 text-muted-foreground">
            حداقل یک مدیر در سیستم وجود دارد. از صفحه ورود استفاده کنید.
          </p>
          <Button className="mt-4" onClick={() => router.replace("/admin/login")}>
            رفتن به صفحه ورود
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-8">
      <Card className="w-full max-w-md rounded-2xl border-border/70 p-6 shadow-sm">
        <div className="mb-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Rocket className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-lg font-black">راه‌اندازی اولیه</h1>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            اولین حساب مدیر کل را بسازید. این صفحه فقط زمانی فعال است که هیچ مدیری در
            سیستم وجود نداشته باشد و به «کلید راه‌اندازی» نیاز دارد (متغیر محیطی
            SETUP_SECRET_KEY).
          </p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Field
            id="setupKey"
            label="کلید راه‌اندازی (SETUP_SECRET_KEY)"
            value={form.setupKey}
            onChange={(v) => setForm({ ...form, setupKey: v })}
            type="password"
          />
          <Field
            id="displayName"
            label="نام نمایشی"
            value={form.displayName}
            onChange={(v) => setForm({ ...form, displayName: v })}
          />
          <Field
            id="username"
            label="نام کاربری (انگلیسی)"
            value={form.username}
            onChange={(v) => setForm({ ...form, username: v })}
            ltr
          />
          <Field
            id="email"
            label="ایمیل (اختیاری)"
            value={form.email}
            onChange={(v) => setForm({ ...form, email: v })}
            type="email"
            ltr
            required={false}
          />
          <Field
            id="password"
            label="رمز عبور (حداقل ۱۰ نویسه)"
            value={form.password}
            onChange={(v) => setForm({ ...form, password: v })}
            type="password"
            ltr
          />
          {details.length > 0 ? (
            <ul className="space-y-1 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] text-destructive">
              {details.map((d, i) => (
                <li key={i}>
                  {d.field}: {d.message}
                </li>
              ))}
            </ul>
          ) : null}
          {error ? (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
              {error}
            </p>
          ) : null}
          <Button type="submit" className="h-10 w-full" disabled={loading}>
            {loading ? "در حال ایجاد…" : "ایجاد مدیر کل و ورود"}
          </Button>
        </form>
      </Card>
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  type = "text",
  ltr = false,
  required = true,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  ltr?: boolean;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Input
        id={id}
        dir={ltr ? "ltr" : undefined}
        className={`h-10 text-sm ${ltr ? "text-left" : ""}`}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
      />
    </div>
  );
}
