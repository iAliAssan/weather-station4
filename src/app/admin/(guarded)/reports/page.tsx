"use client";

import { useEffect, useState } from "react";
import { Check, Clock, Trash2, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { formatJalaliDateTime } from "@/lib/i18n/jalali";

interface ReportRow {
  id: string;
  submitterName: string;
  contactInfo: string | null;
  description: string | null;
  hasImage: boolean;
  imageUrl: string | null;
  fileSize: number | null;
  mimeType: string | null;
  status: string;
  submittedAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
}

type StatusTab = "pending" | "approved" | "rejected";

const TAB_LABELS: Record<StatusTab, string> = {
  pending: "در انتظار بررسی",
  approved: "تأییدشده",
  rejected: "ردشده",
};

export default function AdminReportsPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState<StatusTab>("pending");
  const [reports, setReports] = useState<ReportRow[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = (status: StatusTab) => {
    setReports(null);
    fetch(`/api/admin/reports?status=${status}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => j.success && setReports(j.data.reports));
  };

  useEffect(() => {
    load(tab);
  }, [tab]);

  const review = async (id: string, status: "approved" | "rejected") => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/reports/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "خطا");
      toast({
        description:
          status === "approved"
            ? "گزارش تأیید شد و در سایت نمایش داده می‌شود."
            : "گزارش رد شد.",
      });
      load(tab);
    } catch (e) {
      toast({
        description: e instanceof Error ? e.message : "خطا",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("این گزارش برای همیشه حذف شود؟")) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/reports/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "خطا");
      toast({ description: "گزارش حذف شد." });
      load(tab);
    } catch (e) {
      toast({
        description: e instanceof Error ? e.message : "خطا",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-black">گزارش‌های مردم</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          بررسی، تأیید یا رد مشاهدات آب‌وهوایی ارسالی اهالی — فقط گزارش‌های
          تأییدشده در سایت نمایش داده می‌شوند.
        </p>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as StatusTab)}>
        <TabsList>
          {(Object.keys(TAB_LABELS) as StatusTab[]).map((k) => (
            <TabsTrigger key={k} value={k} className="text-xs">
              {TAB_LABELS[k]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {reports === null ? (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <Card className="rounded-2xl border-border/70 p-8 text-center shadow-sm">
          <Clock className="mx-auto h-8 w-8 text-muted-foreground/40" aria-hidden />
          <p className="mt-3 text-sm font-bold text-muted-foreground">
            {tab === "pending"
              ? "گزارشی در انتظار بررسی نیست."
              : tab === "approved"
                ? "هنوز گزارش تأییدشده‌ای وجود ندارد."
                : "گزارش ردشده‌ای وجود ندارد."}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <Card key={r.id} className="rounded-2xl border-border/70 p-4 shadow-sm">
              <div className="flex min-w-0 items-start gap-3.5">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-muted text-[10px] text-muted-foreground">
                  بدون عکس
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-sm font-bold">{r.submitterName}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {formatJalaliDateTime(new Date(r.submittedAt))}
                    </span>
                    {r.fileSize ? (
                      <span className="text-[10px] text-muted-foreground">
                        ({Math.round(r.fileSize / 1024)} KB)
                      </span>
                    ) : null}
                  </div>
                  {r.description ? (
                    <p className="mt-1.5 text-xs leading-6 text-foreground/90">
                      {r.description}
                    </p>
                  ) : null}
                  {r.reviewNote ? (
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      یادداشت بررسی: {r.reviewNote}
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-2">
                    {r.status === "pending" ? (
                      <>
                        <Button
                          size="sm"
                          className="h-8 gap-1 rounded-lg px-3 text-[11px]"
                          disabled={busyId === r.id}
                          onClick={() => review(r.id, "approved")}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden />
                          تأیید و نمایش
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 rounded-lg px-3 text-[11px]"
                          disabled={busyId === r.id}
                          onClick={() => review(r.id, "rejected")}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden />
                          رد
                        </Button>
                      </>
                    ) : r.status === "approved" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1 rounded-lg px-3 text-[11px]"
                        disabled={busyId === r.id}
                        onClick={() => review(r.id, "rejected")}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                        لغو تأیید
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1 rounded-lg px-3 text-[11px]"
                        disabled={busyId === r.id}
                        onClick={() => review(r.id, "approved")}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden />
                        تأیید
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 gap-1 rounded-lg px-3 text-[11px] text-destructive hover:text-destructive"
                      disabled={busyId === r.id}
                      onClick={() => remove(r.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      حذف
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
