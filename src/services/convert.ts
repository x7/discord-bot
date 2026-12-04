import { fetchJson } from "../utils/http.js";

type Unit = { group: string; factor: number };

const units: Record<string, Unit> = {
    mm: { group: "length", factor: 0.001 },
    cm: { group: "length", factor: 0.01 },
    m: { group: "length", factor: 1 },
    km: { group: "length", factor: 1000 },
    in: { group: "length", factor: 0.0254 },
    ft: { group: "length", factor: 0.3048 },
    yd: { group: "length", factor: 0.9144 },
    mi: { group: "length", factor: 1609.344 },
    mg: { group: "mass", factor: 0.001 },
    g: { group: "mass", factor: 1 },
    kg: { group: "mass", factor: 1000 },
    oz: { group: "mass", factor: 28.349523 },
    lb: { group: "mass", factor: 453.59237 },
    st: { group: "mass", factor: 6350.29318 },
    ml: { group: "volume", factor: 0.001 },
    l: { group: "volume", factor: 1 },
    floz: { group: "volume", factor: 0.0295735 },
    cup: { group: "volume", factor: 0.236588 },
    gal: { group: "volume", factor: 3.785411 },
    "km/h": { group: "speed", factor: 1 / 3.6 },
    mph: { group: "speed", factor: 0.44704 },
    "m/s": { group: "speed", factor: 1 },
    kn: { group: "speed", factor: 0.514444 },
    b: { group: "data", factor: 1 },
    kb: { group: "data", factor: 1000 },
    mb: { group: "data", factor: 1e6 },
    gb: { group: "data", factor: 1e9 },
    tb: { group: "data", factor: 1e12 },
    s: { group: "time", factor: 1 },
    min: { group: "time", factor: 60 },
    h: { group: "time", factor: 3600 },
    d: { group: "time", factor: 86400 },
    wk: { group: "time", factor: 604800 }
};

const aliases: Record<string, string> = {
    meter: "m", meters: "m", metre: "m", kilometer: "km", kilometers: "km", inch: "in", inches: "in", foot: "ft", feet: "ft", mile: "mi", miles: "mi",
    gram: "g", grams: "g", kilo: "kg", kilos: "kg", pound: "lb", pounds: "lb", lbs: "lb", ounce: "oz", ounces: "oz", stone: "st",
    liter: "l", litre: "l", liters: "l", gallon: "gal", gallons: "gal", cups: "cup", kmh: "km/h", kph: "km/h", knots: "kn",
    sec: "s", seconds: "s", minutes: "min", hour: "h", hours: "h", hr: "h", day: "d", days: "d", week: "wk", weeks: "wk",
    c: "c", celsius: "c", f: "f", fahrenheit: "f", k: "k", kelvin: "k"
};

const temps: Record<string, { toC: (v: number) => number; fromC: (v: number) => number }> = {
    c: { toC: v => v, fromC: v => v },
    f: { toC: v => (v - 32) * 5 / 9, fromC: v => v * 9 / 5 + 32 },
    k: { toC: v => v - 273.15, fromC: v => v + 273.15 }
};

export const normalizeUnit = (raw: string) => {
    const key = raw.trim().toLowerCase().replace(/^°/, "");

    return aliases[key] ?? key;
};

export const round = (n: number) => Number(n.toPrecision(6));

export function convertUnits(amount: number, fromRaw: string, toRaw: string) {
    const from = normalizeUnit(fromRaw);
    const to = normalizeUnit(toRaw);

    if(temps[from] && temps[to]) {
        return round(temps[to].fromC(temps[from].toC(amount)));
    }

    const a = units[from];
    const b = units[to];

    if(!a || !b || a.group !== b.group) {
        return null;
    }

    return round(amount * a.factor / b.factor);
}

export async function convertCurrency(amount: number, from: string, to: string) {
    const base = from.toUpperCase();
    const target = to.toUpperCase();

    if(!/^[A-Z]{3}$/.test(base) || !/^[A-Z]{3}$/.test(target)) {
        return null;
    }

    const res = await fetchJson<{ rates: Record<string, number>; date: string }>(`https://api.frankfurter.dev/v1/latest?base=${base}&symbols=${target}`).catch(() => null);
    const rate = res?.rates[target];

    return rate ? { value: Math.round(amount * rate * 100) / 100, rate, date: res.date } : null;
}

export const unitNames = () => [...Object.keys(units), "c", "f", "k"];
