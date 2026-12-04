import "server-only";
import { db } from "./db";
import { sections, type Row } from "./settings-fields";

const editable = new Set(Object.values(sections).flatMap(s => s.fields.map(f => f.key)));

export function readSettings(guildId: string) {
    db.prepare("INSERT OR IGNORE INTO guild_settings (guild_id) VALUES (?)").run(guildId);

    return db.prepare("SELECT * FROM guild_settings WHERE guild_id = ?").get(guildId) as Row;
}

export function writeSettings(guildId: string, changes: Row) {
    const keys = Object.keys(changes).filter(k => editable.has(k));

    if(!keys.length) {
        return;
    }

    readSettings(guildId);

    const sets = keys.map(k => `"${k}" = @${k}`).join(", ");
    const params = Object.fromEntries(keys.map(k => [k, changes[k]]));

    db.prepare(`UPDATE guild_settings SET ${sets} WHERE guild_id = @guild_id`).run({ ...params, guild_id: guildId });
}
