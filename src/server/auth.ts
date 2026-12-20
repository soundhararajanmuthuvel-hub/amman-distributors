import crypto from "node:crypto";
import { eq, or } from "drizzle-orm";
import { db } from "../db";
import { users } from "../db/schema";

export type AppRole = "superadmin" | "admin" | "supervisor" | "salesman";

export interface AuthenticatedUser {
  id: string;
  name: string;
  role: AppRole;
  active: boolean;
  companyId?: string;
}

export class AuthError extends Error {
  statusCode: number;
  code: string;

  constructor(code: string, message: string, statusCode = 401) {
    super(message);
    this.name = "AuthError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

const VALID_ROLES = new Set<AppRole>(["superadmin", "admin", "supervisor", "salesman"]);

function getSigningSecret(): string {
  const secret = process.env["JWT_SECRET"] || process.env["SESSION_SECRET"];
  if (secret && secret.trim().length > 0) return secret;
  // Never use a weak fallback in production
  if (process.env["NODE_ENV"] === "production") {
    throw new AuthError(
      "SERVER_AUTH_MISCONFIGURED",
      "JWT_SECRET environment variable is required in production.",
      500,
    );
  }
  return "dev-only-insecure-session-secret";
}

function base64UrlDecode(input: string): string {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  return Buffer.from(input.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64").toString("utf8");
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

/**
 * Signs a compact HMAC-SHA256 session token for a verified user.
 */
export function signSessionToken(payload: {
  sub: string;
  role: AppRole;
  name?: string;
  companyId?: string;
  expiresInSeconds?: number;
}): string {
  const secret = getSigningSecret();
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(
    JSON.stringify({
      sub: payload.sub,
      role: payload.role,
      ...(payload.name ? { name: payload.name } : {}),
      ...(payload.companyId ? { companyId: payload.companyId } : {}),
      iat: now,
      exp: now + (payload.expiresInSeconds ?? 60 * 60 * 12),
    }),
  );
  const sig = base64UrlEncode(crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest());
  return `${header}.${body}.${sig}`;
}

/**
 * Verifies a signed HMAC-SHA256 session token.
 * Rejects tampered, malformed, or expired tokens.
 */
export function verifySessionToken(token: string): {
  sub: string;
  role?: AppRole;
  companyId?: string;
} {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new AuthError("INVALID_TOKEN", "Malformed authentication token.", 401);
  }
  const [header, body, sig] = parts;
  if (!header || !body || !sig) {
    throw new AuthError("INVALID_TOKEN", "Malformed authentication token.", 401);
  }

  const secret = getSigningSecret();
  const expectedSig = base64UrlEncode(
    crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest(),
  );

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    throw new AuthError("INVALID_TOKEN_SIGNATURE", "Authentication token signature is invalid.", 401);
  }

  let payload: any;
  try {
    payload = JSON.parse(base64UrlDecode(body));
  } catch {
    throw new AuthError("INVALID_TOKEN", "Authentication token payload is unreadable.", 401);
  }

  if (!payload || typeof payload.sub !== "string" || !payload.sub.trim()) {
    throw new AuthError("INVALID_TOKEN", "Authentication token missing subject.", 401);
  }

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp === "number" && payload.exp < now) {
    throw new AuthError("TOKEN_EXPIRED", "Authentication token has expired.", 401);
  }

  return {
    sub: payload.sub.trim(),
    ...(VALID_ROLES.has(payload.role) ? { role: payload.role as AppRole } : {}),
    ...(typeof payload.companyId === "string" ? { companyId: payload.companyId } : {}),
  };
}

function getHeader(source: any, headerName: string): string | undefined {
  const lower = headerName.toLowerCase();
  // Web Request or { web: { request } }
  const req: Request | undefined =
    source instanceof Request ? source : source?.web?.request instanceof Request ? source.web.request : undefined;
  if (req) {
    return req.headers.get(lower) ?? undefined;
  }
  // Node IncomingMessage or { node: { req } }
  const nodeHeaders = source?.headers ?? source?.node?.req?.headers;
  if (nodeHeaders && typeof nodeHeaders === "object") {
    const val = nodeHeaders[lower] ?? nodeHeaders[headerName];
    if (Array.isArray(val)) return val[0];
    if (typeof val === "string") return val;
  }
  return undefined;
}

function extractToken(source: any): string | undefined {
  const authHeader = getHeader(source, "authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieHeader = getHeader(source, "cookie");
  if (cookieHeader) {
    const parts = cookieHeader.split(";");
    for (const part of parts) {
      const [k, ...rest] = part.trim().split("=");
      if (k === "ad_session" || k === "session_token") {
        const val = rest.join("=").trim();
        if (val) return decodeURIComponent(val);
      }
    }
  }
  return undefined;
}

/**
 * Resolves the authoritative authenticated user from a verified session token
 * and checks active status & role in MySQL (when DB is connected).
 *
 * NEVER reads userRole or userId from request bodies.
 */
export async function getAuthenticatedUser(source: any): Promise<AuthenticatedUser> {
  const token = extractToken(source);
  if (!token) {
    throw new AuthError("AUTH_REQUIRED", "Authentication required. Missing valid session token.", 401);
  }
  if (isTokenRevoked(token)) {
    throw new AuthError("TOKEN_REVOKED", "Session has been revoked. Please sign in again.", 401);
  }

  const verified = verifySessionToken(token);

  if (db) {
    const rows = await db.select().from(users).where(eq(users.id, verified.sub)).limit(1);
    const dbUser = rows[0];
    if (!dbUser) {
      throw new AuthError("USER_NOT_FOUND", "Authenticated user record does not exist.", 401);
    }
    if (!dbUser.active) {
      throw new AuthError("USER_INACTIVE", "User account is inactive.", 403);
    }
    const role = VALID_ROLES.has(dbUser.role as AppRole) ? (dbUser.role as AppRole) : "salesman";
    return {
      id: dbUser.id,
      name: dbUser.name,
      role,
      active: Boolean(dbUser.active),
      ...(verified.companyId ? { companyId: verified.companyId } : {}),
    };
  }

  // Only reached when DATABASE_URL is not configured (e.g. unit/dev mode without DB)
  if (!verified.role) {
    throw new AuthError("ROLE_UNAVAILABLE", "Unable to verify user role.", 403);
  }
  return {
    id: verified.sub,
    name: verified.sub,
    role: verified.role,
    active: true,
    ...(verified.companyId ? { companyId: verified.companyId } : {}),
  };
}

/**
 * Central RBAC enforcement helper.
 * Rejects unauthenticated requests (401) and unauthorized roles (403).
 */
export async function requireAuth(source: any, allowedRoles?: AppRole[]): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser(source);
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    throw new AuthError(
      "UNAUTHORIZED_ROLE",
      `Role '${user.role}' is not permitted to perform this operation.`,
      403,
    );
  }
  return user;
}

