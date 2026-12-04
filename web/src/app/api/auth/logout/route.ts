import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, endSession } from "@/lib/session";

export function POST(req: NextRequest) {
    const res = NextResponse.redirect(new URL("/", req.url), 303);

    endSession(req.cookies.get(COOKIE_NAME)?.value);
    res.cookies.delete(COOKIE_NAME);

    return res;
}
