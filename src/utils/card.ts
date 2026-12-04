import {
    ButtonBuilder,
    ButtonStyle,
    ChannelSelectMenuBuilder,
    ContainerBuilder,
    MessageFlags,
    RoleSelectMenuBuilder,
    StringSelectMenuBuilder,
    TextDisplayBuilder
} from "discord.js";
import { randomColor } from "./colors.js";

export type RowItem = ButtonBuilder | StringSelectMenuBuilder | ChannelSelectMenuBuilder | RoleSelectMenuBuilder;

export interface CardOptions {
    title?: string;
    body?: string | string[];
    footer?: string;
    color?: number;
    thumbnail?: string;
    image?: string;
    rows?: RowItem[][];
}

const text = (content: string) => new TextDisplayBuilder().setContent(content);

function addHead(container: ContainerBuilder, displays: TextDisplayBuilder[], thumbnail?: string) {
    if(!thumbnail) {
        container.addTextDisplayComponents(displays);
        return;
    }

    container.addSectionComponents(section => section
        .addTextDisplayComponents(displays)
        .setThumbnailAccessory(thumb => thumb.setURL(thumbnail)));
}

export function card({ title, body = [], footer, color = randomColor(), thumbnail, image, rows = [] }: CardOptions) {
    const head = [title && `### ${title}`, [body].flat().join("\n")].filter(Boolean).map(line => text(line as string));
    const container = new ContainerBuilder().setAccentColor(color);

    addHead(container, head, thumbnail);

    if(image) {
        container.addMediaGalleryComponents(gallery => gallery.addItems(item => item.setURL(image)));
    }

    if(footer) {
        container.addTextDisplayComponents(text(`-# ${footer}`));
    }

    for(const items of rows) {
        container.addActionRowComponents(row => row.setComponents(items));
    }

    return container;
}

export function asMessage(container: ContainerBuilder, ephemeral = false) {
    const flags = ephemeral ? MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral : MessageFlags.IsComponentsV2;

    return { components: [container], flags, allowedMentions: { parse: [] } };
}

export const cardMessage = (options: CardOptions, ephemeral = false) => asMessage(card(options), ephemeral);

export function imageMessage(title: string, image: string, original: string) {
    const open = new ButtonBuilder()
        .setStyle(ButtonStyle.Link)
        .setLabel("Open original")
        .setURL(original);

    return cardMessage({ title, image, rows: [[open]] });
}
