import type { Metadata } from "next";
import { Pic } from "@/components/Pic";
import { requireGuild } from "@/lib/guard";
import { rankedMembers } from "@/lib/members";

export const metadata: Metadata = { title: "Leaderboard · Bot panel" };

export default async function Leaderboard({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;

    await requireGuild(id);

    const rows = await rankedMembers(id, 50);

    return (
        <>
            <div className="guild-head">
                <p className="crumb">Members</p>
                <h1>Leaderboard</h1>
                <p>Top {rows.length} by XP.</p>
            </div>
            {rows.length ? null : <p className="empty">Nobody has earned XP here yet.</p>}
            <div className="board" hidden={!rows.length}>
                {rows.map((row, idx) => (
                    <div className="board-row" key={row.id}>
                        <span className="place">{idx + 1}</span>
                        <Pic src={row.avatar} name={row.name} size={36} />
                        <div className="who">
                            <b>{row.name}</b>
                            <span>{row.xp.toLocaleString("en-US")} XP</span>
                        </div>
                        <span className="lvl">Level {row.level}</span>
                        <div className="progress"><span style={{ width: `${(row.current / row.needed) * 100}%` }} /></div>
                    </div>
                ))}
            </div>
        </>
    );
}
