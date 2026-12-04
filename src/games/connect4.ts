import { ButtonBuilder, ButtonStyle } from "discord.js";
import { card } from "../utils/card.js";
import { customId } from "../utils/customId.js";
import { SessionStore } from "../utils/sessions.js";

export const ROWS = 6;
export const COLS = 7;
const EMPTY = 0;
const pieces = ["⚫", "🔴", "🟡"];

export interface Connect4 {
    board: number[][];
    players: [string, string];
    turn: 0 | 1;
    winner: number | null;
    vsBot: boolean;
}

export const connect4Games = new SessionStore<Connect4>(15 * 60_000);

export const emptyBoard = () => Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));

export function dropRow(board: number[][], col: number) {
    for(let row = ROWS - 1; row >= 0; row--) {
        if(board[row][col] === EMPTY) {
            return row;
        }
    }

    return -1;
}

const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

function runLength(board: number[][], row: number, col: number, dr: number, dc: number, piece: number) {
    let n = 0;
    let r = row + dr;
    let c = col + dc;

    while(r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r][c] === piece) {
        n++;
        r += dr;
        c += dc;
    }

    return n;
}

export function wins(board: number[][], row: number, col: number) {
    const piece = board[row][col];

    return DIRS.some(([dr, dc]) => 1 + runLength(board, row, col, dr, dc, piece) + runLength(board, row, col, -dr, -dc, piece) >= 4);
}

export const isFull = (board: number[][]) => board[0].every(cell => cell !== EMPTY);

export function play(game: Connect4, col: number) {
    const row = dropRow(game.board, col);

    if(row === -1) {
        return false;
    }

    game.board[row][col] = game.turn + 1;

    if(wins(game.board, row, col)) {
        game.winner = game.turn + 1;
        return true;
    }

    if(isFull(game.board)) {
        game.winner = 0;
        return true;
    }

    game.turn = game.turn === 0 ? 1 : 0;

    return true;
}

function wouldWin(board: number[][], col: number, piece: number) {
    const row = dropRow(board, col);

    if(row === -1) {
        return false;
    }

    board[row][col] = piece;
    const won = wins(board, row, col);
    board[row][col] = EMPTY;

    return won;
}

export function botMove(board: number[][]) {
    const open = [...Array(COLS).keys()].filter(c => dropRow(board, c) !== -1);
    const winning = open.find(c => wouldWin(board, c, 2));
    const blocking = open.find(c => wouldWin(board, c, 1));

    if(winning !== undefined) {
        return winning;
    }

    if(blocking !== undefined) {
        return blocking;
    }

    const center = [3, 2, 4, 1, 5, 0, 6].filter(c => open.includes(c));

    return Math.random() < 0.6 ? center[0] : open[Math.floor(Math.random() * open.length)];
}

function status(game: Connect4) {
    const [a, b] = game.players.map(id => id === "bot" ? "the bot" : `<@${id}>`);

    if(game.winner === 0) {
        return "It's a draw!";
    }

    if(game.winner) {
        return `${pieces[game.winner]} ${game.winner === 1 ? a : b} wins!`;
    }

    return `${pieces[game.turn + 1]} ${game.turn === 0 ? a : b}'s turn`;
}

export function connect4Card(game: Connect4, key: string) {
    const grid = game.board.map(row => row.map(cell => pieces[cell]).join("")).join("\n");
    const numbers = "1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣";
    const over = game.winner !== null;
    const buttons = [...Array(COLS).keys()].map(c => new ButtonBuilder()
        .setCustomId(customId("c4", key, c))
        .setLabel(String(c + 1))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(over || dropRow(game.board, c) === -1));

    return card({
        title: "Connect 4",
        body: [`${grid}\n${numbers}`, "", status(game)],
        rows: over ? [] : [buttons.slice(0, 4), buttons.slice(4)]
    });
}
