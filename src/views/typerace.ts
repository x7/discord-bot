import { MUTED, PAPER, SIGNAL, canvas, grain, png, wrapLines } from "../utils/images.js";

export function typeraceImage(sentence: string) {
    const { c, ctx } = canvas(900, 260);

    grain(ctx, 900, 260);
    ctx.fillStyle = SIGNAL;
    ctx.fillRect(0, 0, 900, 6);
    ctx.fillStyle = MUTED;
    ctx.font = "18px Mono";
    ctx.fillText("TYPE THIS EXACTLY", 40, 50);
    ctx.fillStyle = PAPER;
    ctx.font = "30px Display";

    const lines = wrapLines(ctx, sentence, 820, 4);

    lines.forEach((line, idx) => {
        ctx.fillText(line, 40, 105 + idx * 42);
    });

    return png(c);
}
