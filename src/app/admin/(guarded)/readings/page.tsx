"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Search, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { faNumber } from "@/lib/i18n/format";
import { formatJalaliDateTime } from "@/lib/i18n/jalali";
import { useToast } from "@/hooks/use-toast";

interface ReadingRow {
  id: string;
  deviceId: string;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
  measuredAt: string;
  receivedAt: string;
  source: string;
}

interface DeviceInfo {
  deviceId: string;
  name: string;
  isTest: boolean;
}

export default function AdminReadingsPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<ReadingRow[] | null>(null);
  const [devices, setDevices] = useState<DeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [editing, setEditing] = useState<ReadingRow | null>(null);
  const [deleting, setDeleting] = useState<ReadingRow | null>(null);
  const [editForm, setEditForm] = useState({ temperature: "", humidity: "", pressure: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (deviceId !== "all") params.set("deviceId", deviceId);
    if (from) params.set("from", new Date(from).toISOString());
    if (to) params.set("to", new Date(to).toISOString());
    const res = await fetch(`/api/admin/readings?${params}`, { cache: "no-store" });
    const json = await res.json();
    if (json.success) {
      setRows(json.data.items);
      setDevices(json.data.devices);
      setTotal(json.meta.total);
      setTotalPages(json.meta.totalPages);
    }
  }, [page, deviceId, from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveEdit = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      const body: Record<string, number | null> = {};
      if (editForm.temperature !== "") body.temperature = Number(editForm.temperature);
      if (editForm.humidity !== "") body.humidity = Number(editForm.humidity);
      if (editForm.pressure !== "") body.pressure = Number(editForm.pressure);
      const res = await fetch(`/api/admin/readings`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: editing.id, ...body }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "خطا");
      toast({ description: "رکورد اصلاح شد و در گزارش مدیریتی ثبت گردید." });
      setEditing(null);
      void load();
    } catch (e) {
      toast({ description: e instanceof Error ? e.message : "خطا", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const doDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/readings?id=${deleting.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "خطا");
      toast({ description: "رکورد حذف شد و در گزارش مدیریتی ثبت گردید." });
      setDeleting(null);
      void load();
    } catch (e) {
      toast({ description: e instanceof Error ? e.message : "خطا", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-black">مدیریت داده‌های هواشناسی</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          جست‌وجو، بررسی و اصلاح خوانش‌های ثبت‌شده — هر تغییر در گزارش مدیریتی ثبت می‌شود.
        </p>
      </div>

      {/* Filters */}
      <Card className="rounded-2xl border-border/70 p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-48">
            <label className="mb-1.5 block text-[11px] text-muted-foreground">دستگاه</label>
            <Select value={deviceId} onValueChange={(v) => { setDeviceId(v); setPage(1); }}>
              <SelectTrigger className="h-10 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">همه دستگاه‌ها</SelectItem>
                {devices.map((d) => (
                  <SelectItem key={d.deviceId} value={d.deviceId} className="text-xs">
                    {d.deviceId} {d.isTest ? "(آزمایشی)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] text-muted-foreground">از تاریخ</label>
            <Input
              type="date"
              dir="ltr"
              className="h-10 w-40 text-xs"
              value={from}
              onChange={(e) => { setFrom(e.target.value); setPage(1); }}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] text-muted-foreground">تا تاریخ</label>
            <Input
              type="date"
              dir="ltr"
              className="h-10 w-40 text-xs"
              value={to}
              onChange={(e) => { setTo(e.target.value); setPage(1); }}
            />
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Search className="h-3.5 w-3.5" />
            {faNumber(total, 0)} رکورد
          </div>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden rounded-2xl border-border/70 shadow-sm">
        {rows === null ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="px-4 py-10 text-center text-xs text-muted-foreground">
            داده‌ای برای فیلترهای انتخابی وجود ندارد.
          </p>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/60 bg-muted/40 text-[11px] text-muted-foreground">
                  <th className="px-3 py-2.5 text-right font-medium">زمان اندازه‌گیری</th>
                  <th className="px-3 py-2.5 text-right font-medium">دستگاه</th>
                  <th className="px-3 py-2.5 text-right font-medium">دما (°C)</th>
                  <th className="px-3 py-2.5 text-right font-medium">رطوبت (٪)</th>
                  <th className="px-3 py-2.5 text-right font-medium">فشار (hPa)</th>
                  <th className="px-3 py-2.5 text-right font-medium">زمان دریافت</th>
                  <th className="px-3 py-2.5 text-right font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-border/40 text-tabular-nums last:border-0">
                    <td className="whitespace-nowrap px-3 py-2.5">
                      {formatJalaliDateTime(new Date(r.measuredAt))}
                    </td>
                    <td className="px-3 py-2.5" dir="ltr">{r.deviceId}</td>
                    <td className="px-3 py-2.5">{r.temperature === null ? "—" : faNumber(r.temperature, 1)}</td>
                    <td className="px-3 py-2.5">{r.humidity === null ? "—" : faNumber(r.humidity, 1)}</td>
                    <td className="px-3 py-2.5">{r.pressure === null ? "—" : faNumber(r.pressure, 1)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-muted-foreground">
                      {formatJalaliDateTime(new Date(r.receivedAt))}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          aria-label="اصلاح رکورد"
                          onClick={() => {
                            setEditing(r);
                            setEditForm({
                              temperature: r.temperature?.toString() ?? "",
                              humidity: r.humidity?.toString() ?? "",
                              pressure: r.pressure?.toString() ?? "",
                            });
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          aria-label="حذف رکورد"
                          onClick={() => setDeleting(r)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-border/60 px-4 py-3 text-[11px] text-muted-foreground">
          <span>صفحه {faNumber(page)} از {faNumber(totalPages)}</span>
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

      {/* Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm">اصلاح رکورد</DialogTitle>
            <DialogDescription className="text-[11px] leading-5">
              زمان اندازه‌گیری: {editing ? formatJalaliDateTime(new Date(editing.measuredAt)) : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-[11px]">دما (°C)</Label>
              <Input dir="ltr" className="h-9 text-xs" value={editForm.temperature}
                onChange={(e) => setEditForm({ ...editForm, temperature: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px]">رطوبت (٪)</Label>
              <Input dir="ltr" className="h-9 text-xs" value={editForm.humidity}
                onChange={(e) => setEditForm({ ...editForm, humidity: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px]">فشار (hPa)</Label>
              <Input dir="ltr" className="h-9 text-xs" value={editForm.pressure}
                onChange={(e) => setEditForm({ ...editForm, pressure: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setEditing(null)}>انصراف</Button>
            <Button size="sm" onClick={saveEdit} disabled={busy}>ذخیره اصلاحات</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete dialog */}
      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm">حذف رکورد</DialogTitle>
            <DialogDescription className="text-[11px] leading-5">
              آیا از حذف این خوانش مطمئن هستید؟ این عملیات در گزارش مدیریتی ثبت می‌شود و
              قابل بازگشت نیست.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDeleting(null)}>انصراف</Button>
            <Button variant="destructive" size="sm" onClick={doDelete} disabled={busy}>حذف</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
