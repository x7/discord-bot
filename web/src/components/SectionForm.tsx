"use client";

import { useActionState } from "react";
import { LOCKED_COMMANDS, disabledList, type Field, type Row } from "@/lib/settings-fields";

interface Props {
    action: (prev: string, form: FormData) => Promise<string>;
    fields: Field[];
    settings: Row;
    channels: { id: string; name: string }[];
    commandNames: string[];
}

const value = (raw: Row[string]) => String(raw ?? "");

function CommandGrid({ names, settings }: { names: string[]; settings: Row }) {
    const disabled = new Set(disabledList(settings.disabled_commands));

    return (
        <div className="cmd-grid">
            {names.filter(n => !LOCKED_COMMANDS.includes(n)).map(name => (
                <label key={name}>
                    <input type="checkbox" name="disabled" value={name} defaultChecked={disabled.has(name)} />
                    /{name}
                </label>
            ))}
        </div>
    );
}

function FieldRow({ field, settings, channels, commandNames }: Omit<Props, "action" | "fields"> & { field: Field }) {
    const current = settings[field.key];

    if(field.kind === "commands") {
        return <CommandGrid names={commandNames} settings={settings} />;
    }

    if(field.kind === "toggle") {
        return (
            <label className="setting switch">
                <span>{field.label}</span>
                <input className="toggle" type="checkbox" name={field.key} defaultChecked={Boolean(current)} />
            </label>
        );
    }

    if(field.kind === "channel") {
        return (
            <label className="setting">
                <span>{field.label}</span>
                <select name={field.key} defaultValue={value(current)}>
                    <option value="">Off</option>
                    {channels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                </select>
            </label>
        );
    }

    if(field.kind === "text") {
        return (
            <label className="setting wide">
                <span>{field.label}</span>
                <textarea name={field.key} defaultValue={value(current)} placeholder={field.hint} maxLength={field.max} />
            </label>
        );
    }

    return (
        <label className="setting">
            <span>{field.label}</span>
            <input className="input" name={field.key} defaultValue={value(current)} placeholder={field.hint} maxLength={field.max} />
        </label>
    );
}

export function SectionForm({ action, fields, settings, channels, commandNames }: Props) {
    const [status, formAction, pending] = useActionState(action, "");

    return (
        <form action={formAction}>
            <div className="panel">
                {fields.map(field => <FieldRow key={field.key} field={field} settings={settings} channels={channels} commandNames={commandNames} />)}
            </div>
            <div className="savebar">
                <span>{pending ? "Saving…" : status || "Changes apply as soon as you save."}</span>
                <button className="btn btn-accent" type="submit" disabled={pending}>Save changes</button>
            </div>
        </form>
    );
}
