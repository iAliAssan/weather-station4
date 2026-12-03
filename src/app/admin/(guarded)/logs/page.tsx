"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { faRelativeTime } from "@/lib/i18n/format";
import { formatJalaliDateTime } from "@/lib/i18n/jalali";

interface LogRow {
  id: string;
  level: string;
  category: string;
  message: string;
  details: string | null;
  adminId: string | null;
  createdAt: string;
}

const LEVELS: Record<string, { label: string; cls: string }> = {
  info: { label: "اطلاعات", cls: "border-sky-500/40 text-sky-600" },
  warn: { label: "هشدار", cls: "border-amber-500/40 text-amber-600" },
  error: { label: "خطا", cls: "border-destructive/40 text-destructive" },
};

const CATEGORIES: Record<string, string> = {
  system: "سیستم",
  auth: "احراز هویت",
  device: "دستگاه",
  api: "API",
  admin: "مدیریتی",
  "open-meteo": "Open-Meteo",
};

export default function AdminLogsPage() {
  const [rows, setRows] = useState<LogRow[] | null>(null);
  const [level, setLevel] = useState("all");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), pageSize: "30" });
    if (level !== "all") params.set("level", level);
    if (category !== "all") params.set("category", category);
    fetch(`/api/admin/logs?${params}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled || !json.success) return;
        setRows(json.data as LogRow[]);
        setTotalPages(json.meta.totalPages as number);
      })
      .catch(() => {
        /* keep previous rows on transient errors */
      });
    return () => {
      cancelled = true;
    };
  }, [page, level, category]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-black">گزارش‌های سیستم</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          رویدادها، هشدارها و خطاها — اطلاعات حساس در گزارش‌ها ذخیره نمی‌شود.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Select value={level} onValueChange={(v) => { setLevel(v); setPage(1); }}>
          <SelectTrigger className="h-9 w-36 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">همه سطوح</SelectItem>
            <SelectItem value="info" className="text-xs">اطلاعات</SelectItem>
            <SelectItem value="warn" className="text-xs">هشدار</SelectItem>
            <SelectItem value="error" className="text-xs">خطا</SelectItem>
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={(v) => { setCategory(v); setPage(1); }}>
          <SelectTrigger className="h-9 w-40 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs">همه دسته‌ها</SelectItem>
            {Object.entries(CATEGORIES).map(([k, v]) => (
              <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card className="overflow-hidden rounded-2xl border-border/70 shadow-sm">
        {rows === null ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="px-4 py-10 text-center text-xs text-muted-foreground">
            گزارشی با این فیلترها پیدا نشد.
          </p>
        ) : (
          <ul className="divide-y divide-border/50">
            {rows.map((r) => {
              const lv = LEVELS[r.level] ?? LEVELS.info;
              return (
                <li key={r.id} className="px-4 py-3">
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 text-right"
                    onClick={() => setExpanded(expanded === r.id ? null : r.id)}
                  >
                    <Badge variant="outline" className={`shrink-0 text-[9px] ${lv.cls}`}>
                      {lv.label}
                    </Badge>
                    <Badge variant="secondary" className="shrink-0 text-[9px] font-normal">
                      {CATEGORIES[r.category] ?? r.category}
                    </Badge>
                    <span className="min-w-0 flex-1 truncate text-xs">{r.message}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground" title={formatJalaliDateTime(new Date(r.createdAt))}>
                      {faRelativeTime(new Date(r.createdAt))}
                    </span>
                  </button>
                  {expanded === r.id && r.details ? (
                    <pre
                      className="mt-2 overflow-x-auto rounded-lg bg-muted/60 p-3 text-[10px] leading-5 scroll-thin"
                      dir="ltr"
                    >
                      {(() => {
                        try {
                          return JSON.stringify(JSON.parse(r.details), null, 2);
                        } catch {
                          return r.details;
                        }
                      })()}
                    </pre>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex items-center justify-between border-t border-border/60 px-4 py-3 text-[11px] text-muted-foreground">
          <span>صفحه {page} از {totalPages}</span>
          <div className="flex gap-1.5">
            <Button variant="outline" size="sm" className="h-7 text-[11px]" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              قبلی
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-[11px]" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              بعدی
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
