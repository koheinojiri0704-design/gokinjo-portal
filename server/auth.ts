import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";

const COOKIE_NAME = "waganiwa_session";

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    out[k] = v;
  }
  return out;
}

export function isAuthEnabled(): boolean {
  return Boolean(process.env.APP_PASSCODE?.trim() || process.env.APP_ACCESS_TOKEN?.trim());
}

function getSecret(): string {
  return process.env.APP_SESSION_SECRET?.trim() || "waga-niwa-local-dev-secret";
}

function signSession(payload: string): string {
  const sig = crypto.createHmac("sha256", getSecret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

function verifySession(cookieVal: string | undefined): boolean {
  if (!cookieVal) return false;
  const idx = cookieVal.lastIndexOf(".");
  if (idx === -1) return false;
  const payload = cookieVal.slice(0, idx);
  const sig = cookieVal.slice(idx + 1);
  const expected = crypto.createHmac("sha256", getSecret()).update(payload).digest("hex");
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

export function isRequestAuthenticated(req: Request): boolean {
  if (!isAuthEnabled()) return true;
  const cookies = parseCookies(req.headers.cookie);
  if (verifySession(cookies[COOKIE_NAME])) return true;
  const tokenParam = typeof req.query.token === "string" ? req.query.token : req.headers["x-app-token"];
  const expectedToken = process.env.APP_ACCESS_TOKEN?.trim();
  if (expectedToken && typeof tokenParam === "string" && tokenParam === expectedToken) {
    return true;
  }
  return false;
}

export function setAuthCookie(res: Response): void {
  const token = signSession(`ok:${Date.now()}`);
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 30 * 24 * 3600 * 1000,
    path: "/"
  });
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!isAuthEnabled()) {
    next();
    return;
  }
  const openPaths = [
    "/api/auth/status",
    "/api/auth/login",
    "/api/auth/logout",
    "/api/health",
    "/manifest.webmanifest",
    "/robots.txt"
  ];
  if (openPaths.includes(req.path) || req.path.startsWith("/icons/")) {
    next();
    return;
  }

  // Allow token query param to auto-establish cookie
  const expectedToken = process.env.APP_ACCESS_TOKEN?.trim();
  if (expectedToken && typeof req.query.token === "string" && req.query.token === expectedToken) {
    setAuthCookie(res);
    next();
    return;
  }

  if (isRequestAuthenticated(req)) {
    next();
    return;
  }

  if (req.path.startsWith("/api/")) {
    res.status(401).json({ error: "認証が必要です" });
    return;
  }
  next();
}
