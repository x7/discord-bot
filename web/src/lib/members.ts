import "server-only";
import { avatarUrl, guildMembers, type Member } from "./discord";
import { leaderboard, levelFromXp } from "./stats";

const displayName = (member: Member | undefined, id: string) => member?.nick ?? member?.user.global_name ?? member?.user.username ?? `user ${id.slice(-4)}`;

export async function rankedMembers(guildId: string, limit: number) {
    const rows = leaderboard(guildId, limit);
    const members = new Map((await guildMembers(guildId).catch(() => [] as Member[])).map(m => [m.user.id, m]));

    return rows.map(row => {
        const member = members.get(row.userId);

        return {
            id: row.userId,
            name: displayName(member, row.userId),
            avatar: avatarUrl(row.userId, member?.user.avatar ?? null),
            xp: row.xp,
            ...levelFromXp(row.xp)
        };
    });
}
