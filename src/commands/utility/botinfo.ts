import { ButtonBuilder, ButtonStyle, OAuth2Scopes, SlashCommandBuilder, version } from "discord.js";
import { topCommands, totalUses } from "../../db/bot.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";
import { botTotals } from "../../utils/shards.js";
import { formatDuration, timestamp } from "../../utils/time.js";

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("botinfo")
        .setDescription("Show info about the bot"),
    cooldown: 3,

    async execute(interaction) {
        const client = interaction.client;
        const totals = await botTotals(client);
        const top = topCommands(3).map(c => `\`/${c.name}\``).join(", ");
        const memory = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
        const ws = client.ws.ping;
        const invite = new ButtonBuilder()
            .setStyle(ButtonStyle.Link)
            .setLabel("Invite")
            .setURL(client.generateInvite({ scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands] }));

        await interaction.reply(cardMessage({
            title: client.user.username,
            body: [
                `**Uptime** ${formatDuration(client.uptime)}`,
                `**Servers** ${totals.guilds.toLocaleString("en-US")}${totals.shards > 1 ? ` on ${totals.shards} shards` : ""}`,
                `**Users** ${totals.users.toLocaleString("en-US")}`,
                `**Commands** ${client.commands.size}, used ${totalUses().toLocaleString("en-US")} times`,
                `**Most used** ${top || "nothing yet"}`,
                `**Ping** ${ws < 0 ? "n/a" : `${ws}ms`}`,
                "",
                `**Memory** ${memory} MB`,
                `**Node.js** ${process.version}`,
                `**discord.js** v${version}`
            ],
            thumbnail: client.user.displayAvatarURL({ size: 256 }),
            footer: `Online since ${timestamp(client.readyTimestamp, "f")}`,
            rows: [[invite]]
        }));
    }
});
