import { fetchJson } from "../utils/http.js";

interface Place {
    name: string;
    latitude: number;
    longitude: number;
    country?: string;
    admin1?: string;
}

interface Forecast {
    current: { temperature_2m: number; apparent_temperature: number; relative_humidity_2m: number; wind_speed_10m: number; weather_code: number };
    daily: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; weather_code: number[] };
}

const codes: [number[], string, string][] = [
    [[0], "☀️", "Clear"],
    [[1, 2], "🌤️", "Partly cloudy"],
    [[3], "☁️", "Cloudy"],
    [[45, 48], "🌫️", "Fog"],
    [[51, 53, 55, 56, 57], "🌦️", "Drizzle"],
    [[61, 63, 65, 66, 67, 80, 81, 82], "🌧️", "Rain"],
    [[71, 73, 75, 77, 85, 86], "🌨️", "Snow"],
    [[95, 96, 99], "⛈️", "Thunderstorm"]
];

export function describeCode(code: number) {
    const found = codes.find(([list]) => list.includes(code));

    return found ? { icon: found[1], text: found[2] } : { icon: "🌡️", text: "Unknown" };
}

export const toF = (c: number) => Math.round(c * 9 / 5 + 32);

const temp = (c: number) => `${Math.round(c)}°C / ${toF(c)}°F`;

export async function weatherFor(query: string) {
    const geo = await fetchJson<{ results?: Place[] }>(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1`);
    const place = geo.results?.[0];

    if(!place) {
        return null;
    }

    const params = "current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&forecast_days=4&timezone=auto";
    const f = await fetchJson<Forecast>(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&${params}`);
    const now = describeCode(f.current.weather_code);
    const days = f.daily.time.slice(1).map((day, idx) => {
        const d = describeCode(f.daily.weather_code[idx + 1]);
        const name = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short" });

        return `\`${name}\` ${d.icon} ${Math.round(f.daily.temperature_2m_min[idx + 1])}° to ${Math.round(f.daily.temperature_2m_max[idx + 1])}°C`;
    });

    return {
        title: `${now.icon} ${[place.name, place.admin1, place.country].filter(Boolean).join(", ")}`,
        body: [
            `## ${temp(f.current.temperature_2m)}`,
            `${now.text}, feels like ${temp(f.current.apparent_temperature)}`,
            `💧 ${f.current.relative_humidity_2m}%  ·  💨 ${Math.round(f.current.wind_speed_10m)} km/h`,
            "",
            ...days
        ],
        footer: "Open-Meteo"
    };
}
