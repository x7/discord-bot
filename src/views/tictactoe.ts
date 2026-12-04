import { ButtonBuilder, ButtonStyle } from "discord.js";
import { card } from "../utils/card.js";
import { customId } from "../utils/customId.js";
import { pick } from "../utils/random.js";

export const EMPTY_BOARD = "---------";

const EMPTY = "-";
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const CORNERS = [0, 2, 6, 8];

const markStyles: Record<string, ButtonStyle> = {
    x: ButtonStyle.Primary,
    o: ButtonStyle.Danger,
    [EMPTY]: ButtonStyle.Secondary
};

export interface Game {
    board: string;
    x: string;
    o: string;
}

const count = (board: string, mark: string) => [...board].filter(c => c === mark).length;

export const turnOf = (board: string) => count(board, "x") === count(board, "o") ? "x" : "o";

const place = (board: string, idx: number, mark: string) => board.slice(0, idx) + mark + board.slice(idx + 1);

const winLine = (board: string) => LINES.find(([a, b, c]) => board[a] !== EMPTY && board[a] === board[b] && board[a] === board[c]) ?? null;

const isOver = (board: string) => Boolean(winLine(board)) || !board.includes(EMPTY);

function lineMove(board: string, mark: string) {
    for(const line of LINES) {
        const marks = line.map(idx => board[idx]);

        if(count(marks.join(""), mark) === 2 && marks.includes(EMPTY)) {
            return line[marks.indexOf(EMPTY)];
        }
    }

    return -1;
}

function botMove(board: string) {
    const win = lineMove(board, "o");

    if(win >= 0) {
        return win;
    }

    const block = lineMove(board, "x");

    if(block >= 0) {
        return block;
    }

    if(board[4] === EMPTY) {
        return 4;
    }

    const free = [...board].map((c, idx) => c === EMPTY ? idx : -1).filter(idx => idx >= 0);
    const corners = free.filter(idx => CORNERS.includes(idx));

    return pick(corners.length ? corners : free);
}

export function playMove(game: Game, cell: number, botId: string) {
    const board = place(game.board, cell, turnOf(game.board));

    if(game.o !== botId || isOver(board)) {
        return board;
    }

    return place(board, botMove(board), "o");
}

export const canPlay = (game: Game, cell: number) => !isOver(game.board) && game.board[cell] === EMPTY;

export const playerToMove = (game: Game) => turnOf(game.board) === "x" ? game.x : game.o;

function status(game: Game) {
    const line = winLine(game.board);

    if(line) {
        const winner = game.board[line[0]] === "x" ? game.x : game.o;

        return `**<@${winner}> wins!**`;
    }

    if(!game.board.includes(EMPTY)) {
        return "**It's a draw.**";
    }

    return `<@${playerToMove(game)}>'s turn`;
}

function cell(game: Game, idx: number) {
    const mark = game.board[idx];
    const won = winLine(game.board)?.includes(idx);

    return new ButtonBuilder()
        .setCustomId(customId("ttt", idx, game.board, game.x, game.o))
        .setLabel(mark === EMPTY ? "​" : mark.toUpperCase())
        .setStyle(won ? ButtonStyle.Success : markStyles[mark])
        .setDisabled(isOver(game.board) || mark !== EMPTY);
}

export function gameCard(game: Game) {
    const rows = [0, 1, 2].map(row => [0, 1, 2].map(col => cell(game, row * 3 + col)));

    return card({
        title: "Tic Tac Toe",
        body: `❌ <@${game.x}>  vs  ⭕ <@${game.o}>\n${status(game)}`,
        rows
    });
}
