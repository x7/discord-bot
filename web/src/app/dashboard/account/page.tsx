import type { Metadata } from "next";
import Link from "next/link";
import { PasswordForm } from "@/components/PasswordForm";
import { requireSession } from "@/lib/guard";

export const metadata: Metadata = { title: "Account · Bot panel" };

export default async function Account() {
    const session = await requireSession();

    return (
        <main className="wrap narrow">
            <div className="page-head">
                <div>
                    <Link className="back" href="/dashboard">← Servers</Link>
                    <h1>Account</h1>
                    <p>Signed in as {session.username}.</p>
                </div>
            </div>
            <PasswordForm />
        </main>
    );
}
