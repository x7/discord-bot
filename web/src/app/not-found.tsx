import Link from "next/link";

export default function NotFound() {
    return (
        <main className="wrap lost">
            <div className="num">404</div>
            <h1>Nothing here.</h1>
            <p>The bot isn&apos;t in that server, or you don&apos;t have Manage Server there.</p>
            <Link className="btn btn-primary" href="/dashboard">Back to your servers</Link>
        </main>
    );
}
