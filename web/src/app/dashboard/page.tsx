import type { Metadata } from "next";
import Link from "next/link";
import { Pic } from "@/components/Pic";
import { botGuilds, iconUrl, inviteUrl } from "@/lib/discord";
import { requireSession } from "@/lib/guard";

export const metadata: Metadata = { title: "Servers · Bot panel" };

export default async function Dashboard() {
    await requireSession();

    const guilds = [...await botGuilds()].sort((a, b) => a.name.localeCompare(b.name));

    return (
        <main className="wrap">
            <div className="page-head">
                <div>
                    <h1>Servers</h1>
                    <p>Every server your bot is in.</p>
                </div>
                <a className="btn" href={inviteUrl()}>Add to another server</a>
            </div>
            {guilds.length ? null : <p className="empty">The bot isn&apos;t in any servers yet.</p>}
            <div className="servers">
                {guilds.map(g => (
                    <Link className="server" key={g.id} href={`/dashboard/${g.id}`}>
                        <div className="ident">
                            <Pic src={iconUrl(g)} name={g.name} size={48} square />
                            <h3>{g.name}</h3>
                        </div>
                    </Link>
                ))}
            </div>
        </main>
    );
}
