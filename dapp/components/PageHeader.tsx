"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { SiteAdminRole } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/session";

const ConnectButton = dynamic(
  () => import("@rainbow-me/rainbowkit").then((mod) => mod.ConnectButton),
  {
    ssr: false,
    loading: () => (
      <span className="inline-block h-10 w-28 animate-pulse rounded-xl bg-white/10" />
    ),
  },
);

const NAV = [
  { href: "/", label: "Início" },
  // Site de palpites é um export estático em public/palpites: link comum, sem o roteador do Next.
  { href: "/palpites", label: "Palpites", estatico: true },
  { href: "/rodada", label: "Rodada" },
  { href: "/estatisticas", label: "Estatísticas" },
  { href: "/hall-da-fama", label: "Hall da fama" },
  { href: "/agenda", label: "Agenda" },
  { href: "/novidades", label: "Novidades" },
  { href: "/documentacao", label: "Documentação" },
  { href: "/quiz", label: "Quiz" },
] as const;

const WALLET_ROUTES = ["/bolao", "/vincular-wallet"];

type AuthUser = {
  id: string;
  username: string;
  role: SiteAdminRole;
  roleLabel: string;
};

type PageHeaderProps = {
  showWallet?: boolean;
};

export function PageHeader({ showWallet }: PageHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const walletRoute =
    showWallet ?? WALLET_ROUTES.some((route) => pathname.startsWith(route));
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    if (pathname === "/conta-desativada") return;

    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { authenticated?: boolean; deactivated?: boolean; user?: AuthUser }) => {
        if (cancelled) return;
        if (data.deactivated) {
          router.replace("/conta-desativada");
          return;
        }
        if (data.authenticated && data.user) {
          setUser(data.user);
        } else {
          setUser(null);
        }
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    window.location.href = "/";
  }

  const navItems = [
    ...NAV,
    ...(user ? [{ href: "/equipe", label: "Equipe" } as const] : []),
    ...(user?.role === "developer" ? [{ href: "/admin", label: "Admin" } as const] : []),
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-campo-950/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex min-w-0 items-center gap-4 sm:gap-8">
          <Link href="/" className="group flex items-center gap-2.5" aria-label="Palpito, início">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/palpito-icone.svg" alt="" className="size-8 rounded-full" />
            <span className="hidden font-titulo text-2xl font-black leading-none tracking-tight sm:inline">palpito</span>
          </Link>

          <nav className="flex min-w-0 items-center gap-4 overflow-x-auto py-2 [scrollbar-width:none] sm:gap-6" aria-label="Páginas">
            {navItems.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              if ("estatico" in item) {
                return (
                  <a key={item.href} href={item.href} className="nav-link">
                    {item.label}
                  </a>
                );
              }
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nav-link ${active ? "nav-link-active" : ""}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden text-sm text-zinc-300 md:inline">{user.username}</span>
              <span className="hidden md:inline"><span className="role-badge">
                {user.roleLabel ?? ROLE_LABELS[user.role]}
              </span></span>
              <Link
                href="/conta"
                className="hidden rounded-md px-3 py-1.5 text-sm text-zinc-300 ring-1 ring-white/10 transition hover:text-white hover:ring-white/25 sm:inline-block"
              >
                Conta
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="rounded-md px-3 py-1.5 text-sm text-zinc-300 ring-1 ring-white/10 transition hover:text-white hover:ring-white/25"
              >
                Sair
              </button>
            </div>
          ) : pathname.startsWith("/quiz") ||
            pathname.startsWith("/admin") ||
            pathname.startsWith("/conta") ? (
            <Link
              href="/login"
              className="rounded-md bg-placar px-4 py-2 text-sm font-semibold text-campo-950 transition hover:bg-[#ffc94d]"
            >
              Entrar
            </Link>
          ) : null}
          {walletRoute ? (
            <ConnectButton showBalance={{ smallScreen: false, largeScreen: true }} />
          ) : null}
        </div>
      </div>
    </header>
  );
}
