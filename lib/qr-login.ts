import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { serviceRoleClient } from "@/lib/admin";

export const QR_TTL = 120;
export const bindingCookie = "halapp_qr_binding";
export const cookieOptions = { httpOnly: true, secure: true, sameSite: "strict" as const, path: "/api/auth", maxAge: QR_TTL };
export const randomSecret = () => randomBytes(32).toString("hex");
export const digest = (v: string) => createHash("sha256").update(v).digest("hex");
export const validSecret = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
export const challenge = () => String(randomInt(100000, 1000000));
export const json = (data: object, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
export function originOk(req: Request) { return req.headers.get("origin") === "https://halapp.app"; }
export function browserLabel(ua: string) {
  const browser = /Edg\//i.test(ua) ? "Edge" : /Firefox\//i.test(ua) ? "Firefox" : /Chrome\//i.test(ua) ? "Chrome" : /Safari\//i.test(ua) ? "Safari" : "Web";
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iOS" : /Mac OS/i.test(ua) ? "macOS" : /Windows/i.test(ua) ? "Windows" : /Linux/i.test(ua) ? "Linux" : "Web";
  return { browser, os };
}
export async function eligibleUser(uid: string) {
  const admin = serviceRoleClient();
  const { data: { user }, error } = await admin.auth.admin.getUserById(uid);
  const bannedUntil = (user as (typeof user & {banned_until?:string}) | null)?.banned_until;
  if (error || !user || !user.email || !user.email_confirmed_at ||
      (bannedUntil && Date.parse(bannedUntil) > Date.now()) ||
      user.factors?.some(f => f.status === "verified")) return null;
  const { data: p, error: profileError } = await admin.from("profiles").select("id,deleted_at,is_banned").eq("id", uid).maybeSingle();
  if (profileError || !p || p.deleted_at || p.is_banned) return null;
  return user;
}
