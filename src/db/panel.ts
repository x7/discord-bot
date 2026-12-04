import { count, eq } from "drizzle-orm";
import { db } from "./index.js";
import { panelSessions, panelUsers } from "./schema.js";

export const DEFAULT_USER = "admin";

const ADMIN_HASH = "scrypt$G5Z0exNl48lcstITBNtT4w$LtUPAwp1ZDfOw43BGQjYDl46Ksy5DmNfAHTLzxtOhWLExOdqhqEWC3GrANJ9lwONF-7amZ_ZG9J493kXPJzm2A";

export const panelUserCount = () => db.select({ n: count() }).from(panelUsers).get()?.n ?? 0;

export function resetPanelLogin() {
    const values = { username: DEFAULT_USER, passwordHash: ADMIN_HASH, defaultPassword: true };
    const user = db.select().from(panelUsers).where(eq(panelUsers.username, DEFAULT_USER)).get();

    if(!user) {
        db.insert(panelUsers).values({ ...values, createdAt: new Date() }).run();
        return;
    }

    db.update(panelUsers).set(values).where(eq(panelUsers.id, user.id)).run();
    db.delete(panelSessions).where(eq(panelSessions.userId, user.id)).run();
}
