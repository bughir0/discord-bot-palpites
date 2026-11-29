"use client";

import Link from "next/link";
import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { SiteMain } from "@/components/SiteMain";

const ERRORS: Record<string, string> = {
  credenciais_invalidas: "Usuário ou senha incorretos.",
  conta_desativada:
    "Sua conta foi desativada. Entre em contato com um Developer ou Community Manager.",
  auth_nao_configurado:
    "Login não configurado. Defina ADMIN_USERNAME, ADMIN_PASSWORD e AUTH_SECRET no .env da raiz.",
  bot_offline: "Bot offline. Execute npm run dev na raiz do projeto.",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginContent />
    </Suspense>
  );
}

function LoginFallback() {
  return (
    <>
      <PageHeader />
      <SiteMain narrow className="py-20 text-center text-zinc-400">
        Carregando…
      </SiteMain>
    </>
  );
}

function LoginContent() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/quiz";
  const errorKey = params.get("error");
  const urlError = errorKey ? (ERRORS[errorKey] ?? "Erro ao entrar.") : null;

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(urlError);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password, next }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        next?: string;
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setError(
          ERRORS[data.error ?? ""] ??
            data.message ??
            "Não foi possível entrar. Tente novamente.",
        );
        return;
      }
      router.push(data.next ?? next);
      router.refresh();
    } catch {
      setError("Falha de conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageHeader />
      <SiteMain narrow className="flex min-h-[calc(100vh-4rem)] flex-col justify-center pb-20 pt-10">
        <section className="glass-panel-strong animate-fade-up rounded-2xl p-8 sm:p-10">
          <div className="badge-pill mx-auto mb-5 flex w-fit">
            <span className="badge-pill-dot" />
            Só para a equipe
          </div>

          <h1 className="text-center text-4xl font-black sm:text-5xl">Área da equipe</h1>
          <p className="mx-auto mt-4 max-w-md text-center text-zinc-400">
            Painel do quiz ao vivo e administração. Entre com o usuário e a senha que a equipe te passou.
          </p>

          {error ? (
            <p className="mx-auto mt-5 max-w-lg rounded-xl border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-200">
              {error}
            </p>
          ) : null}

          <form onSubmit={(e) => void onSubmit(e)} className="mx-auto mt-8 max-w-sm space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-zinc-400">
                Usuário
              </span>
              <input
                type="text"
                name="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="campo-texto px-4 py-3"
                required
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-zinc-400">
                Senha
              </span>
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="campo-texto px-4 py-3"
                required
              />
            </label>
            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? "Entrando…" : "Entrar"}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link href="/" className="btn-secondary inline-flex">
              Voltar ao início
            </Link>
          </div>
        </section>
      </SiteMain>
    </>
  );
}
