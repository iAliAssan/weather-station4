"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/**
 * Public community-report submission form (client). Compact, mobile
 * friendly, fully Persian. The hidden "website" field is a honeypot
 * for bots; submissions always land in the moderation queue first.
 *
 * Text-only for now: photo upload is temporarily unavailable and the
 * user is informed in Persian directly in the form.
 */
export function ReportForm() {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);

    const nameTrim = name.trim();
    const descTrim = description.trim();
    if (nameTrim.length < 2) {
      setError("نام خود را بنویسید (حداقل ۲ نویسه).");
      return;
    }
    if (descTrim.length < 5) {
      setError("چند کلمه درباره هوای محل خود بنویسید.");
      return;
    }
    if (descTrim.length > 500) {
      setError("متن گزارش باید کوتاه‌تر باشد (حداکثر ۵۰۰ نویسه).");
      return;
    }

    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("name", nameTrim);
      fd.set("description", descTrim);
      fd.set("website", ""); // honeypot

      const res = await fetch("/api/site/reports", { method: "POST", body: fd });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error?.message ?? "ارسال گزارش ناموفق بود.");
      }
      setDone(true);
      setName("");
      setDescription("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ارسال گزارش ناموفق بود.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="flex min-w-0 items-start gap-3 rounded-2xl bg-emerald-500/10 px-4 py-3.5">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-emerald-700 dark:text-emerald-400">
            گزارش شما ثبت شد، سپاس!
          </p>
          <p className="mt-0.5 text-xs leading-6 text-muted-foreground">
            پس از تأیید مدیر، گزارش شما در همین بخش برای بقیه اهالی نمایش داده می‌شود.
          </p>
          <button
            type="button"
            className="mt-1.5 text-xs font-bold text-primary hover:underline"
            onClick={() => setDone(false)}
          >
            ارسال گزارش دیگر
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="min-w-0" noValidate>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="report-name" className="text-xs">
            نام شما
          </Label>
          <Input
            id="report-name"
            className="h-10 bg-white text-sm shadow-sm dark:bg-white/5"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثلاً: علی رضایی"
            autoComplete="off"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="report-desc" className="text-xs">
            چه هوایی دارد؟
          </Label>
          <Textarea
            id="report-desc"
            className="min-h-20 bg-white text-sm shadow-sm dark:bg-white/5"
            value={description}
            maxLength={500}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="مثلاً: از ظهر در محله کنجد باران می‌بارد."
          />
        </div>
      </div>

      <p className="mt-2 text-[11px] leading-6 text-muted-foreground">
        ارسال عکس موقتاً غیرفعال است؛ گزارش‌ها فعلاً فقط متنی هستند.
      </p>

      {error ? (
        <p role="alert" className="mt-2 text-xs font-medium text-primary">
          {error}
        </p>
      ) : null}

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-[10px] leading-5 text-muted-foreground/80">
          گزارش‌ها پس از بررسی مدیر نمایش داده می‌شوند.
        </p>
        <Button
          type="submit"
          size="sm"
          className="h-10 shrink-0 gap-1.5 rounded-xl px-5 text-xs font-bold"
          disabled={busy}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Send className="h-4 w-4" aria-hidden />
          )}
          ارسال گزارش
        </Button>
      </div>
    </form>
  );
}
