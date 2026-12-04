import { canvas, fitText, framedAvatar, grain, loadRemote, MUTED, PAPER, png, segmentBar, wrapLines } from "../utils/images.js";

export interface RankCardData {
    name: string;
    avatarUrl: string;
    accent: string;
    level: number;
    current: number;
    needed: number;
    rank: number | null;
    totalXp: number;
}

const num = (n: number) => n.toLocaleString("en-US");

export async function rankCard(data: RankCardData) {
    const { c, ctx } = canvas(960, 300);
    const avatar = await loadRemote(data.avatarUrl);

    grain(ctx, 960, 300, 0.04);
    framedAvatar(ctx, avatar, 40, 40, 200, data.accent, data.name[0]);

    ctx.fillStyle = MUTED;
    ctx.font = "18px Mono";
    ctx.fillText(data.rank ? `RANK #${data.rank}` : "UNRANKED", 290, 66);

    ctx.fillStyle = PAPER;
    fitText(ctx, data.name, "Display", 46, 420);
    ctx.fillText(data.name, 290, 118);

    ctx.textAlign = "right";
    ctx.fillStyle = data.accent;
    ctx.font = "120px Display";
    ctx.fillText(String(data.level), 920, 140);
    ctx.fillStyle = MUTED;
    ctx.font = "18px Mono";
    ctx.fillText("LEVEL", 920, 34 + 4);
    ctx.textAlign = "left";

    segmentBar(ctx, 290, 190, 630, 26, data.current / data.needed, data.accent);

    ctx.fillStyle = PAPER;
    ctx.font = "20px Mono";
    ctx.fillText(`${num(data.current)} / ${num(data.needed)} XP`, 290, 252);
    ctx.textAlign = "right";
    ctx.fillStyle = MUTED;
    ctx.fillText(`${num(data.totalXp)} TOTAL`, 920, 252);
    ctx.textAlign = "left";

    return png(c);
}

export interface WelcomeCardData {
    name: string;
    avatarUrl: string;
    server: string;
    memberNumber: number;
    accent: string;
}

export async function welcomeCard(data: WelcomeCardData) {
    const { c, ctx } = canvas(1000, 340);
    const avatar = await loadRemote(data.avatarUrl);

    grain(ctx, 1000, 340, 0.04);

    ctx.fillStyle = data.accent;
    ctx.fillRect(0, 0, 14, 340);

    framedAvatar(ctx, avatar, 60, 60, 210, data.accent, data.name[0]);

    ctx.fillStyle = MUTED;
    ctx.font = "20px Mono";
    fitText(ctx, `NOW ENTERING ${data.server.toUpperCase()}`, "Mono", 20, 600, 12);
    ctx.fillText(`NOW ENTERING ${data.server.toUpperCase()}`, 330, 96);

    ctx.fillStyle = PAPER;
    ctx.font = "92px Display";
    ctx.fillText("WELCOME", 324, 190);

    ctx.fillStyle = data.accent;
    fitText(ctx, data.name, "Display", 44, 600);
    ctx.fillText(data.name, 330, 248);

    ctx.fillStyle = MUTED;
    ctx.font = "22px Mono";
    ctx.fillText(`MEMBER NO. ${String(data.memberNumber).padStart(4, "0")}`, 330, 292);

    return png(c);
}

export interface QuoteCardData {
    text: string;
    name: string;
    avatarUrl: string;
    accent: string;
    date: Date;
}

export async function quoteCard(data: QuoteCardData) {
    const { c, ctx } = canvas(1000, 420);
    const avatar = await loadRemote(data.avatarUrl);

    if(avatar) {
        ctx.globalAlpha = 0.35;
        ctx.filter = "grayscale(1)";
        ctx.drawImage(avatar, 0, 0, 420, 420);
        ctx.filter = "none";
        ctx.globalAlpha = 1;
    }

    const fade = ctx.createLinearGradient(220, 0, 440, 0);
    fade.addColorStop(0, "rgba(22,20,15,0)");
    fade.addColorStop(1, "rgba(22,20,15,1)");
    ctx.fillStyle = fade;
    ctx.fillRect(220, 0, 220, 420);

    grain(ctx, 1000, 420, 0.05);

    ctx.fillStyle = data.accent;
    ctx.font = "120px Display";
    ctx.fillText("“", 384, 118);

    ctx.fillStyle = PAPER;
    const size = fitText(ctx, data.text, "Display", 40, 1900, 24);
    ctx.font = `${size}px Display`;
    const lines = wrapLines(ctx, data.text, 520, 5);
    const lineHeight = size * 1.25;
    const top = 228 - (lines.length * lineHeight) / 2 + size / 2;

    lines.forEach((line, idx) => ctx.fillText(line, 440, top + idx * lineHeight));

    ctx.fillStyle = MUTED;
    ctx.font = "20px Mono";
    ctx.fillText(`— ${data.name.toUpperCase()}, ${data.date.getUTCFullYear()}`, 440, 380);

    return png(c);
}
