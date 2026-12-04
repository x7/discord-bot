import { and, eq, isNull } from "drizzle-orm";
import { db } from "./index.js";
import { tickets } from "./schema.js";

export type Ticket = typeof tickets.$inferSelect;

export function openTicketFor(guildId: string, userId: string, kind: Ticket["kind"] = "ticket") {
    return db.select().from(tickets).where(and(eq(tickets.guildId, guildId), eq(tickets.userId, userId), eq(tickets.kind, kind), isNull(tickets.closedAt))).get();
}

export function ticketByChannel(channelId: string) {
    return db.select().from(tickets).where(and(eq(tickets.channelId, channelId), isNull(tickets.closedAt))).get();
}

export function createTicket(guildId: string, channelId: string, userId: string, kind: Ticket["kind"] = "ticket") {
    return db.insert(tickets).values({ guildId, channelId, userId, kind, openedAt: new Date() }).returning().get();
}

export const openModmailFor = (userId: string) => db.select().from(tickets).where(and(eq(tickets.userId, userId), eq(tickets.kind, "modmail"), isNull(tickets.closedAt))).all();

export function closeTicket(id: number) {
    db.update(tickets).set({ closedAt: new Date() }).where(eq(tickets.id, id)).run();
}
