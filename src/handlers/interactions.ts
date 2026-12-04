import { DiscordAPIError, InteractionContextType, PermissionsBitField, RESTJSONErrorCodes } from "discord.js";
import type {
    AutocompleteInteraction,
    ChatInputCommandInteraction,
    Interaction,
    MessageComponentInteraction,
    ModalSubmitInteraction,
    RepliableInteraction
} from "discord.js";
import { countUse, isBlacklisted } from "../db/bot.js";
import { getSettings } from "../db/settings.js";
import type { Command, ComponentType, ContextInteraction, SlashCommand } from "../types.js";
import { cardMessage } from "../utils/card.js";
import { RED } from "../utils/colors.js";
import { cooldownUntil } from "../utils/cooldowns.js";
import { parseId } from "../utils/customId.js";
import { logger } from "../utils/logger.js";

const LATE_MS = 1500;

export async function handleInteraction(interaction: Interaction) {
    const age = Date.now() - interaction.createdTimestamp;

    if(age > LATE_MS) {
        logger.warn(`Interaction ${interaction.id} reached the bot ${age}ms after it was created, Discord gives 3000ms to reply`);
    }

    if(isBlacklisted(interaction.user.id, interaction.guildId)) {
        await blocked(interaction);
        return;
    }

    if(interaction.isAutocomplete()) {
        await runAutocomplete(interaction);
        return;
    }

    if(interaction.isChatInputCommand() || interaction.isContextMenuCommand()) {
        await guard(interaction, `/${interaction.commandName}`, () => runCommand(interaction));
        return;
    }

    if(interaction.isMessageComponent() || interaction.isModalSubmit()) {
        await guard(interaction, `component ${interaction.customId}`, () => runComponent(interaction));
    }
}

async function blocked(interaction: Interaction) {
    if(interaction.isRepliable()) {
        await replyNotice(interaction, "You can't use this bot.").catch(() => {});
    }
}

export async function replyNotice(interaction: RepliableInteraction, text: string, color = RED) {
    const msg = cardMessage({ body: text, color }, true);

    if(interaction.deferred && !interaction.replied) {
        await interaction.editReply(cardMessage({ body: text, color }));
        return;
    }

    if(interaction.replied) {
        await interaction.followUp(msg);
        return;
    }

    await interaction.reply(msg);
}

export async function guard(interaction: RepliableInteraction, label: string, fn: () => Promise<unknown>) {
    try {
        await fn();
    } catch(err) {
        if(isPermissionError(err)) {
            logger.warn(`${label} is missing permissions: ${(err as DiscordAPIError).message}`);
            await replyNotice(interaction, "I'm missing permissions for that. Check my role and this channel's permissions.").catch(() => {});
            return;
        }

        logger.error(`${label} failed:`, err);
        await replyNotice(interaction, "Something went wrong, try again in a bit.").catch(() => {});
    }
}

const permissionCodes = [RESTJSONErrorCodes.MissingPermissions, RESTJSONErrorCodes.MissingAccess];

const isPermissionError = (err: unknown) => err instanceof DiscordAPIError && permissionCodes.includes(err.code as RESTJSONErrorCodes);

export const notInGuild = (interaction: RepliableInteraction) => replyNotice(interaction, "The bot needs to be in this server for that.");

export function isDisabled(command: Command, guildId: string | null) {
    if(!guildId) {
        return false;
    }

    const disabled = getSettings(guildId).disabledCommands;

    return disabled.includes(command.data.name) || disabled.includes(`category:${command.category}`);
}

export function missingPermissions(command: Command, permissions: Readonly<PermissionsBitField> | null) {
    const raw = command.data.toJSON().default_member_permissions;

    if(!raw || !permissions) {
        return false;
    }

    return !permissions.has(BigInt(raw));
}

export function serverOnly(command: Command) {
    const contexts = command.data.toJSON().contexts;

    return Boolean(contexts?.length) && contexts!.every(c => c === InteractionContextType.Guild);
}

export async function runCommand(interaction: ChatInputCommandInteraction | ContextInteraction) {
    const command = interaction.client.commands.get(interaction.commandName);

    if(!command) {
        logger.warn(`No handler for /${interaction.commandName}, try running deploy again`);
        return;
    }

    if(isDisabled(command, interaction.guildId)) {
        await replyNotice(interaction, "That command is turned off in this server.");
        return;
    }

    const until = command.cooldown ? cooldownUntil(`${command.data.name}:${interaction.user.id}`, command.cooldown) : 0;

    if(until) {
        await replyNotice(interaction, `Slow down, you can use this again <t:${Math.ceil(until / 1000)}:R>.`);
        return;
    }

    countUse(command.data.name);
    await (command.execute as (i: typeof interaction) => Promise<unknown>)(interaction);
}

async function runAutocomplete(interaction: AutocompleteInteraction) {
    const command = interaction.client.commands.get(interaction.commandName) as SlashCommand | undefined;

    try {
        await command?.autocomplete?.(interaction);
    } catch(err) {
        logger.error(`autocomplete /${interaction.commandName} failed:`, err);
    }
}

function componentType(interaction: MessageComponentInteraction | ModalSubmitInteraction): ComponentType {
    if(interaction.isButton()) {
        return "button";
    }

    if(interaction.isModalSubmit()) {
        return "modal";
    }

    return "select";
}

async function runComponent(interaction: MessageComponentInteraction | ModalSubmitInteraction) {
    const [id, ...args] = parseId(interaction.customId);
    const component = interaction.client.components.get(`${componentType(interaction)}:${id}`);

    if(!component) {
        return;
    }

    await component.execute(interaction, args);
}
