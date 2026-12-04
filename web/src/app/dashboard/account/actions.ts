"use server";

import { db } from "@/lib/db";
import { requireSession } from "@/lib/guard";
import { checkPassword, hashPassword } from "@/lib/password";
import { hashToken, sessionToken } from "@/lib/session";

export interface PasswordState {
    ok: boolean;
    message: string;
}

const fail = (message: string): PasswordState => ({ ok: false, message });

function problemWith(next: string, repeat: string) {
    if(next.length < 8) {
        return "Use at least 8 characters.";
    }

    return next === repeat ? null : "The new passwords don't match.";
}

export async function changePassword(_prev: PasswordState, form: FormData): Promise<PasswordState> {
    const session = await requireSession();
    const current = String(form.get("current") ?? "");
    const next = String(form.get("next") ?? "");
    const row = db.prepare("SELECT password_hash FROM panel_users WHERE id = ?").get(session.userId) as { password_hash: string };

    if(!checkPassword(current, row.password_hash)) {
        return fail("Your current password is wrong.");
    }

    const problem = problemWith(next, String(form.get("repeat") ?? ""));

    if(problem) {
        return fail(problem);
    }

    const keep = hashToken((await sessionToken()) ?? "");

    db.prepare("UPDATE panel_users SET password_hash = ?, default_password = 0 WHERE id = ?").run(hashPassword(next), session.userId);
    db.prepare("DELETE FROM panel_sessions WHERE user_id = ? AND token_hash != ?").run(session.userId, keep);

    return { ok: true, message: "Password changed. Other sessions were signed out." };
}
