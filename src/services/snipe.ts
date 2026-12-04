import type { Message, PartialMessage } from "discord.js";

export interface Sniped {
    authorId: string;
    authorName: string;
    avatar: string;
    content: string;
    before?: string;
    image?: string;
    at: number;
}

const TTL = 60 * 60_000;

const deleted = new Map<string, Sniped>();
const edited = new Map<string, Sniped>();

function snapshot(message: Message | PartialMessage): Sniped | null {
    if(message.partial || !message.author || message.author.bot) {
        return null;
    }

    return {
        authorId: message.author.id,
        authorName: message.author.username,
        avatar: message.author.displayAvatarURL({ size: 128 }),
        content: message.content,
        image: message.attachments.find(a => a.contentType?.startsWith("image/"))?.url,
        at: Date.now()
    };
}

export function rememberDeleted(message: Message | PartialMessage) {
    const snap = snapshot(message);

    if(snap && (snap.content || snap.image)) {
        deleted.set(message.channelId, snap);
    }
}

export function rememberEdited(before: Message | PartialMessage, after: Message | PartialMessage) {
    const snap = snapshot(after);

    if(snap && !before.partial && before.content !== after.content) {
        edited.set(after.channelId, { ...snap, before: before.content });
    }
}

export function snipe(channelId: string, kind: "deleted" | "edited") {
    const store = kind === "deleted" ? deleted : edited;
    const found = store.get(channelId);

    if(found && Date.now() - found.at > TTL) {
        store.delete(channelId);
        return null;
    }

    return found ?? null;
}

export function clearSnipes(channelId: string) {
    deleted.delete(channelId);
    edited.delete(channelId);
}
