import { config } from "dotenv";
import type { NextConfig } from "next";
import { join } from "node:path";

config({ path: join(process.cwd(), "..", ".env"), quiet: true });

const nextConfig: NextConfig = {
    serverExternalPackages: ["better-sqlite3"],
    turbopack: { root: process.cwd() },
    outputFileTracingRoot: process.cwd(),
    images: {
        remotePatterns: [{ protocol: "https", hostname: "cdn.discordapp.com" }]
    }
};

export default nextConfig;
