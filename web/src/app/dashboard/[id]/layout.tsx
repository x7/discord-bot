import Link from "next/link";
import { GuildNav } from "@/components/GuildNav";
import { Pic } from "@/components/Pic";
import { iconUrl } from "@/lib/discord";
import { requireGuild } from "@/lib/guard";
import { sections } from "@/lib/settings-fields";

export default async function GuildLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
    const { id } = await params;
    const guild = await requireGuild(id);
    const links = [
        { slug: "", label: "Overview" },
        ...Object.entries(sections).map(([slug, s]) => ({ slug, label: s.title })),
        { slug: "leaderboard", label: "Leaderboard" }
    ];

    return (
        <div className="wrap guild-shell">
            <aside className="guild-side">
                <Link className="back" href="/dashboard">← All servers</Link>
                <div className="guild-card">
                    <Pic src={iconUrl(guild)} name={guild.name} size={44} square />
                    <b>{guild.name}</b>
                </div>
                <GuildNav base={`/dashboard/${id}`} links={links} />
            </aside>
            <main className="guild-main">{children}</main>
        </div>
    );
}
