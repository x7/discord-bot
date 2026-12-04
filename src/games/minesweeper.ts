import { shuffle } from "../utils/random.js";

export const numbers = ["0️⃣", "1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣"];

const OFFSETS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

export const placeMines = (size: number, mines: number) => new Set(shuffle([...Array(size * size).keys()]).slice(0, mines));

function neighbours(size: number, mines: Set<number>, row: number, col: number) {
    const inside = OFFSETS.map(([dr, dc]) => [row + dr, col + dc]).filter(([r, c]) => r >= 0 && c >= 0 && r < size && c < size);

    return inside.filter(([r, c]) => mines.has(r * size + c)).length;
}

export function countGrid(size: number, mines: Set<number>) {
    return Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => mines.has(r * size + c) ? -1 : neighbours(size, mines, r, c)));
}

export function minesweeperText(size = 8, mines = 10) {
    const grid = countGrid(size, placeMines(size, mines));
    const zeros = grid.flatMap((row, r) => row.map((n, c) => ({ n, r, c }))).filter(cell => cell.n === 0);
    const start = zeros[Math.floor(Math.random() * zeros.length)];

    return grid.map((row, r) => row.map((n, c) => {
        const face = n === -1 ? "💣" : numbers[n];
        const revealed = start?.r === r && start?.c === c;

        return revealed ? face : `||${face}||`;
    }).join("")).join("\n");
}
