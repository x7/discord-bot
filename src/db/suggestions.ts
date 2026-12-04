import { and, eq, sql } from "drizzle-orm";
import { db } from "./index.js";
import { suggestions, suggestionVotes } from "./schema.js";

export type Suggestion = typeof suggestions.$inferSelect;

export function createSuggestion(guildId: string, channelId: string, userId: string, text: string) {
    return db.insert(suggestions).values({ guildId, channelId, userId, text }).returning().get();
}

export function setSuggestionMessage(id: number, messageId: string) {
    db.update(suggestions).set({ messageId }).where(eq(suggestions.id, id)).run();
}

export const getSuggestion = (id: number) => db.select().from(suggestions).where(eq(suggestions.id, id)).get();

export function setStatus(id: number, status: Suggestion["status"], staffNote: string | null) {
    db.update(suggestions).set({ status, staffNote }).where(eq(suggestions.id, id)).run();
}

export function vote(suggestionId: number, userId: string, value: 1 | -1) {
    const existing = db.select().from(suggestionVotes).where(and(eq(suggestionVotes.suggestionId, suggestionId), eq(suggestionVotes.userId, userId))).get();

    if(existing?.vote === value) {
        db.delete(suggestionVotes).where(and(eq(suggestionVotes.suggestionId, suggestionId), eq(suggestionVotes.userId, userId))).run();
        return;
    }

    db.insert(suggestionVotes)
        .values({ suggestionId, userId, vote: value })
        .onConflictDoUpdate({ target: [suggestionVotes.suggestionId, suggestionVotes.userId], set: { vote: value } })
        .run();
}

export function tally(suggestionId: number) {
    const row = db.select({
        up: sql<number>`coalesce(sum(case when ${suggestionVotes.vote} = 1 then 1 else 0 end), 0)`,
        down: sql<number>`coalesce(sum(case when ${suggestionVotes.vote} = -1 then 1 else 0 end), 0)`
    }).from(suggestionVotes).where(eq(suggestionVotes.suggestionId, suggestionId)).get();

    return { up: row?.up ?? 0, down: row?.down ?? 0 };
}
