import "server-only";
import { notFound, redirect } from "next/navigation";
import { botGuilds } from "./discord";
import { getSession } from "./session";

export async function requireSession() {
    const session = await getSession();

    if(!session) {
        redirect("/");
    }

    return session;
}

export async function requireGuild(guildId: string) {
    await requireSession();

    const guild = (await botGuilds()).find(g => g.id === guildId);

    if(!guild) {
        notFound();
    }

    return guild;
}
