import "server-only";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function hashPassword(password: string) {
    const salt = randomBytes(16);
    const hash = scryptSync(password, salt, 64);

    return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export function checkPassword(password: string, stored: string) {
    const [kind, salt, hash] = stored.split("$");

    if(kind !== "scrypt" || !salt || !hash) {
        return false;
    }

    const expected = Buffer.from(hash, "base64url");
    const actual = scryptSync(password, Buffer.from(salt, "base64url"), expected.length);

    return timingSafeEqual(actual, expected);
}
