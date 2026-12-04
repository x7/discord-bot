"use client";

import { useActionState } from "react";
import { signIn } from "@/app/actions";

export function LoginForm() {
    const [error, action, pending] = useActionState(signIn, "");

    return (
        <form action={action} className="login-form">
            {error ? <div className="notice">{error}</div> : null}
            <label>
                <span>Username</span>
                <input className="input" name="username" autoComplete="username" defaultValue="admin" required />
            </label>
            <label>
                <span>Password</span>
                <input className="input" name="password" type="password" autoComplete="current-password" required autoFocus />
            </label>
            <button className="btn btn-lg btn-primary" type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
        </form>
    );
}
