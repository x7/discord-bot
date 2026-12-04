import type { Client } from "discord.js";
import { deleteReminder, dueReminders, Reminder } from "../db/reminders.js";
import { logger } from "../utils/logger.js";

async function deliver(client: Client, reminder: Reminder) {
    const msg = {
        content: `⏰ <@${reminder.userId}> reminder: ${reminder.text}`,
        allowedMentions: { users: [reminder.userId] }
    };
    const channel = await client.channels.fetch(reminder.channelId).catch(() => null);

    if(channel?.isSendable()) {
        const sent = await channel.send(msg).catch(() => null);

        if(sent) {
            return;
        }
    }

    const user = await client.users.fetch(reminder.userId).catch(() => null);
    await user?.send(msg).catch(err => logger.warn(`Couldn't deliver reminder ${reminder.id}:`, err.message));
}

export async function deliverDueReminders(client: Client) {
    for(const reminder of dueReminders(new Date())) {
        deleteReminder(reminder.id);
        await deliver(client, reminder);
    }
}
