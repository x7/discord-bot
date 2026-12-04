import { AttachmentBuilder, ChatInputCommandInteraction, MessageFlags, SlashCommandBuilder } from "discord.js";
import QRCode from "qrcode";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { card } from "../../utils/card.js";
import { fetchJson } from "../../utils/http.js";
import { parseColor, toHsl } from "../../utils/colors.js";
import { canvas, png } from "../../utils/images.js";

const sendImage = (interaction: ChatInputCommandInteraction, buffer: Buffer, name: string, title: string, body: string[]) => interaction.reply({
    components: [card({ title, body }).addMediaGalleryComponents(g => g.addItems(i => i.setURL(`attachment://${name}`)))],
    files: [new AttachmentBuilder(buffer, { name })],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
});

async function qr(interaction: ChatInputCommandInteraction) {
    const text = interaction.options.getString("text", true);
    const buffer = await QRCode.toBuffer(text, { margin: 2, width: 400, color: { dark: "#16140f", light: "#f3efe6" } });

    await sendImage(interaction, buffer, "qr.png", "QR code", [`\`${text.slice(0, 200)}\``]);
}

async function shorten(interaction: ChatInputCommandInteraction) {
    const url = interaction.options.getString("url", true);

    if(!/^https?:\/\/\S+\.\S+/.test(url)) {
        await replyNotice(interaction, "That doesn't look like a link, it should start with `https://`.");
        return;
    }

    const res = await fetchJson<{ shorturl?: string; errormessage?: string }>(`https://is.gd/create.php?format=json&url=${encodeURIComponent(url)}`).catch(() => null);

    if(!res?.shorturl) {
        await replyNotice(interaction, res?.errormessage ?? "The shortener didn't answer, try again.");
        return;
    }

    await interaction.reply({ content: `🔗 ${res.shorturl}`, allowedMentions: { parse: [] } });
}

async function color(interaction: ChatInputCommandInteraction) {
    const value = parseColor(interaction.options.getString("color", true));

    if(value === null) {
        await replyNotice(interaction, "Give a hex like `#ff5a1f` or RGB like `255, 90, 31`.");
        return;
    }

    const hex = `#${value.toString(16).padStart(6, "0")}`;
    const [h, s, l] = toHsl(value);
    const { c, ctx } = canvas(400, 160);

    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 400, 160);

    await sendImage(interaction, png(c), "color.png", hex.toUpperCase(), [
        `**RGB** ${value >> 16}, ${(value >> 8) & 255}, ${value & 255}`,
        `**HSL** ${h}°, ${s}%, ${l}%`,
        `**Int** ${value}`
    ]);
}

const actions: Record<string, (i: ChatInputCommandInteraction) => Promise<unknown>> = { qr, shorten, color };

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("tools")
        .setDescription("Small handy tools")
        .addSubcommand(sub => sub
            .setName("qr")
            .setDescription("Make a QR code")
            .addStringOption(opt => opt.setName("text").setDescription("Link or text").setRequired(true).setMaxLength(1000)))
        .addSubcommand(sub => sub
            .setName("shorten")
            .setDescription("Shorten a link")
            .addStringOption(opt => opt.setName("url").setDescription("The link").setRequired(true).setMaxLength(1000)))
        .addSubcommand(sub => sub
            .setName("color")
            .setDescription("Preview a color")
            .addStringOption(opt => opt.setName("color").setDescription("Hex or RGB").setRequired(true).setMaxLength(20))),
    cooldown: 3,

    async execute(interaction) {
        await actions[interaction.options.getSubcommand()](interaction);
    }
});
