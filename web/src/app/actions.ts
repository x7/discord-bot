"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { checkPassword } from "@/lib/password";
import { startSession } from "@/lib/session";

interface PanelUser {
    id: number;
    password_hash: string;
}

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function signIn(_prev: string, form: FormData) {
    const username = String(form.get("username") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const user = db.prepare("SELECT id, password_hash FROM panel_users WHERE username = ?").get(username) as PanelUser | undefined;

    if(!user || !checkPassword(password, user.password_hash)) {
        await pause(700);
        return "Wrong username or password.";
    }

    await startSession(user.id);
    redirect("/dashboard");
}
