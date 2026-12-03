/**
 * Admin session management.
 *
 * - The cookie carries a 32-byte random token (url-safe base64).
 * - Only the SHA-256 hash of the token is stored in the database.
 * - Cookie: HttpOnly, SameSite=Lax, Secure (production), 12h expiry.
 * - CSRF: every mutating request must pass an Origin/Referer check.
 */
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { randomToken, sha256, hashIp } from "@/lib/crypto";
import {
  SESSION_TTL_HOURS,
  ROLE_KEYS,
  ADMIN_PERMISSIONS,
} from "@/lib/constants";

export const SESSION_COOKIE = "mws_admin_session";

export interface SessionAdmin {
  id: string;
  username: string;
  displayName: string;
  roleKey: string;
  roleName: string;
  isSuperAdmin: boolean;
  permissionKeys: string[];
}

export interface SessionContext {
  admin: SessionAdmin;
  sessionId: string;
}

/** Create a session row and set the cookie. Returns the raw token. */
export async function createSession(
  adminId: string,
  meta: { ip?: string; userAgent?: string } = {}
): Promise<string> {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 3600_000);
  await db.adminSession.create({
    data: {
      tokenHash: await sha256(token),
      adminId,
      ipHash: meta.ip ? await hashIp(meta.ip) : null,
      userAgent: meta.userAgent?.slice(0, 255) ?? null,
      expiresAt,
    },
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
  return token;
}

/** Load the current session from the cookie (or null). */
export async function getSession(): Promise<SessionContext | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return getSessionByToken(token);
}

/** Validate a session token and build the admin context. */
export async function getSessionByToken(
  token: string
): Promise<SessionContext | null> {
  const tokenHash = await sha256(token);
  const session = await db.adminSession.findUnique({
    where: { tokenHash },
    include: {
      admin: {
        include: {
          role: { include: { permissions: { include: { permission: true } } } },
        },
      },
    },
  });
  if (!session) return null;
  if (session.revokedAt) return null;
  if (session.expiresAt.getTime() < Date.now()) return null;
  if (!session.admin.isActive) return null;

  const role = session.admin.role;
  const isSuperAdmin = role.key === ROLE_KEYS.SUPER_ADMIN;
  const permissionKeys = isSuperAdmin
    ? Object.values(ADMIN_PERMISSIONS)
    : role.permissions.map((rp) => rp.permission.key);

  // Sliding expiry update (throttled to once per 5 minutes).
  if (Date.now() - session.lastSeenAt.getTime() > 5 * 60_000) {
    await db.adminSession.update({
      where: { id: session.id },
      data: {
        lastSeenAt: new Date(),
        expiresAt: new Date(Date.now() + SESSION_TTL_HOURS * 3600_000),
      },
    });
  }

  return {
    sessionId: session.id,
    admin: {
      id: session.admin.id,
      username: session.admin.username,
      displayName: session.admin.displayName,
      roleKey: role.key,
      roleName: role.name,
      isSuperAdmin,
      permissionKeys,
    },
  };
}

/** Revoke the current session and clear the cookie. */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.adminSession.updateMany({
      where: { tokenHash: await sha256(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  store.delete(SESSION_COOKIE);
}

/** Whether at least one admin exists (first-run setup detection). */
export async function hasAnyAdmin(): Promise<boolean> {
  const count = await db.admin.count();
  return count > 0;
}

/** Permission check helper. Super admins implicitly hold everything. */
export function hasPermission(ctx: SessionContext, permission: string): boolean {
  if (ctx.admin.isSuperAdmin) return true;
  return ctx.admin.permissionKeys.includes(permission);
}

/**
 * CSRF protection for mutating admin requests: verify that Origin
 * (or Referer) matches the request host.
 */
export function verifySameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin") ?? req.headers.get("referer");
  if (!origin) return false; // be strict for state-changing requests
  try {
    const originHost = new URL(origin).host;
    const hostHeader = req.headers.get("host");
    return Boolean(hostHeader) && originHost === hostHeader;
  } catch {
    return false;
  }
}

/** Prune expired/revoked sessions (opportunistic maintenance). */
export async function pruneSessions(): Promise<void> {
  await db.adminSession.deleteMany({
    where: {
      AND: [{ expiresAt: { lt: new Date() } }, { revokedAt: null }],
    },
  });
  await db.adminSession.deleteMany({ where: { revokedAt: { not: null } } });
}
