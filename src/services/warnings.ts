import { GuildMember, User } from "discord.js";
import { punishmentAt } from "../db/punishments.js";
import { addWarning, countWarnings } from "../db/warnings.js";
import { autoPunish, recordCase } from "./moderation.js";

export async function issueWarning(member: GuildMember, moderator: User, reason: string) {
    const warning = addWarning(member.guild.id, member.id, moderator.id, reason);
    const entry = recordCase(member.guild, member.user, moderator, "warn", reason);
    const total = countWarnings(member.guild.id, member.id);
    const step = punishmentAt(member.guild.id, total);
    const punishLine = step ? await autoPunish(member, step.action, `Reached ${total} warnings: ${reason}`, step.minutes) : null;

    return { warning, entry, total, punishLine };
}
