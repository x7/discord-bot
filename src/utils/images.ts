import { join } from "node:path";
import { Canvas, createCanvas, GlobalFonts, Image, loadImage, SKRSContext2D } from "@napi-rs/canvas";

const FONTS = join(import.meta.dirname, "..", "..", "assets", "fonts");

GlobalFonts.registerFromPath(join(FONTS, "ArchivoBlack-Regular.ttf"), "Display");
GlobalFonts.registerFromPath(join(FONTS, "IBMPlexMono-Medium.ttf"), "Mono");

export const INK = "#16140f";
export const PAPER = "#f3efe6";
export const MUTED = "#8f897c";
export const SIGNAL = "#ff5a1f";

export const hexColor = (color: number | null | undefined) => color ? `#${color.toString(16).padStart(6, "0")}` : SIGNAL;

export async function loadRemote(url: string) {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) }).catch(() => null);

    if(!res?.ok) {
        return null;
    }

    return loadImage(Buffer.from(await res.arrayBuffer())).catch(() => null);
}

export function fitText(ctx: SKRSContext2D, text: string, font: string, start: number, maxWidth: number, min = 14) {
    let size = start;

    ctx.font = `${size}px ${font}`;

    while(size > min && ctx.measureText(text).width > maxWidth) {
        size -= 2;
        ctx.font = `${size}px ${font}`;
    }

    return size;
}

export function wrapLines(ctx: SKRSContext2D, text: string, maxWidth: number, maxLines: number) {
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line = "";

    for(const word of words) {
        const next = line ? `${line} ${word}` : word;

        if(ctx.measureText(next).width <= maxWidth || !line) {
            line = next;
            continue;
        }

        lines.push(line);
        line = word;

        if(lines.length === maxLines) {
            break;
        }
    }

    if(lines.length < maxLines && line) {
        lines.push(line);
    }

    if(lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
        lines[maxLines - 1] = `${lines[maxLines - 1].replace(/\s*\S*$/, "")}…`;
    }

    return lines;
}

export function grain(ctx: SKRSContext2D, width: number, height: number, amount = 0.05) {
    const data = ctx.getImageData(0, 0, width, height);

    for(let i = 0; i < data.data.length; i += 4) {
        const n = (Math.random() - 0.5) * 255 * amount;
        data.data[i] += n;
        data.data[i + 1] += n;
        data.data[i + 2] += n;
    }

    ctx.putImageData(data, 0, 0);
}

export function framedAvatar(ctx: SKRSContext2D, avatar: Image | null, x: number, y: number, size: number, accent: string, initial = "?") {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 10, y + 10, size, size);

    if(!avatar) {
        ctx.fillStyle = "#2a2720";
        ctx.fillRect(x, y, size, size);
        ctx.fillStyle = PAPER;
        ctx.font = `${size / 2}px Display`;
        ctx.textAlign = "center";
        ctx.fillText(initial.toUpperCase(), x + size / 2, y + size * 0.68);
        ctx.textAlign = "left";
        return;
    }

    ctx.drawImage(avatar, x, y, size, size);
}

export function segmentBar(ctx: SKRSContext2D, x: number, y: number, width: number, height: number, ratio: number, accent: string, cells = 24) {
    const gap = 4;
    const cell = (width - gap * (cells - 1)) / cells;
    const filled = Math.round(Math.max(0, Math.min(1, ratio)) * cells);

    for(let i = 0; i < cells; i++) {
        ctx.fillStyle = i < filled ? accent : "#2e2b24";
        ctx.fillRect(x + i * (cell + gap), y, cell, height);
    }
}

export function canvas(width: number, height: number) {
    const c = createCanvas(width, height);
    const ctx = c.getContext("2d");

    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, width, height);

    return { c, ctx };
}

export const png = (c: Canvas) => c.toBuffer("image/png");
