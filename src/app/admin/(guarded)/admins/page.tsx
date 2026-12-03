"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, UserPlus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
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
import { useToast } from "@/hooks/use-toast";
import { faRelativeTime } from "@/lib/i18n/format";

interface AdminRow {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  role: { key: string; name: string };
  isActive: boolean;
  lastLoginAt: string | null;
  lockedUntil: string | null;
  failedLoginCount: number;
  createdAt: string;
}

interface RoleRow {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  adminCount: number;
  permissions: string[];
}

export default function AdminAdminsPage() {
  const { toast } = useToast();
  const [admins, setAdmins] = useState<AdminRow[] | null>(null);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<AdminRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [createForm, setCreateForm] = useState({
    username: "",
    displayName: "",
    email: "",
    password: "",
    roleId: "",
  });
  const [editForm, setEditForm] = useState({ roleId: "", displayName: "", password: "" });

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/admins", { cache: "no-store" });
    const json = await res.json();
    if (json.success) {
      setAdmins(json.data.admins);
      setRoles(json.data.roles);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/admins", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(createForm),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "خطا");
      toast({ description: "مدیر جدید ایجاد شد." });
      setCreating(false);
      setCreateForm({ username: "", displayName: "", email: "", password: "", roleId: "" });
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
      const body: Record<string, string> = {};
      if (editForm.roleId) body.roleId = editForm.roleId;
      if (editForm.displayName) body.displayName = editForm.displayName;
      if (editForm.password) body.password = editForm.password;
      const res = await fetch(`/api/admin/admins?id=${editing.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "خطا");
      toast({ description: "تغییرات ذخیره شد. مدیر باید دوباره وارد شود." });
      setEditing(null);
      void load();
    } catch (e) {
      toast({ description: e instanceof Error ? e.message : "خطا", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (admin: AdminRow) => {
    const res = await fetch(`/api/admin/admins?id=${admin.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isActive: !admin.isActive }),
    });
    const json = await res.json();
    if (json.success) {
      toast({ description: "وضعیت مدیر تغییر کرد." });
      void load();
    } else {
      toast({ description: json.error?.message ?? "خطا", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black">مدیریت مدیران</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            افزودن و مدیریت مدیران و سطوح دسترسی — تغییرات حساس در گزارش‌ها ثبت می‌شود.
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
          <UserPlus className="h-4 w-4" />
          افزودن مدیر
        </Button>
      </div>

      {/* Roles summary */}
      <div className="grid gap-3 sm:grid-cols-3">
        {roles.map((r) => (
          <Card key={r.id} className="rounded-2xl border-border/70 p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold">
                <ShieldCheck className="h-4 w-4 text-primary" />
                {r.name}
              </div>
              <Badge variant="secondary" className="text-[9px]">{r.adminCount} مدیر</Badge>
            </div>
            <p className="mt-1.5 text-[10px] leading-5 text-muted-foreground">
              {r.description}
            </p>
            <p className="mt-2 text-[10px] text-muted-foreground/70" dir="ltr">
              {r.permissions.length > 0 ? `${r.permissions.length} مجوز` : "همه مجوزها (مدیر کل)"}
            </p>
          </Card>
        ))}
      </div>

      {/* Admins table */}
      <Card className="overflow-hidden rounded-2xl border-border/70 shadow-sm">
        {admins === null ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/60 bg-muted/40 text-[11px] text-muted-foreground">
                  <th className="px-3 py-2.5 text-right font-medium">نام نمایشی</th>
                  <th className="px-3 py-2.5 text-right font-medium">نام کاربری</th>
                  <th className="px-3 py-2.5 text-right font-medium">نقش</th>
                  <th className="px-3 py-2.5 text-right font-medium">وضعیت</th>
                  <th className="px-3 py-2.5 text-right font-medium">آخرین ورود</th>
                  <th className="px-3 py-2.5 text-right font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {admins.map((a) => (
                  <tr key={a.id} className="border-b border-border/40 last:border-0">
                    <td className="px-3 py-2.5 font-bold">{a.displayName}</td>
                    <td className="px-3 py-2.5" dir="ltr">{a.username}</td>
                    <td className="px-3 py-2.5">
                      <Badge variant="secondary" className="text-[10px]">{a.role.name}</Badge>
                    </td>
                    <td className="px-3 py-2.5">
                      {a.isActive ? (
                        <Badge variant="outline" className="border-emerald-500/40 text-[10px] text-emerald-600">فعال</Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground">غیرفعال</Badge>
                      )}
                      {a.lockedUntil && new Date(a.lockedUntil) > new Date() ? (
                        <Badge variant="outline" className="mr-1 border-destructive/40 text-[10px] text-destructive">قفل</Badge>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {a.lastLoginAt ? faRelativeTime(new Date(a.lastLoginAt)) : "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-[10px]"
                          onClick={() => {
                            setEditing(a);
                            setEditForm({ roleId: "", displayName: a.displayName, password: "" });
                          }}
                        >
                          ویرایش
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-[10px]"
                          onClick={() => toggleActive(a)}
                        >
                          {a.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create dialog */}
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm">افزودن مدیر جدید</DialogTitle>
          </DialogHeader>
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <Label className="text-xs">نام نمایشی</Label>
              <Input className="h-9 text-sm" value={createForm.displayName}
                onChange={(e) => setCreateForm({ ...createForm, displayName: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">نام کاربری (انگلیسی)</Label>
              <Input dir="ltr" className="h-9 text-left text-sm" value={createForm.username}
                onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">ایمیل (اختیاری)</Label>
              <Input dir="ltr" type="email" className="h-9 text-left text-sm" value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">رمز عبور موقت (حداقل ۱۰ نویسه)</Label>
              <Input dir="ltr" type="password" className="h-9 text-left text-sm" value={createForm.password}
                onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">نقش</Label>
              <Select value={createForm.roleId} onValueChange={(v) => setCreateForm({ ...createForm, roleId: v })}>
                <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="انتخاب نقش" /></SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id} className="text-xs">{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCreating(false)}>انصراف</Button>
            <Button size="sm" onClick={create} disabled={busy || !createForm.username || !createForm.password || !createForm.roleId}>
              ایجاد مدیر
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm">
              ویرایش مدیر {editing?.displayName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <Label className="text-xs">نام نمایشی</Label>
              <Input className="h-9 text-sm" value={editForm.displayName}
                onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">نقش</Label>
              <Select value={editForm.roleId || editing?.role.key} onValueChange={(v) => setEditForm({ ...editForm, roleId: v })}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id} className="text-xs">
                      {r.name} {r.key === "super_admin" ? "(دسترسی کامل)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[10px] leading-4 text-muted-foreground">
                توجه: تغییر نقش یا رمز عبور، نشست‌های فعال این مدیر را باطل می‌کند.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">رمز عبور جدید (اختیاری)</Label>
              <Input dir="ltr" type="password" className="h-9 text-left text-sm" value={editForm.password}
                onChange={(e) => setEditForm({ ...editForm, password: e.target.value })} placeholder="خالی بگذارید تا تغییر نکند" />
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
