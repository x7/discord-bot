import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getSession } from "@/lib/session";

export default async function Login() {
    if(await getSession()) {
        redirect("/dashboard");
    }

    return (
        <main className="login">
            <div className="login-box">
                <h1>Bot panel</h1>
                <p>First time here? The login is admin / admin. Locked out? Run <code>npm run panel:reset</code>.</p>
                <LoginForm />
            </div>
        </main>
    );
}
