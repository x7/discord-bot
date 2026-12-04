import Link from "next/link";
import { getSession } from "@/lib/session";

export async function Header() {
    const session = await getSession();

    if(!session) {
        return null;
    }

    return (
        <>
            <header className="header">
                <div className="wrap">
                    <Link href="/dashboard" className="brand">Bot panel</Link>
                    <div className="header-actions">
                        <Link className="who-am-i" href="/dashboard/account">{session.username}</Link>
                        <form action="/api/auth/logout" method="post">
                            <button className="btn btn-sm" type="submit">Log out</button>
                        </form>
                    </div>
                </div>
            </header>
            {session.defaultPassword ? (
                <div className="banner">
                    <div className="wrap">
                        <span>You&apos;re still using the default login (admin / admin). Anyone who can reach this panel can sign in.</span>
                        <Link className="btn btn-sm btn-accent" href="/dashboard/account">Change password</Link>
                    </div>
                </div>
            ) : null}
        </>
    );
}
