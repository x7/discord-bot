import { GuildMember, SlashCommandBuilder, User } from "discord.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { keyPermissions } from "../../utils/permissions.js";
import { compact, spaceCamel } from "../../utils/text.js";
import { fullDate } from "../../utils/time.js";

const MAX_ROLES = 10;

const badgeNames: Record<string, string> = {
    Staff: "Discord Staff",
    Partner: "Partnered Server Owner",
    Hypesquad: "HypeSquad Events",
    BugHunterLevel1: "Bug Hunter",
    BugHunterLevel2: "Gold Bug Hunter",
    HypeSquadOnlineHouse1: "HypeSquad Bravery",
    HypeSquadOnlineHouse2: "HypeSquad Brilliance",
    HypeSquadOnlineHouse3: "HypeSquad Balance",
    PremiumEarlySupporter: "Early Supporter",
    VerifiedDeveloper: "Early Verified Bot Developer",
    CertifiedModerator: "Moderator Programs Alumni"
};

function badges(user: User) {
    const flags = (user.flags?.toArray() ?? []).filter(flag => flag !== "None");

    return flags.map(flag => badgeNames[flag] ?? spaceCamel(flag)).join(", ");
}

function memberLines(member: GuildMember) {
    const roles = member.roles.cache
        .filter(role => role.id !== member.guild.id)
        .sort((a, b) => b.position - a.position);
    const shown = [...roles.values()].slice(0, MAX_ROLES).join(" ");
    const extra = roles.size > MAX_ROLES ? ` +${roles.size - MAX_ROLES} more` : "";
    const perms = keyPermissions(member.permissions);

    return [
        member.nickname ? `**Nickname** ${member.nickname}` : null,
        `**Joined** ${member.joinedTimestamp ? fullDate(member.joinedTimestamp) : "unknown"}`,
        `**Roles** ${shown || "none"}${extra}`,
        perms ? `**Key permissions** ${perms}` : null
    ];
}

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("userinfo")
        .setDescription("Show info about a user")
        .addUserOption(opt => opt
            .setName("user")
            .setDescription("Who to look up, defaults to you")),
    cooldown: 3,

    async execute(interaction) {
        const target = interaction.options.getUser("user");
        const user = await (target ?? interaction.user).fetch(true);
        const raw = target ? interaction.options.getMember("user") : interaction.member;
        const member = raw instanceof GuildMember ? raw : null;
        const badgeList = badges(user);

        const userLines = [
            `**Username** ${user.username}${user.bot ? " (bot)" : ""}`,
            `**ID** \`${user.id}\``,
            `**Created** ${fullDate(user.createdTimestamp)}`,
            badgeList ? `**Badges** ${badgeList}` : null
        ];

        const body = compact([...userLines, ...(member ? ["", ...memberLines(member)] : [])]);

        await interaction.reply(cardMessage({
            title: user.displayName,
            body,
            color: member?.displayColor || undefined,
            thumbnail: (member ?? user).displayAvatarURL({ size: 256 }),
            image: user.bannerURL({ size: 1024 }) ?? undefined
        }));
    }
});
