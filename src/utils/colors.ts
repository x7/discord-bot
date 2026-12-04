export const RED = 0xed4245;
export const ORANGE = 0xe67e22;
export const YELLOW = 0xfee75c;
export const GREEN = 0x57f287;
export const GREY = 0x4f545c;
export const PINK = 0xeb459e;

const palette = [
    0x5865f2,
    0x57f287,
    0xfee75c,
    0xeb459e,
    0xed4245,
    0xf47b67,
    0x3ba55c,
    0x00b0f4,
    0x9b59b6,
    0xe67e22,
    0x1abc9c,
    0xf1c40f
];

let last = -1;

export function randomColor() {
    let idx = Math.floor(Math.random() * palette.length);

    if(idx === last) {
        idx = (idx + 1) % palette.length;
    }

    last = idx;

    return palette[idx];
}

export function parseColor(input: string) {
    const raw = input.trim().replace(/^#/, "").toLowerCase();
    const full = raw.length === 3 ? [...raw].map(ch => ch + ch).join("") : raw;

    if(/^[0-9a-f]{6}$/.test(full)) {
        return parseInt(full, 16);
    }

    const rgb = input.match(/^\s*(\d{1,3})[,\s]+(\d{1,3})[,\s]+(\d{1,3})\s*$/);

    if(!rgb) {
        return null;
    }

    const parts = rgb.slice(1).map(Number);

    return parts.every(n => n <= 255) ? (parts[0] << 16) | (parts[1] << 8) | parts[2] : null;
}

function hueSector(r: number, g: number, b: number, max: number, d: number) {
    if(max === r) {
        return ((g - b) / d) % 6;
    }

    if(max === g) {
        return (b - r) / d + 2;
    }

    return (r - g) / d + 4;
}

export function toHsl(color: number) {
    const [r, g, b] = [color >> 16, (color >> 8) & 255, color & 255].map(v => v / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;

    if(!d) {
        return [0, 0, Math.round(l * 100)];
    }

    const s = d / (1 - Math.abs(2 * l - 1));
    const h = Math.round(hueSector(r, g, b, max, d) * 60 + 360) % 360;

    return [h, Math.round(s * 100), Math.round(l * 100)];
}
