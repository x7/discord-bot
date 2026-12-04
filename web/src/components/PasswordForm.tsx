"use client";

import { useActionState } from "react";
import { changePassword, type PasswordState } from "@/app/dashboard/account/actions";

const start: PasswordState = { ok: false, message: "" };

export function PasswordForm() {
    const [state, action, pending] = useActionState(changePassword, start);

    return (
        <form action={action} className="panel">
            <div className="panel-head">
                <h2>Password</h2>
                <p>At least 8 characters.</p>
            </div>
            <label className="setting">
                <span>Current password</span>
                <input className="input" type="password" name="current" autoComplete="current-password" required />
            </label>
            <label className="setting">
                <span>New password</span>
                <input className="input" type="password" name="next" autoComplete="new-password" minLength={8} required />
            </label>
            <label className="setting">
                <span>New password again</span>
                <input className="input" type="password" name="repeat" autoComplete="new-password" minLength={8} required />
            </label>
            <div className="panel-foot">
                <span className={state.ok ? "ok" : "bad"}>{state.message}</span>
                <button className="btn btn-accent" type="submit" disabled={pending}>{pending ? "Saving…" : "Change password"}</button>
            </div>
        </form>
    );
}
