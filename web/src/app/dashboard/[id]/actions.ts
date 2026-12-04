"use server";

import { revalidatePath } from "next/cache";
import { requireGuild } from "@/lib/guard";
import { writeSettings } from "@/lib/settings";
import { LOCKED_COMMANDS, isSection, sections, type Field, type FieldKind, type Row } from "@/lib/settings-fields";

const clean = (value: FormDataEntryValue | null, max: number) => {
    const text = String(value ?? "").trim().slice(0, max);

    return text || null;
};

function shortValue(field: Field, form: FormData) {
    const value = clean(form.get(field.key), field.max ?? 40);

    if(field.key === "prefix" && value?.toLowerCase() === "off") {
        return null;
    }

    return value ?? field.fallback ?? null;
}

const readers: Record<FieldKind, (field: Field, form: FormData) => Row[string]> = {
    channel: (field, form) => clean(form.get(field.key), 20),
    toggle: (field, form) => form.get(field.key) === "on" ? 1 : 0,
    text: (field, form) => clean(form.get(field.key), field.max ?? 1000),
    short: shortValue,
    commands: (_field, form) => JSON.stringify(form.getAll("disabled").map(String).filter(name => !LOCKED_COMMANDS.includes(name)))
};

export async function saveSection(guildId: string, section: string, _prev: string, form: FormData) {
    await requireGuild(guildId);

    if(!isSection(section)) {
        return "That page doesn't exist.";
    }

    const fields: Field[] = sections[section].fields;
    const changes: Row = Object.fromEntries(fields.map(field => [field.key, readers[field.kind](field, form)]));

    writeSettings(guildId, changes);
    revalidatePath(`/dashboard/${guildId}`, "layout");

    return `Saved at ${new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}`;
}
