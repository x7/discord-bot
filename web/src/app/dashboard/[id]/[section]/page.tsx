import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionForm } from "@/components/SectionForm";
import { commandNames } from "@/lib/commands";
import { guildChannels } from "@/lib/discord";
import { requireGuild } from "@/lib/guard";
import { readSettings } from "@/lib/settings";
import { isSection, sections } from "@/lib/settings-fields";
import { saveSection } from "../actions";

const TEXT_CHANNEL = 0;
const ANNOUNCEMENT_CHANNEL = 5;

type Params = { params: Promise<{ id: string; section: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
    const { section } = await params;

    return { title: `${isSection(section) ? sections[section].title : "Settings"} · Bot panel` };
}

async function textChannels(guildId: string) {
    const all = await guildChannels(guildId);

    return all
        .filter(c => c.type === TEXT_CHANNEL || c.type === ANNOUNCEMENT_CHANNEL)
        .sort((a, b) => a.position - b.position)
        .map(c => ({ id: c.id, name: c.name }));
}

export default async function SectionPage({ params }: Params) {
    const { id, section } = await params;

    if(!isSection(section)) {
        notFound();
    }

    await requireGuild(id);

    const info = sections[section];
    const needsChannels = info.fields.some(f => f.kind === "channel");

    return (
        <>
            <div className="guild-head">
                <p className="crumb">Settings</p>
                <h1>{info.title}</h1>
                <p>{info.note}</p>
            </div>
            <SectionForm
                key={section}
                action={saveSection.bind(null, id, section)}
                fields={info.fields}
                settings={readSettings(id)}
                channels={needsChannels ? await textChannels(id) : []}
                commandNames={commandNames}
            />
        </>
    );
}
