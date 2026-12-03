"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, KeyRound, KeySquare, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { faRelativeTime, toPersianDigits } from "@/lib/i18n/format";

interface ApiKeyRow {
  id: string;
  name: string;
  description: string | null;
  kind: string;
  keyPrefix: string;
  isActive: boolean;
  revokedAt: string | null;
  expiresAt: string | null;
  rateLimitPerMinute: number;
  rateLimitPerDay: number;
  requestCount: number;
  lastUsedAt: string | null;
  permissions: string[];
  createdBy: string | null;
  createdAt: string;
}

interface ApiPermission {
  key: string;
  name: string;
  description: string | null;
}

const PERMISSION_LABELS: Record<string, string> = {
  "weather.current.view": "وضعیت فعلی",
  "weather.forecast.view": "پیش‌بینی",
  "weather.history.view": "تاریخچه",
  "weather.comparison.view": "مقایسه مناطق",
  "device.ingest": "ارسال داده دستگاه",
};

export default function AdminApiKeysPage() {
  const { toast } = useToast();
  const [keys, setKeys] = useState<ApiKeyRow[] | null>(null);
  const [permissions, setPermissions] = useState<ApiPermission[]>([]);
  const [creating, setCreating] = useState(false);
  const [newKeyResult, setNewKeyResult] = useState<string | null>(null);
  const [editing, setEditing] = useState<ApiKeyRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    permissions: [] as string[],
    expiresAt: "",
    rateLimitPerMinute: "60",
    rateLimitPerDay: "10000",
  });
  const [editForm, setEditForm] = useState({
    name: "",
    description: "",
    permissions: [] as string[],
    expiresAt: "",
    rateLimitPerMinute: "60",
    rateLimitPerDay: "10000",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/api-keys", { cache: "no-store" });
    const json = await res.json();
    if (json.success) {
      setKeys(json.data.keys);
      setPermissions(json.data.availablePermissions);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/api-keys", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          description: form.description || undefined,
          permissions: form.permissions,
          expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
          rateLimitPerMinute: Number(form.rateLimitPerMinute),
          rateLimitPerDay: Number(form.rateLimitPerDay),
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "خطا");
      setCreating(false);
      setNewKeyResult(json.data.fullKey);
      setForm({ name: "", description: "", permissions: [], expiresAt: "", rateLimitPerMinute: "60", rateLimitPerDay: "10000" });
      void load();
    } catch (e) {
      toast({ description: e instanceof Error ? e.message : "خطا", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/api-keys?id=${editing.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: editForm.name,
          description: editForm.description,
          permissions: editForm.permissions,
          expiresAt: editForm.expiresAt ? new Date(editForm.expiresAt).toISOString() : null,
          rateLimitPerMinute: Number(editForm.rateLimitPerMinute),
          rateLimitPerDay: Number(editForm.rateLimitPerDay),
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "خطا");
      toast({ description: "تغییرات کلید ذخیره شد." });
      setEditing(null);
      void load();
    } catch (e) {
      toast({ description: e instanceof Error ? e.message : "خطا", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (key: ApiKeyRow) => {
    if (!confirm(`لغو کلید «${key.name}»؟ این عملیات قابل بازگشت نیست.`)) return;
    const res = await fetch(`/api/admin/api-keys?id=${key.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ revoked: true }),
    });
    const json = await res.json();
    if (json.success) {
      toast({ description: "کلید لغو شد." });
      void load();
    } else {
      toast({ description: json.error?.message ?? "خطا", variant: "destructive" });
    }
  };

  const toggleActive = async (key: ApiKeyRow) => {
    const res = await fetch(`/api/admin/api-keys?id=${key.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isActive: !key.isActive }),
    });
    const json = await res.json();
    if (json.success) void load();
  };

  const copyKey = async () => {
    if (!newKeyResult) return;
    try {
      await navigator.clipboard.writeText(newKeyResult);
      toast({ description: "کلید در حافظه کپی شد." });
    } catch {
      toast({ description: "کپی خودکار ممکن نبود؛ دستی انتخاب و کپی کنید.", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black">کلیدهای API</h1>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            ساخت و مدیریت کلیدهای دسترسی به API عمومی — کلید کامل فقط یک‌بار هنگام ساخت
            نمایش داده می‌شود و فقط هش آن ذخیره می‌گردد.
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" />
          کلید جدید
        </Button>
      </div>

      {keys === null ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : keys.length === 0 ? (
        <Card className="rounded-2xl border-border/70 p-8 text-center shadow-sm">
          <KeySquare className="mx-auto h-8 w-8 text-muted-foreground/50" />
          <p className="mt-2 text-sm font-bold text-muted-foreground">هنوز کلیدی ساخته نشده است</p>
          <p className="mt-1 text-xs text-muted-foreground">
            برای استفاده از API عمومی (/api/v1/...) حداقل یک کلید با مجوزهای موردنیاز بسازید.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {keys.map((k) => (
            <Card key={k.id} className="rounded-2xl border-border/70 p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <KeyRound className="h-4 w-4 text-primary" />
                    <span className="text-sm font-bold">{k.name}</span>
                    <code className="rounded bg-muted px-1.5 py-0.5 text-[10px]" dir="ltr">
                      {k.keyPrefix}…
                    </code>
                    {k.isActive && !k.revokedAt ? (
                      <Badge variant="outline" className="border-emerald-500/40 text-[9px] text-emerald-600">فعال</Badge>
                    ) : k.revokedAt ? (
                      <Badge variant="outline" className="border-destructive/40 text-[9px] text-destructive">لغوشده</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[9px] text-muted-foreground">غیرفعال</Badge>
                    )}
                    {k.expiresAt && new Date(k.expiresAt) < new Date() ? (
                      <Badge variant="outline" className="border-amber-500/40 text-[9px] text-amber-600">منقضی</Badge>
                    ) : null}
                  </div>
                  {k.description ? (
                    <p className="mt-1 text-[11px] text-muted-foreground">{k.description}</p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {k.permissions.map((p) => (
                      <Badge key={p} variant="secondary" className="text-[9px] font-normal">
                        {PERMISSION_LABELS[p] ?? p}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="text-left text-[10px] leading-5 text-muted-foreground">
                  <div>درخواست‌ها: {toPersianDigits(k.requestCount.toLocaleString("en-US"))}</div>
                  <div>
                    آخرین استفاده: {k.lastUsedAt ? faRelativeTime(new Date(k.lastUsedAt)) : "—"}
                  </div>
                  <div dir="ltr">
                    {k.rateLimitPerMinute}/min · {k.rateLimitPerDay}/day
                  </div>
                </div>
              </div>
              {!k.revokedAt ? (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-border/50 pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-[11px]"
                    onClick={() => {
                      setEditing(k);
                      setEditForm({
                        name: k.name,
                        description: k.description ?? "",
                        permissions: k.permissions,
                        expiresAt: k.expiresAt ? k.expiresAt.slice(0, 10) : "",
                        rateLimitPerMinute: String(k.rateLimitPerMinute),
                        rateLimitPerDay: String(k.rateLimitPerDay),
                      });
                    }}
                  >
                    ویرایش
                  </Button>
                  <div className="flex items-center gap-1.5">
                    <Switch checked={k.isActive} onCheckedChange={() => toggleActive(k)} aria-label="فعال/غیرفعال" />
                    <span className="text-[10px] text-muted-foreground">فعال</span>
                  </div>
                  <Button variant="ghost" size="sm" className="h-7 text-[11px] text-destructive" onClick={() => revoke(k)}>
                    لغو کلید
                  </Button>
                </div>
              ) : null}
            </Card>
          ))}
        </div>
      )}

      {/* Create dialog */}
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-h-[90vh] overflow-y-auto scroll-thin sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">ساخت کلید API جدید</DialogTitle>
            <DialogDescription className="text-[11px]">
              کلید کامل پس از ساخت فقط یک‌بار نمایش داده می‌شود.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <Label className="text-xs">نام کلید</Label>
              <Input className="h-9 text-sm" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="مثلاً: نمایشگر مدرسه" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">توضیحات (اختیاری)</Label>
              <Input className="h-9 text-sm" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <Label className="mb-2 block text-xs">مجوزها</Label>
              <div className="space-y-2">
                {permissions.map((p) => (
                  <div key={p.key} className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2">
                    <div>
                      <div className="text-[11px] font-bold">{p.name}</div>
                      <code className="text-[9px] text-muted-foreground" dir="ltr">{p.key}</code>
                    </div>
                    <Switch
                      checked={form.permissions.includes(p.key)}
                      onCheckedChange={(v) =>
                        setForm({
                          ...form,
                          permissions: v
                            ? [...form.permissions, p.key]
                            : form.permissions.filter((x) => x !== p.key),
                        })
                      }
                      aria-label={p.name}
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px]">انقضا (اختیاری)</Label>
                <Input dir="ltr" type="date" className="h-9 text-xs" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px]">محدودیت/دقیقه</Label>
                <Input dir="ltr" type="number" className="h-9 text-xs" value={form.rateLimitPerMinute} onChange={(e) => setForm({ ...form, rateLimitPerMinute: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px]">محدودیت/روز</Label>
                <Input dir="ltr" type="number" className="h-9 text-xs" value={form.rateLimitPerDay} onChange={(e) => setForm({ ...form, rateLimitPerDay: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCreating(false)}>انصراف</Button>
            <Button size="sm" onClick={create} disabled={busy || !form.name || form.permissions.length === 0}>
              ساخت کلید
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New key reveal (once) */}
      <Dialog open={!!newKeyResult} onOpenChange={(o) => !o && setNewKeyResult(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">کلید ساخته شد — آن را ذخیره کنید</DialogTitle>
            <DialogDescription className="text-[11px] leading-5">
              این کلید فقط همین یک‌بار نمایش داده می‌شود. در دیتابیس فقط هش امن آن ذخیره
              می‌شود و بازیابی کلید اصلی از سرور ممکن نیست.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/50 p-3">
            <code className="min-w-0 flex-1 break-all text-[11px]" dir="ltr">{newKeyResult}</code>
            <Button variant="outline" size="icon" className="h-8 w-8 shrink-0" onClick={copyKey} aria-label="کپی کلید">
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <DialogFooter>
            <Button size="sm" onClick={() => setNewKeyResult(null)}>ذخیره کردم</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto scroll-thin sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">ویرایش کلید {editing?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <Label className="text-xs">نام کلید</Label>
              <Input className="h-9 text-sm" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">توضیحات</Label>
              <Input className="h-9 text-sm" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
            </div>
            <div>
              <Label className="mb-2 block text-xs">مجوزها</Label>
              <div className="space-y-2">
                {permissions.map((p) => (
                  <div key={p.key} className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2">
                    <span className="text-[11px]">{p.name}</span>
                    <Switch
                      checked={editForm.permissions.includes(p.key)}
                      onCheckedChange={(v) =>
                        setEditForm({
                          ...editForm,
                          permissions: v
                            ? [...editForm.permissions, p.key]
                            : editForm.permissions.filter((x) => x !== p.key),
                        })
                      }
                      aria-label={p.name}
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px]">انقضا</Label>
                <Input dir="ltr" type="date" className="h-9 text-xs" value={editForm.expiresAt} onChange={(e) => setEditForm({ ...editForm, expiresAt: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px]">محدودیت/دقیقه</Label>
                <Input dir="ltr" type="number" className="h-9 text-xs" value={editForm.rateLimitPerMinute} onChange={(e) => setEditForm({ ...editForm, rateLimitPerMinute: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px]">محدودیت/روز</Label>
                <Input dir="ltr" type="number" className="h-9 text-xs" value={editForm.rateLimitPerDay} onChange={(e) => setEditForm({ ...editForm, rateLimitPerDay: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setEditing(null)}>انصراف</Button>
            <Button size="sm" onClick={saveEdit} disabled={busy}>ذخیره</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
