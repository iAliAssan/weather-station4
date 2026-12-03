import { Users } from "lucide-react";
import { ReportForm } from "@/components/weather/report-form";
import { getApprovedReports, type PublicReport } from "@/lib/services/reports";
import { faRelativeTime } from "@/lib/i18n/format";

/**
 * «گزارش مردم از هوای روستا» — community weather reports section:
 * a simple submission form for residents plus the latest APPROVED
 * reports (moderation happens in the admin panel). Compact and
 * visually consistent with the existing card language. Text-only
 * for now (photo upload temporarily unavailable — R2 removed).
 */
export async function CommunityReports({
  initialReports,
}: {
  initialReports: PublicReport[];
}) {
  return (
    <section aria-labelledby="community-title" className="rise-in">
      <h2 id="community-title" className="text-base font-bold text-ink">
        گزارش مردم از هوای روستا
      </h2>
      <p className="mt-1 text-xs leading-6 text-muted-foreground">
        اگر هوای محل شما چیز خاصی دارد، برای اهالی بنویسید.
      </p>

      <div className="card-flat mt-3 min-w-0 rounded-[1.25rem] p-4 shadow-soft sm:rounded-[1.4rem] sm:p-5">
        <ReportForm />
      </div>

      {initialReports.length > 0 ? (
        <div className="mt-3 grid min-w-0 gap-2.5 sm:grid-cols-2">
          {initialReports.map((r) => (
            <article
              key={r.id}
              className="card-flat flex min-w-0 items-start gap-3 rounded-2xl p-3.5 shadow-soft"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Users className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-baseline justify-between gap-2">
                  <span className="truncate text-xs font-black text-ink">
                    {r.submitterName}
                  </span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {faRelativeTime(new Date(r.submittedAt))}
                  </span>
                </div>
                {r.description ? (
                  <p className="mt-1 line-clamp-3 text-xs leading-6 text-foreground/85">
                    {r.description}
                  </p>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** Convenience: fetch approved reports for server components. */
export async function loadCommunityReports(): Promise<PublicReport[]> {
  try {
    return await getApprovedReports(4);
  } catch {
    return [];
  }
}
