"use client";

import { useCallback, useEffect, useState } from "react";
import { MapPinPlus, Pencil, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

interface Location {
  id: string;
  name: string;
  slug: string;
  latitude: number;
  longitude: number;
  sortOrder: number;
  isActive: boolean;
  showTemperature: boolean;
  showHumidity: boolean;
  showPressure: boolean;
  showSkyCondition: boolean;
  showRainProbability: boolean;
  showWind: boolean;
}

const emptyForm = {
  name: "",
  slug: "",
  latitude: "",
  longitude: "",
  sortOrder: "0",
  isActive: true,
  showTemperature: true,
  showHumidity: true,
  showPressure: false,
  showSkyCondition: true,
  showRainProbability: true,
  showWind: true,
};

export default function AdminLocationsPage() {
  const { toast } = useToast();
  const [locations, setLocations] = useState<Location[] | null>(null);
  const [editing, setEditing] = useState<Location | "new" | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/locations", { cache: "no-store" });
    const json = await res.json();
    if (json.success) setLocations(json.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openNew = () => {
    setForm(emptyForm);
    setEditing("new");
  };

  const openEdit = (loc: Location) => {
    setForm({
      name: loc.name,
      slug: loc.slug,
      latitude: String(loc.latitude),
      longitude: String(loc.longitude),
      sortOrder: String(loc.sortOrder),
      isActive: loc.isActive,
      showTemperature: loc.showTemperature,
      showHumidity: loc.showHumidity,
      showPressure: loc.showPressure,
      showSkyCondition: loc.showSkyCondition,
      showRainProbability: loc.showRainProbability,
      showWind: loc.showWind,
    });
    setEditing(loc);
  };

  const save = async () => {
    setBusy(true);
    try {
      const body = {
        name: form.name,
        slug: form.slug,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        sortOrder: Number(form.sortOrder) || 0,
        isActive: form.isActive,
        showTemperature: form.showTemperature,
        showHumidity: form.showHumidity,
        showPressure: form.showPressure,
        showSkyCondition: form.showSkyCondition,
        showRainProbability: form.showRainProbability,
        showWind: form.showWind,
      };
      const res = await fetch(
        editing === "new" ? "/api/admin/locations" : `/api/admin/locations?id=${(editing as Location).id}`,
        {
          method: editing === "new" ? "POST" : "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message ?? "خطا");
      toast({ description: "منطقه ذخیره شد." });
      setEditing(null);
      void load();
    } catch (e) {
      toast({ description: e instanceof Error ? e.message : "خطا", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (loc: Location) => {
    if (!confirm(`حذف منطقه «${loc.name}»؟`)) return;
    const res = await fetch(`/api/admin/locations?id=${loc.id}`, { method: "DELETE" });
    const json = await res.json();
    if (json.success) {
      toast({ description: "منطقه حذف شد." });
      void load();
    } else {
      toast({ description: json.error?.message ?? "خطا", variant: "destructive" });
    }
  };

  const toggleActive = async (loc: Location) => {
    const res = await fetch(`/api/admin/locations?id=${loc.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isActive: !loc.isActive }),
    });
    const json = await res.json();
    if (json.success) void load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black">مناطق اطراف</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            مدیریت مناطق مقایسه آب‌وهوا — نام، مختصات و اطلاعات قابل نمایش هر منطقه.
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={openNew}>
          <MapPinPlus className="h-4 w-4" />
          افزودن منطقه
        </Button>
      </div>

      {locations === null ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {locations.map((loc) => (
            <Card key={loc.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-border/70 p-4 shadow-sm">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold">{loc.name}</span>
                  <Badge variant="secondary" className="text-[9px]" dir="ltr">{loc.slug}</Badge>
                  {!loc.isActive ? (
                    <Badge variant="outline" className="text-[9px] text-muted-foreground">غیرفعال</Badge>
                  ) : null}
                </div>
                <div className="mt-1 text-[11px] text-muted-foreground" dir="ltr">
                  {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)} · order {loc.sortOrder}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <Switch
                    checked={loc.isActive}
                    onCheckedChange={() => toggleActive(loc)}
                    aria-label="فعال/غیرفعال"
                  />
                  <span className="text-[10px] text-muted-foreground">فعال</span>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="ویرایش" onClick={() => openEdit(loc)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" aria-label="حذف" onClick={() => remove(loc)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto scroll-thin sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm">
              {editing === "new" ? "افزودن منطقه جدید" : "ویرایش منطقه"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">نام منطقه</Label>
              <Input className="h-9 text-sm" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">شناسه (انگلیسی، با خط تیره)</Label>
              <Input dir="ltr" className="h-9 text-left text-sm" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">عرض جغرافیایی</Label>
              <Input dir="ltr" type="number" step="0.0001" className="h-9 text-left text-sm" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">طول جغرافیایی</Label>
              <Input dir="ltr" type="number" step="0.0001" className="h-9 text-left text-sm" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">ترتیب نمایش</Label>
              <Input dir="ltr" type="number" className="h-9 text-left text-sm" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
            </div>
          </div>
          <div>
            <Label className="mb-2 block text-xs">اطلاعات قابل نمایش</Label>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {(
                [
                  ["showTemperature", "دما"],
                  ["showHumidity", "رطوبت"],
                  ["showPressure", "فشار"],
                  ["showSkyCondition", "وضعیت آسمان"],
                  ["showRainProbability", "احتمال بارش"],
                  ["showWind", "باد"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2">
                  <span className="text-[11px]">{label}</span>
                  <Switch
                    checked={form[key]}
                    onCheckedChange={(v) => setForm({ ...form, [key]: v })}
                    aria-label={label}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2.5">
            <span className="text-xs">منطقه فعال باشد؟</span>
            <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} aria-label="فعال" />
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setEditing(null)}>انصراف</Button>
            <Button size="sm" onClick={save} disabled={busy || !form.name || !form.slug}>
              ذخیره
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