export function authErrorResponse(error: unknown): Response {
  if (error instanceof AuthError) {
    return new Response(JSON.stringify({ error: error.code, message: error.message }), {
      status: error.statusCode,
      headers: { "Content-Type": "application/json" },
    });
  }
  const msg = error instanceof Error ? error.message : "Authentication failed";
  return new Response(JSON.stringify({ error: "AUTH_ERROR", message: msg }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });
}

// --- Password Hashing (scrypt + random salt, constant-time compare) ---
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!password || !storedHash) return false;
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, "hex");
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

// --- Token Revocation & Login Rate Limiting ---
const revokedTokens = new Set<string>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_LOGIN_ATTEMPTS = 10;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

export function revokeSessionToken(token: string | undefined): void {
  if (token) revokedTokens.add(token);
}

export function isTokenRevoked(token: string): boolean {
  return revokedTokens.has(token);
}

function checkRateLimit(clientKey: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(clientKey);
  if (!entry) return;
  if (now > entry.resetAt) {
    loginAttempts.delete(clientKey);
    return;
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    throw new AuthError("RATE_LIMITED", "Too many login attempts. Please try again later.", 429);
  }
}

function recordFailedLogin(clientKey: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(clientKey);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function createSessionCookie(token: string, maxAgeSeconds = 60 * 60 * 12): string {
  const isProd = process.env["NODE_ENV"] === "production";
  const parts = [
    `ad_session=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isProd) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookie(): string {
  const isProd = process.env["NODE_ENV"] === "production";
  const parts = [
    "ad_session=",
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isProd) parts.push("Secure");
  return parts.join("; ");
}

export async function loginWithPassword(params: {
  identifier: string;
  password: string;
  clientKey?: string;
}): Promise<{ token: string; user: AuthenticatedUser; setCookie: string }> {
  const key = params.clientKey || "unknown";
  checkRateLimit(key);

  const identifier = (params.identifier || "").trim();
  const password = params.password || "";
  if (!identifier || !password) {
    throw new AuthError("INVALID_CREDENTIALS", "Email/phone and password are required.", 400);
  }

  if (!db) {
    throw new AuthError("DATABASE_UNAVAILABLE", "Authentication database is not configured.", 503);
  }

  const rows = await db
    .select()
    .from(users)
    .where(or(eq(users.email, identifier), eq(users.phone, identifier), eq(users.id, identifier)))
    .limit(1);

  const dbUser = rows[0];
  if (!dbUser || !verifyPassword(password, dbUser.passwordHash)) {
    recordFailedLogin(key);
    throw new AuthError("INVALID_CREDENTIALS", "Invalid credentials.", 401);
  }

  if (!dbUser.active) {
    throw new AuthError("USER_INACTIVE", "Account is inactive. Contact administrator.", 403);
  }

  loginAttempts.delete(key);
  const role = VALID_ROLES.has(dbUser.role as AppRole) ? (dbUser.role as AppRole) : "salesman";
  const token = signSessionToken({
    sub: dbUser.id,
    role,
    name: dbUser.name,
  });

  return {
    token,
    user: {
      id: dbUser.id,
      name: dbUser.name,
      role,
      active: Boolean(dbUser.active),
    },
    setCookie: createSessionCookie(token),
  };
}

export function logoutFromRequest(source: any): { clearCookie: string } {
  const token = extractToken(source);
  revokeSessionToken(token);
  return { clearCookie: clearSessionCookie() };
}
