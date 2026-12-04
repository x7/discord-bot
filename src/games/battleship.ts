import { ButtonBuilder, ButtonStyle } from "discord.js";
import { card } from "../utils/card.js";
import { GREEN, RED } from "../utils/colors.js";
import { customId } from "../utils/customId.js";
import { randInt } from "../utils/random.js";
import { SessionStore } from "../utils/sessions.js";

export const SIZE = 5;
export const SHIPS = [3, 2, 2];

export interface Battleship {
    ships: number[][];
    shots: Set<number>;
    botShips: number[][];
    botShots: Set<number>;
    player: string;
    log: string;
}

export const battleshipGames = new SessionStore<Battleship>(15 * 60_000);

function tryPlace(taken: Set<number>, len: number) {
    const across = Math.random() < 0.5;
    const r = randInt(0, across ? SIZE - 1 : SIZE - len);
    const c = randInt(0, across ? SIZE - len : SIZE - 1);
    const cells = Array.from({ length: len }, (_, i) => across ? r * SIZE + c + i : (r + i) * SIZE + c);

    return cells.some(cell => taken.has(cell)) ? null : cells;
}

export function placeFleet() {
    const taken = new Set<number>();
    const ret: number[][] = [];

    for(const len of SHIPS) {
        let ship: number[] | null = null;

        while(!ship) {
            ship = tryPlace(taken, len);
        }

        ship.forEach(cell => taken.add(cell));
        ret.push(ship);
    }

    return ret;
}

export const newBattleship = (player: string): Battleship => ({ ships: placeFleet(), shots: new Set(), botShips: placeFleet(), botShots: new Set(), player, log: "Fire at a square." });

const hits = (fleet: number[][], shots: Set<number>) => fleet.flat().filter(cell => shots.has(cell)).length;
export const sunkAll = (fleet: number[][], shots: Set<number>) => hits(fleet, shots) === fleet.flat().length;

export function winner(game: Battleship) {
    if(sunkAll(game.botShips, game.shots)) {
        return "player";
    }

    return sunkAll(game.ships, game.botShots) ? "bot" : null;
}

function botTarget(game: Battleship) {
    const open = [...Array(SIZE * SIZE).keys()].filter(c => !game.botShots.has(c));
    const hitCells = [...game.botShots].filter(c => game.ships.flat().includes(c));
    const near = hitCells.flatMap(c => [c - SIZE, c + SIZE, c % SIZE ? c - 1 : -1, (c + 1) % SIZE ? c + 1 : -1]).filter(c => open.includes(c));

    return near[0] ?? open[randInt(0, open.length - 1)];
}

const describe = (fleet: number[][], cell: number) => fleet.flat().includes(cell) ? "💥 hit" : "🌊 miss";

export function fire(game: Battleship, cell: number) {
    game.shots.add(cell);

    if(winner(game)) {
        game.log = "You sank the whole fleet!";
        return;
    }

    const target = botTarget(game);
    game.botShots.add(target);
    game.log = `You: ${describe(game.botShips, cell)}  ·  Bot: ${describe(game.ships, target)}`;
}

function ownBoard(game: Battleship) {
    const cells = [...Array(SIZE * SIZE).keys()].map(c => {
        const ship = game.ships.flat().includes(c);

        if(game.botShots.has(c)) {
            return ship ? "💥" : "🌊";
        }

        return ship ? "🚢" : "⬛";
    });

    return [...Array(SIZE).keys()].map(r => cells.slice(r * SIZE, r * SIZE + SIZE).join("")).join("\n");
}

function target(game: Battleship, key: string, cell: number, over: boolean) {
    const shot = game.shots.has(cell);
    const hit = shot && game.botShips.flat().includes(cell);
    const button = new ButtonBuilder().setCustomId(customId("bs", key, cell)).setDisabled(shot || over);

    if(!shot) {
        return button.setLabel("‎").setStyle(ButtonStyle.Secondary);
    }

    return button.setEmoji(hit ? "💥" : "🌊").setStyle(hit ? ButtonStyle.Danger : ButtonStyle.Primary);
}

const endColors = { player: GREEN, bot: RED };
const endText = { player: "🎉 You win!", bot: "💀 The bot sank your fleet." };

export function battleshipCard(game: Battleship, key: string) {
    const result = winner(game);
    const buttons = [...Array(SIZE * SIZE).keys()].map(c => target(game, key, c, Boolean(result)));

    return card({
        title: "Battleship",
        color: result ? endColors[result] : undefined,
        body: [`**Your fleet**\n${ownBoard(game)}`, "", result ? endText[result] : game.log],
        rows: [...Array(SIZE).keys()].map(r => buttons.slice(r * SIZE, r * SIZE + SIZE))
    });
}
