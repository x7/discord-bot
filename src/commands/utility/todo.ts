import { ChatInputCommandInteraction, SlashCommandBuilder, SlashCommandSubcommandBuilder } from "discord.js";
import { addTodo, clearDoneTodos, removeTodo, setTodoDone, userTodos } from "../../db/social.js";
import { replyNotice } from "../../handlers/interactions.js";
import { defineCommand } from "../../types.js";
import { cardMessage } from "../../utils/card.js";

const MAX_TODOS = 50;

function listCard(userId: string, note?: string) {
    const items = userTodos(userId);
    const lines = items.map(t => t.done ? `~~\`${t.id}\` ${t.text}~~` : `\`${t.id}\` ${t.text}`);
    const left = items.filter(t => !t.done).length;

    return cardMessage({
        title: "Your todo list",
        body: [note ?? "", lines.join("\n") || "Nothing to do. Add something with `/todo add`."].filter(Boolean),
        footer: items.length ? `${left} left, ${items.length - left} done` : undefined
    }, true);
}

async function add(interaction: ChatInputCommandInteraction) {
    if(userTodos(interaction.user.id).length >= MAX_TODOS) {
        await replyNotice(interaction, `You have ${MAX_TODOS} todos already, clear some first.`);
        return;
    }

    const item = addTodo(interaction.user.id, interaction.options.getString("text", true));
    await interaction.reply(listCard(interaction.user.id, `Added \`${item.id}\`.`));
}

const changeItem = (fn: (userId: string, id: number) => number, verb: string) => async (interaction: ChatInputCommandInteraction) => {
    const id = interaction.options.getInteger("item", true);

    if(!fn(interaction.user.id, id)) {
        await replyNotice(interaction, `You don't have a todo \`${id}\`.`);
        return;
    }

    await interaction.reply(listCard(interaction.user.id, `${verb} \`${id}\`.`));
};

async function clear(interaction: ChatInputCommandInteraction) {
    const removed = clearDoneTodos(interaction.user.id);
    await interaction.reply(listCard(interaction.user.id, `Cleared ${removed} finished item${removed === 1 ? "" : "s"}.`));
}

const actions: Record<string, (i: ChatInputCommandInteraction) => Promise<void>> = {
    list: async i => {
        await i.reply(listCard(i.user.id));
    },
    add,
    done: changeItem((u, id) => setTodoDone(u, id, true), "Ticked off"),
    undo: changeItem((u, id) => setTodoDone(u, id, false), "Unticked"),
    remove: changeItem(removeTodo, "Removed"),
    clear
};

const itemSub = (name: string, description: string) => (sub: SlashCommandSubcommandBuilder) => sub
    .setName(name)
    .setDescription(description)
    .addIntegerOption(opt => opt.setName("item").setDescription("Which one").setRequired(true).setAutocomplete(true));

export default defineCommand({
    data: new SlashCommandBuilder()
        .setName("todo")
        .setDescription("Your personal todo list")
        .addSubcommand(sub => sub.setName("list").setDescription("See your list"))
        .addSubcommand(sub => sub
            .setName("add")
            .setDescription("Add something")
            .addStringOption(opt => opt.setName("text").setDescription("What").setRequired(true).setMaxLength(200)))
        .addSubcommand(itemSub("done", "Tick something off"))
        .addSubcommand(itemSub("undo", "Untick something"))
        .addSubcommand(itemSub("remove", "Remove something"))
        .addSubcommand(sub => sub.setName("clear").setDescription("Remove everything you finished")),
    cooldown: 2,

    async execute(interaction) {
        await actions[interaction.options.getSubcommand()](interaction);
    },

    async autocomplete(interaction) {
        const typed = String(interaction.options.getFocused()).toLowerCase();
        const matches = userTodos(interaction.user.id).filter(t => t.text.toLowerCase().includes(typed) || String(t.id).startsWith(typed)).slice(0, 25);

        await interaction.respond(matches.map(t => ({ name: `${t.done ? "✓ " : ""}${t.id}. ${t.text}`.slice(0, 100), value: t.id })));
    }
});
