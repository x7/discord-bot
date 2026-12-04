import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { db } from "./db";

const COOKIE = "panel_session";
const WEEK = 7 * 86_400_000;

export interface Session {
    userId: number;
    username: string;
    defaultPassword: number;
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startSession(userId: number) {
    const token = randomBytes(32).toString("base64url");
    const expires = Date.now() + WEEK;
    const proto = (await headers()).get("x-forwarded-proto");

    db.prepare("DELETE FROM panel_sessions WHERE expires_at < ?").run(Date.now());
    db.prepare("INSERT INTO panel_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(hashToken(token), userId, expires);

    (await cookies()).set(COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: proto === "https",
        path: "/",
        expires: new Date(expires)
    });
}

export async function getSession() {
    const token = await sessionToken();

    if(!token) {
        return null;
    }

    const row = db.prepare(`
        SELECT u.id AS userId, u.username, u.default_password AS defaultPassword FROM panel_sessions s
        JOIN panel_users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.expires_at > ?
    `).get(hashToken(token), Date.now()) as Session | undefined;

    return row ?? null;
}

export async function sessionToken() {
    return (await cookies()).get(COOKIE)?.value;
}

export function endSession(token: string | undefined) {
    if(!token) {
        return;
    }

    db.prepare("DELETE FROM panel_sessions WHERE token_hash = ?").run(hashToken(token));
}

export const COOKIE_NAME = COOKIE;
