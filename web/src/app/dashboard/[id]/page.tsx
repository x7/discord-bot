import type { Metadata } from "next";
import Link from "next/link";
import { Pic } from "@/components/Pic";
import { requireGuild } from "@/lib/guard";
import { rankedMembers } from "@/lib/members";
import { readSettings } from "@/lib/settings";
import { sections, summarize } from "@/lib/settings-fields";
import { guildNumbers } from "@/lib/stats";

export const metadata: Metadata = { title: "Overview · Bot panel" };

export default async function Overview({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const guild = await requireGuild(id);
    const settings = readSettings(id);
    const numbers = guildNumbers(id);
    const top = await rankedMembers(id, 5);

    return (
        <>
            <div className="guild-head">
                <p className="crumb">Overview</p>
                <h1>{guild.name}</h1>
            </div>

            <div className="tiles">
                <div className="tile"><span>Ranked members</span><strong>{numbers.ranked}</strong></div>
                <div className="tile"><span>Mod cases</span><strong>{numbers.cases}</strong></div>
                <div className="tile"><span>Open tickets</span><strong>{numbers.openTickets}</strong></div>
                <div className="tile"><span>Tags</span><strong>{numbers.tags}</strong></div>
            </div>

            <div className="overview">
                <section>
                    <h2 className="sub">Setup</h2>
                    <div className="modules">
                        {Object.entries(sections).map(([slug, section]) => {
                            const state = summarize(section, settings);

                            return (
                                <Link key={slug} href={`/dashboard/${id}/${slug}`} className="module">
                                    <div className="module-top">
                                        <b>{section.title}</b>
                                        <span className={state.on ? "dot on" : "dot"} />
                                    </div>
                                    <span>{state.text}</span>
                                </Link>
                            );
                        })}
                    </div>
                </section>

                <section>
                    <h2 className="sub">Top members</h2>
                    <div className="mini-board">
                        {top.length ? null : <p className="empty small">Nobody has earned XP yet.</p>}
                        {top.map((m, idx) => (
                            <div className="mini-row" key={m.id}>
                                <span className="place">{idx + 1}</span>
                                <Pic src={m.avatar} name={m.name} size={28} />
                                <b>{m.name}</b>
                                <span>Lvl {m.level}</span>
                            </div>
                        ))}
                        <Link className="mini-more" href={`/dashboard/${id}/leaderboard`}>Full leaderboard →</Link>
                    </div>
                </section>
            </div>
        </>
    );
}
