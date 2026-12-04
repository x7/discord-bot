import type { ChatInputCommandInteraction, SlashCommandSubcommandGroupBuilder } from "discord.js";
import { cardMessage } from "../utils/card.js";
import { GREEN } from "../utils/colors.js";

export type Guild = ChatInputCommandInteraction<"cached">;

export interface SetupGroup {
    name: string;
    build: (group: SlashCommandSubcommandGroupBuilder) => SlashCommandSubcommandGroupBuilder;
    actions: Record<string, (interaction: Guild) => Promise<unknown>>;
}

export const done = (interaction: Guild, body: string | string[], title?: string) => interaction.reply(cardMessage({ title, body, color: GREEN }, true));

export const listing = (interaction: Guild, title: string, lines: string[], empty: string) => interaction.reply(cardMessage({ title, body: lines.join("\n") || empty }, true));
