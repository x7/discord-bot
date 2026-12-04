import { Events } from "discord.js";
import { forgetChannel } from "../db/channels.js";
import { closeTicket, ticketByChannel } from "../db/tickets.js";
import { clearSnipes } from "../services/snipe.js";
import { defineEvent } from "../types.js";

export default defineEvent({
    name: Events.ChannelDelete,
    execute(channel) {
        const ticket = ticketByChannel(channel.id);

        if(ticket) {
            closeTicket(ticket.id);
        }

        forgetChannel(channel.id);
        clearSnipes(channel.id);
    }
});
