/**
 * Community weather reports service (Feature 3).
 *
 * Residents submit short local weather observations. Every submission
 * starts as `pending` and only becomes public after an administrator
 * approves it. Uses the existing GallerySubmission/GalleryImage tables.
 *
 * TEXT-ONLY: after removing Cloudflare R2 (free-tier-only deployment),
 * photo upload/storage is temporarily unavailable. The submission,
 * moderation (approve/reject/delete) and publication flows are fully
 * preserved — only the image part is disabled. The GallerySubmission
 * image columns (storedFileName, fileSize, mimeType, …) remain in the
 * schema so existing historical records are untouched and the feature
 * can be re-enabled later (e.g. with a free image store) without a
 * schema migration.
 */
import { db } from "@/lib/db";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // kept only for the rejection message

export const REPORT_LIMITS = {
  nameMin: 2,
  nameMax: 60,
  descriptionMin: 5,
  descriptionMax: 500,
  maxImageBytes: MAX_IMAGE_BYTES,
};

/** Strip control characters and trim — safe plain text for React. */
export function sanitizeText(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

// ---------------------------------------------------------------------------
// Database operations
// ---------------------------------------------------------------------------

export interface CreateReportInput {
  submitterName: string;
  description: string;
}

export async function createReport(
  input: CreateReportInput
): Promise<{ id: string }> {
  const row = await db.gallerySubmission.create({
    data: {
      submitterName: input.submitterName,
      description: input.description,
      status: "pending",
    },
  });
  return { id: row.id };
}

export interface PublicReport {
  id: string;
  submitterName: string;
  description: string | null;
  hasImage: boolean;
  imageUrl: string | null;
  submittedAt: string; // ISO
}

/** Latest APPROVED reports for the public homepage section. */
export async function getApprovedReports(limit = 4): Promise<PublicReport[]> {
  const rows = await db.gallerySubmission.findMany({
    where: { status: "approved" },
    orderBy: { submittedAt: "desc" },
    take: Math.min(Math.max(limit, 1), 10),
  });
  return rows.map((r) => ({
    id: r.id,
    submitterName: r.submitterName,
    description: r.description,
    hasImage: false, // image upload temporarily unavailable (no R2)
    imageUrl: null,
    submittedAt: r.submittedAt.toISOString(),
  }));
}

export interface AdminReportRow {
  id: string;
  submitterName: string;
  contactInfo: string | null;
  description: string | null;
  hasImage: boolean;
  imageUrl: string | null; // always null while the image feature is disabled
  fileSize: number | null;
  mimeType: string | null;
  status: string;
  submittedAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
}

export async function listReportsForAdmin(
  status: "pending" | "approved" | "rejected" | "all"
): Promise<AdminReportRow[]> {
  const rows = await db.gallerySubmission.findMany({
    where: status === "all" ? {} : { status },
    orderBy: { submittedAt: "desc" },
    take: 100,
  });
  return rows.map((r) => ({
    id: r.id,
    submitterName: r.submitterName,
    contactInfo: r.contactInfo,
    description: r.description,
    hasImage: false, // image upload temporarily unavailable (no R2)
    imageUrl: null,
    fileSize: r.fileSize,
    mimeType: r.mimeType,
    status: r.status,
    submittedAt: r.submittedAt.toISOString(),
    reviewedAt: r.reviewedAt?.toISOString() ?? null,
    reviewNote: r.reviewNote,
  }));
}

export async function reviewReport(
  id: string,
  status: "approved" | "rejected",
  reviewedById: string,
  reviewNote?: string
): Promise<boolean> {
  const row = await db.gallerySubmission.updateMany({
    where: { id },
    data: {
      status,
      reviewedById,
      reviewedAt: new Date(),
      reviewNote: reviewNote ?? null,
    },
  });
  return row.count > 0;
}

export async function deleteReport(id: string): Promise<boolean> {
  const row = await db.gallerySubmission.findUnique({ where: { id } });
  if (!row) return false;
  // No image objects exist anymore (R2 removed); just delete the record.
  await db.gallerySubmission.delete({ where: { id } });
  return true;
}

/** Public count of approved reports (used on the admin dashboard). */
export async function countPendingReports(): Promise<number> {
  return db.gallerySubmission.count({ where: { status: "pending" } });
}
