"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface Props {
    base: string;
    links: { slug: string; label: string; status?: string }[];
}

export function GuildNav({ base, links }: Props) {
    const path = usePathname();

    return (
        <nav className="guild-nav">
            {links.map(link => {
                const href = link.slug ? `${base}/${link.slug}` : base;

                return (
                    <Link key={link.slug} href={href} className={path === href ? "on" : undefined}>
                        {link.label}
                        {link.status ? <span>{link.status}</span> : null}
                    </Link>
                );
            })}
        </nav>
    );
}
