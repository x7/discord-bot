import { and, asc, count, desc, eq, gt, lte, sql } from "drizzle-orm";
import { db } from "./index.js";
import { actionCooldowns, balances, inventory, lotteries, lotteryTickets, shopItems } from "./schema.js";

export type Balance = typeof balances.$inferSelect;

const forUser = (guildId: string, userId: string) => and(eq(balances.guildId, guildId), eq(balances.userId, userId));

export function getBalance(guildId: string, userId: string): Balance {
    return db.select().from(balances).where(forUser(guildId, userId)).get() ?? { guildId, userId, coins: 0, bank: 0, streak: 0 };
}

function shift(guildId: string, userId: string, column: "coins" | "bank", amount: number) {
    return db.insert(balances)
        .values({ guildId, userId, [column]: Math.max(0, amount) })
        .onConflictDoUpdate({ target: [balances.guildId, balances.userId], set: { [column]: sql`max(0, ${balances[column]} + ${amount})` } })
        .returning()
        .get();
}

export const addCoins = (guildId: string, userId: string, amount: number) => shift(guildId, userId, "coins", amount).coins;

export function setBalance(guildId: string, userId: string, changes: Partial<Pick<Balance, "coins" | "bank" | "streak">>) {
    db.insert(balances).values({ guildId, userId, ...changes }).onConflictDoUpdate({ target: [balances.guildId, balances.userId], set: changes }).run();
}

function move(guildId: string, userId: string, amount: number, from: "coins" | "bank", to: "coins" | "bank") {
    return db.transaction(() => {
        if(getBalance(guildId, userId)[from] < amount) {
            return null;
        }

        shift(guildId, userId, from, -amount);

        return shift(guildId, userId, to, amount);
    });
}

export const deposit = (guildId: string, userId: string, amount: number) => move(guildId, userId, amount, "coins", "bank");

export const withdraw = (guildId: string, userId: string, amount: number) => move(guildId, userId, amount, "bank", "coins");

export function transfer(guildId: string, from: string, to: string, amount: number) {
    return db.transaction(() => {
        if(getBalance(guildId, from).coins < amount) {
            return false;
        }

        addCoins(guildId, from, -amount);
        addCoins(guildId, to, amount);

        return true;
    });
}

export const richest = (guildId: string, limit: number) => db.select().from(balances)
    .where(and(eq(balances.guildId, guildId), gt(sql`${balances.coins} + ${balances.bank}`, 0)))
    .orderBy(desc(sql`${balances.coins} + ${balances.bank}`))
    .limit(limit)
    .all();

export const resetEconomy = (guildId: string) => db.delete(balances).where(eq(balances.guildId, guildId)).run().changes;

const cooldownFor = (guildId: string, userId: string, action: string) => and(eq(actionCooldowns.guildId, guildId), eq(actionCooldowns.userId, userId), eq(actionCooldowns.action, action));

export const lastUsed = (guildId: string, userId: string, action: string) => db.select().from(actionCooldowns).where(cooldownFor(guildId, userId, action)).get()?.at ?? null;

export function markUsed(guildId: string, userId: string, action: string, at = new Date()) {
    db.insert(actionCooldowns).values({ guildId, userId, action, at }).onConflictDoUpdate({ target: [actionCooldowns.guildId, actionCooldowns.userId, actionCooldowns.action], set: { at } }).run();
}

const itemFor = (guildId: string, userId: string, itemId: string) => and(eq(inventory.guildId, guildId), eq(inventory.userId, userId), eq(inventory.itemId, itemId));

export const userItems = (guildId: string, userId: string) => db.select().from(inventory).where(and(eq(inventory.guildId, guildId), eq(inventory.userId, userId), gt(inventory.qty, 0))).orderBy(asc(inventory.itemId)).all();

export const itemCount = (guildId: string, userId: string, itemId: string) => db.select().from(inventory).where(itemFor(guildId, userId, itemId)).get()?.qty ?? 0;

export function addItem(guildId: string, userId: string, itemId: string, qty: number) {
    const row = db.insert(inventory).values({ guildId, userId, itemId, qty: Math.max(0, qty) })
        .onConflictDoUpdate({ target: [inventory.guildId, inventory.userId, inventory.itemId], set: { qty: sql`max(0, ${inventory.qty} + ${qty})` } })
        .returning()
        .get();

    if(row.qty === 0) {
        db.delete(inventory).where(itemFor(guildId, userId, itemId)).run();
    }

    return row.qty;
}

export const shop = (guildId: string) => db.select().from(shopItems).where(eq(shopItems.guildId, guildId)).orderBy(asc(shopItems.price)).all();

export const getShopItem = (guildId: string, id: number) => db.select().from(shopItems).where(and(eq(shopItems.guildId, guildId), eq(shopItems.id, id))).get();

export const addShopItem = (guildId: string, roleId: string, price: number) => db.insert(shopItems).values({ guildId, roleId, price }).returning().get();

export const removeShopItem = (guildId: string, id: number) => db.delete(shopItems).where(and(eq(shopItems.guildId, guildId), eq(shopItems.id, id))).run().changes;

export const shopCount = (guildId: string) => db.select({ total: count() }).from(shopItems).where(eq(shopItems.guildId, guildId)).get()?.total ?? 0;

export type Lottery = typeof lotteries.$inferSelect;

export const getLottery = (guildId: string) => db.select().from(lotteries).where(eq(lotteries.guildId, guildId)).get();

export function startLottery(guildId: string, channelId: string, drawAt: Date) {
    db.insert(lotteries).values({ guildId, channelId, drawAt }).onConflictDoUpdate({ target: lotteries.guildId, set: { channelId, drawAt } }).run();
}

export const stopLottery = (guildId: string) => db.transaction(() => {
    db.delete(lotteryTickets).where(eq(lotteryTickets.guildId, guildId)).run();

    return db.delete(lotteries).where(eq(lotteries.guildId, guildId)).returning().get();
});

export function buyTickets(guildId: string, userId: string, amount: number, price: number) {
    return db.transaction(() => {
        if(getBalance(guildId, userId).coins < amount * price) {
            return null;
        }

        addCoins(guildId, userId, -amount * price);
        db.update(lotteries).set({ pot: sql`${lotteries.pot} + ${amount * price}` }).where(eq(lotteries.guildId, guildId)).run();

        return db.insert(lotteryTickets).values({ guildId, userId, count: amount })
            .onConflictDoUpdate({ target: [lotteryTickets.guildId, lotteryTickets.userId], set: { count: sql`${lotteryTickets.count} + ${amount}` } })
            .returning()
            .get().count;
    });
}

export const lotteryEntries = (guildId: string) => db.select().from(lotteryTickets).where(eq(lotteryTickets.guildId, guildId)).all();

export const dueLotteries = (now: Date) => db.select().from(lotteries).where(lte(lotteries.drawAt, now)).all();

export function resetLottery(guildId: string, nextDraw: Date) {
    db.transaction(() => {
        db.delete(lotteryTickets).where(eq(lotteryTickets.guildId, guildId)).run();
        db.update(lotteries).set({ pot: 0, drawAt: nextDraw }).where(eq(lotteries.guildId, guildId)).run();
    });
}
