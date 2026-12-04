import type {
    AnySelectMenuInteraction,
    AutocompleteInteraction,
    ButtonInteraction,
    ChatInputCommandInteraction,
    ClientEvents,
    Collection,
    ContextMenuCommandBuilder,
    MessageContextMenuCommandInteraction,
    ModalSubmitInteraction,
    SlashCommandBuilder,
    SlashCommandOptionsOnlyBuilder,
    SlashCommandSubcommandsOnlyBuilder,
    UserContextMenuCommandInteraction
} from "discord.js";

type SlashData = SlashCommandBuilder | SlashCommandOptionsOnlyBuilder | SlashCommandSubcommandsOnlyBuilder;

interface BaseCommand<D, I> {
    data: D;
    cooldown?: number;
    category?: string;
    execute: (interaction: I) => Promise<unknown>;
}

export interface SlashCommand extends BaseCommand<SlashData, ChatInputCommandInteraction> {
    autocomplete?: (interaction: AutocompleteInteraction) => Promise<unknown>;
}

export type ContextInteraction = UserContextMenuCommandInteraction | MessageContextMenuCommandInteraction;

export type ContextCommand = BaseCommand<ContextMenuCommandBuilder, ContextInteraction>;

export type Command = SlashCommand | ContextCommand;

interface ComponentTypes {
    button: ButtonInteraction;
    select: AnySelectMenuInteraction;
    modal: ModalSubmitInteraction;
}

export type ComponentType = keyof ComponentTypes;

export interface ComponentHandler<K extends ComponentType = ComponentType> {
    id: string;
    type: K;
    execute: (interaction: ComponentTypes[K], args: string[]) => Promise<unknown>;
}

export interface Event<K extends keyof ClientEvents = keyof ClientEvents> {
    name: K;
    once?: boolean;
    execute: (...args: ClientEvents[K]) => Promise<unknown> | void;
}

export const defineCommand = (command: SlashCommand) => command;

export const defineContextMenu = (command: ContextCommand) => command;

export const defineComponent = <K extends ComponentType>(component: ComponentHandler<K>) => component;

export const defineEvent = <K extends keyof ClientEvents>(event: Event<K>) => event;

declare module "discord.js" {
    interface Client {
        commands: Collection<string, Command>;
        components: Collection<string, ComponentHandler<any>>;
    }
}
