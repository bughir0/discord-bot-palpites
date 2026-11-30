"use client";

import { useCallback, useEffect, useState } from "react";

type Canal = { id: string; nome: string; categoria: string | null };
type Relampago = {
  id: number;
  pergunta: string;
  opcoes: string[];
  votos: number[];
  total: number;
  pontos: number;
  status: "aberto" | "fechado" | "resolvido" | "cancelado";
  resposta: number | null;
  fechaEm: string;
};
type Painel = {
  relampagos: Relampago[];
  economia: { entrou: number; saiu: number; emCirculacao: number; pessoasComSaldo: number; fontes: { fonte: string; entrou: number; saiu: number }[] };
  backups: { nome: string; bytes: number }[];
  ultimoBackup: string | null;
};

async function api<T>(caminho: string, corpo?: unknown): Promise<T> {
  const r = await fetch(`/bot-api/equipe/${caminho}`, {
    method: corpo === undefined ? "GET" : "POST",
    cache: "no-store",
    headers: corpo === undefined ? undefined : { "content-type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error("Sua sessão expirou. Entre de novo em /login.");
  if (!r.ok || j.ok === false) throw new Error(j.error ?? j.message ?? `O bot respondeu com erro ${r.status}.`);
  return j as T;
}

const fmt = (n: number) => n.toLocaleString("pt-BR");
const campo =
  "w-full rounded-lg bg-[#0A1C15] px-3 py-2.5 text-[#F2EFE6] ring-1 ring-white/[0.12] placeholder:text-[#8A9A90] focus:outline-none focus:ring-2 focus:ring-[#F7B731]";
const rotulo = "mb-1.5 block text-sm font-medium text-[#C0CAC3]";
const botao = "rounded-md bg-[#F7B731] px-4 py-2.5 text-sm font-semibold text-[#05110C] transition hover:bg-[#ffc94d] disabled:opacity-50";
const botaoLeve = "rounded-md px-3 py-1.5 text-sm text-[#C0CAC3] ring-1 ring-white/[0.15] transition hover:text-[#F2EFE6] hover:ring-white/35 disabled:opacity-50";

export function PainelEquipe() {
  const [canais, setCanais] = useState<Canal[]>([]);
  const [painel, setPainel] = useState<Painel | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const avisar = (tipo: "ok" | "erro", texto: string) => {
    setAviso({ tipo, texto });
    setTimeout(() => setAviso((a) => (a?.texto === texto ? null : a)), tipo === "erro" ? 7000 : 4000);
  };

  const recarregar = useCallback(async () => {
    try {
      setPainel(await api<Painel & { ok: true }>("painel"));
    } catch (e) {
      avisar("erro", (e as Error).message);
    }
  }, []);

  useEffect(() => {
    api<{ canais: Canal[] }>("canais")
      .then((r) => setCanais(r.canais))
      .catch((e) => avisar("erro", (e as Error).message));
    void recarregar();
    const t = setInterval(() => void recarregar(), 15000);
    return () => clearInterval(t);
  }, [recarregar]);

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <h1 className="font-[family-name:var(--fonte-titulo)] text-5xl font-black">Equipe</h1>
      <p className="mt-2 max-w-xl text-[#C0CAC3]">Solte um palpite relâmpago, publique um anúncio e acompanhe os pontos da comunidade sem abrir o Discord.</p>

      <div aria-live="polite" className="sticky top-20 z-20 mt-4 min-h-[1px]">
        {aviso ? (
          <p className={`rounded-lg px-4 py-3 text-sm font-medium ${aviso.tipo === "ok" ? "bg-[#163A2A] text-[#F2EFE6]" : "bg-[#4A1D1D] text-[#FFD9D9]"}`}>{aviso.texto}</p>
        ) : null}
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:items-start">
        <NovoRelampago canais={canais} avisar={avisar} aoCriar={recarregar} />
        <Anuncio canais={canais} avisar={avisar} />
      </div>

      <section className="mt-12">
        <h2 className="font-[family-name:var(--fonte-titulo)] text-3xl font-black">Relâmpagos recentes</h2>
        <p className="mt-1 text-sm text-[#8A9A90]">Quando a votação fecha, escolha a resposta certa: o bot paga quem acertou e avisa no canal.</p>
        <ul className="mt-5 space-y-3">
          {painel?.relampagos.length ? (
            painel.relampagos.map((r) => <ItemRelampago key={r.id} r={r} avisar={avisar} aoMudar={recarregar} />)
          ) : (
            <li className="rounded-2xl bg-[#0A1C15] p-6 text-sm text-[#C0CAC3] ring-1 ring-white/[0.08]">{painel ? "Nenhum relâmpago ainda." : "Carregando…"}</li>
          )}
        </ul>
      </section>

      {painel ? <Operacao p={painel} /> : null}
    </main>
  );
}

function SeletorCanal({ canais, valor, mudar, id }: { canais: Canal[]; valor: string; mudar: (v: string) => void; id: string }) {
  return (
    <select id={id} className={campo} value={valor} onChange={(e) => mudar(e.target.value)} required>
      <option value="">Escolha o canal</option>
      {canais.map((c) => (
        <option key={c.id} value={c.id}>
          {c.categoria ? `${c.categoria} / ` : ""}#{c.nome}
        </option>
      ))}
    </select>
  );
}

function NovoRelampago({ canais, avisar, aoCriar }: { canais: Canal[]; avisar: (t: "ok" | "erro", s: string) => void; aoCriar: () => void }) {
  const [canalId, setCanalId] = useState("");
  const [pergunta, setPergunta] = useState("");
  const [opcoes, setOpcoes] = useState(["Sim", "Não"]);
  const [minutos, setMinutos] = useState(2);
  const [pontos, setPontos] = useState(5);
  const [enviando, setEnviando] = useState(false);

  async function publicar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    try {
      await api("relampago", { canalId, pergunta, opcoes: opcoes.filter((o) => o.trim()), minutos, pontos });
      avisar("ok", "Relâmpago publicado no Discord.");
      setPergunta("");
      aoCriar();
    } catch (err) {
      avisar("erro", (err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={publicar} className="rounded-2xl bg-[#0A1C15] p-6 ring-1 ring-white/[0.08]">
      <h2 className="font-[family-name:var(--fonte-titulo)] text-3xl font-black">Palpite relâmpago</h2>
      <p className="mt-1 text-sm text-[#8A9A90]">Pergunta rápida com botões. Fecha sozinha no tempo escolhido.</p>
      <div className="mt-5 space-y-4">
        <div>
          <label htmlFor="rl-canal" className={rotulo}>Canal</label>
          <SeletorCanal id="rl-canal" canais={canais} valor={canalId} mudar={setCanalId} />
        </div>
        <div>
          <label htmlFor="rl-pergunta" className={rotulo}>Pergunta</label>
          <input id="rl-pergunta" className={campo} maxLength={200} required value={pergunta} onChange={(e) => setPergunta(e.target.value)} placeholder="Sai gol antes dos 30 minutos?" />
        </div>
        <fieldset>
          <legend className={rotulo}>Opções (2 a 5)</legend>
          <div className="space-y-2">
            {opcoes.map((o, i) => (
              <div key={i} className="flex gap-2">
                <input
                  aria-label={`Opção ${i + 1}`}
                  className={campo}
                  maxLength={80}
                  value={o}
                  onChange={(e) => setOpcoes(opcoes.map((x, k) => (k === i ? e.target.value : x)))}
                />
                {opcoes.length > 2 ? (
                  <button type="button" className={botaoLeve} onClick={() => setOpcoes(opcoes.filter((_, k) => k !== i))} aria-label={`Remover opção ${i + 1}`}>
                    Remover
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          {opcoes.length < 5 ? (
            <button type="button" className={`${botaoLeve} mt-2`} onClick={() => setOpcoes([...opcoes, ""])}>
              Adicionar opção
            </button>
          ) : null}
        </fieldset>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="rl-min" className={rotulo}>Minutos aberto</label>
            <input id="rl-min" type="number" min={1} max={60} className={campo} value={minutos} onChange={(e) => setMinutos(Number(e.target.value))} />
          </div>
          <div>
            <label htmlFor="rl-pts" className={rotulo}>Pontos para quem acertar</label>
            <input id="rl-pts" type="number" min={1} max={1000} className={campo} value={pontos} onChange={(e) => setPontos(Number(e.target.value))} />
          </div>
        </div>
        <button type="submit" className={botao} disabled={enviando || !canalId}>
          {enviando ? "Publicando…" : "Publicar relâmpago"}
        </button>
      </div>
    </form>
  );
}

function ItemRelampago({ r, avisar, aoMudar }: { r: Relampago; avisar: (t: "ok" | "erro", s: string) => void; aoMudar: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  async function resolver(resposta: number | "cancelar") {
    if (resposta === "cancelar" && !confirm("Cancelar este relâmpago? Ninguém ganha pontos.")) return;
    setOcupado(true);
    try {
      const x = await api<{ ganhadores: number }>(`relampago/${r.id}/resolver`, { resposta });
      avisar("ok", resposta === "cancelar" ? "Relâmpago cancelado." : `Resposta definida. ${x.ganhadores} ${x.ganhadores === 1 ? "pessoa ganhou" : "pessoas ganharam"} ${r.pontos} pts.`);
      aoMudar();
    } catch (e) {
      avisar("erro", (e as Error).message);
    } finally {
      setOcupado(false);
    }
  }
  const estado = { aberto: "Votação aberta", fechado: "Esperando a resposta certa", resolvido: "Resolvido", cancelado: "Cancelado" }[r.status];
  const podeResolver = r.status === "aberto" || r.status === "fechado";
  return (
    <li className="rounded-2xl bg-[#0A1C15] p-5 ring-1 ring-white/[0.08]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">{r.pergunta}</p>
        <span className={`text-xs ${r.status === "fechado" ? "font-semibold text-[#F7B731]" : "text-[#8A9A90]"}`}>
          {estado} · {r.total} {r.total === 1 ? "voto" : "votos"} · {r.pontos} pts
        </span>
      </div>
      <ul className="mt-3 space-y-1.5">
        {r.opcoes.map((o, i) => {
          const pct = r.total ? Math.round((r.votos[i] / r.total) * 100) : 0;
          const certa = r.status === "resolvido" && r.resposta === i;
          return (
            <li key={i} className="flex items-center gap-3 text-sm">
              <span className={`w-28 shrink-0 truncate ${certa ? "font-semibold text-[#F7B731]" : "text-[#C0CAC3]"}`}>
                {certa ? "✓ " : ""}
                {o}
              </span>
              <span className="h-2 flex-1 rounded-full bg-white/[0.06]">
                <span className="block h-full rounded-full bg-[#F7B731]/80" style={{ width: `${Math.max(pct ? 2 : 0, pct)}%` }} />
              </span>
              <span className="w-16 shrink-0 text-right tabular-nums text-[#C0CAC3]">
                {pct}% ({r.votos[i]})
              </span>
              {podeResolver ? (
                <button type="button" className={botaoLeve} disabled={ocupado} onClick={() => void resolver(i)}>
                  É a certa
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {podeResolver ? (
        <button type="button" className="mt-3 text-xs text-[#8A9A90] underline underline-offset-4 hover:text-[#F2EFE6]" disabled={ocupado} onClick={() => void resolver("cancelar")}>
          Cancelar relâmpago
        </button>
      ) : null}
    </li>
  );
}

function Anuncio({ canais, avisar }: { canais: Canal[]; avisar: (t: "ok" | "erro", s: string) => void }) {
  const [canalId, setCanalId] = useState("");
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [imagem, setImagem] = useState("");
  const [here, setHere] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function publicar(e: React.FormEvent) {
    e.preventDefault();
    const nome = canais.find((c) => c.id === canalId)?.nome ?? "canal";
    if (!confirm(`Publicar o anúncio em #${nome}${here ? " marcando @here" : ""}?`)) return;
    setEnviando(true);
    try {
      await api("anuncio", { canalId, titulo, texto, imagem: imagem || undefined, mencao: here ? "here" : "nenhuma" });
      avisar("ok", `Anúncio publicado em #${nome}.`);
      setTitulo("");
      setTexto("");
      setImagem("");
      setHere(false);
    } catch (err) {
      avisar("erro", (err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={publicar} className="rounded-2xl bg-[#0A1C15] p-6 ring-1 ring-white/[0.08]">
      <h2 className="font-[family-name:var(--fonte-titulo)] text-3xl font-black">Anúncio</h2>
      <p className="mt-1 text-sm text-[#8A9A90]">Sai como mensagem do bot, num cartão âmbar. Aceita a formatação do Discord (**negrito**, links).</p>
      <div className="mt-5 space-y-4">
        <div>
          <label htmlFor="an-canal" className={rotulo}>Canal</label>
          <SeletorCanal id="an-canal" canais={canais} valor={canalId} mudar={setCanalId} />
        </div>
        <div>
          <label htmlFor="an-titulo" className={rotulo}>Título (opcional)</label>
          <input id="an-titulo" className={campo} maxLength={200} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
        </div>
        <div>
          <label htmlFor="an-texto" className={rotulo}>Texto</label>
          <textarea id="an-texto" className={`${campo} min-h-36`} maxLength={3500} required value={texto} onChange={(e) => setTexto(e.target.value)} />
          <p className="mt-1 text-right text-xs text-[#8A9A90]">{texto.length}/3500</p>
        </div>
        <div>
          <label htmlFor="an-img" className={rotulo}>Imagem (link https terminando em .png, .jpg, .gif ou .webp; opcional)</label>
          <input id="an-img" type="url" className={campo} value={imagem} onChange={(e) => setImagem(e.target.value)} placeholder="https://..." />
        </div>
        <label className="flex items-center gap-2 text-sm text-[#C0CAC3]">
          <input type="checkbox" checked={here} onChange={(e) => setHere(e.target.checked)} className="h-4 w-4 accent-[#F7B731]" />
          Marcar @here (avisa quem está online)
        </label>
        <button type="submit" className={botao} disabled={enviando || !canalId || !texto.trim()}>
          {enviando ? "Publicando…" : "Publicar anúncio"}
        </button>
      </div>
    </form>
  );
}

function Operacao({ p }: { p: Painel }) {
  const e = p.economia;
  return (
    <section className="mt-12 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="rounded-2xl bg-[#0A1C15] p-6 ring-1 ring-white/[0.08]">
        <h2 className="font-[family-name:var(--fonte-titulo)] text-3xl font-black">Pontos nos últimos 7 dias</h2>
        <dl className="mt-5 grid grid-cols-3 gap-4">
          {[
            { r: "entraram", v: `+${fmt(e.entrou)}` },
            { r: "saíram", v: `−${fmt(e.saiu)}` },
            { r: `em circulação, com ${fmt(e.pessoasComSaldo)} pessoas`, v: fmt(e.emCirculacao) },
          ].map((x) => (
            <div key={x.r}>
              <dt className="sr-only">{x.r}</dt>
              <dd className="font-[family-name:var(--fonte-titulo)] text-3xl font-black tabular-nums">{x.v}</dd>
              <dd className="text-xs text-[#8A9A90]">{x.r}</dd>
            </div>
          ))}
        </dl>
        <ul className="mt-6 divide-y divide-white/[0.06] text-sm">
          {e.fontes.slice(0, 10).map((f) => (
            <li key={f.fonte} className="flex justify-between gap-4 py-2">
              <span className="text-[#C0CAC3]">{f.fonte}</span>
              <span className="tabular-nums">
                {f.entrou ? <span>+{fmt(f.entrou)}</span> : null}
                {f.entrou && f.saiu ? " / " : null}
                {f.saiu ? <span className="text-[#8A9A90]">−{fmt(f.saiu)}</span> : null}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-[#8A9A90]">No Discord: <code>/economia</code> e <code>/relatorio-mes</code>.</p>
      </div>
      <div className="rounded-2xl bg-[#0A1C15] p-6 ring-1 ring-white/[0.08]">
        <h2 className="font-[family-name:var(--fonte-titulo)] text-3xl font-black">Backups</h2>
        <p className="mt-1 text-sm text-[#8A9A90]">
          {p.ultimoBackup ? `Último: ${new Date(p.ultimoBackup).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.` : "Nenhum backup ainda."} Todo dia às 4h; ficam os 14 mais novos.
        </p>
        <ul className="mt-4 space-y-1.5 text-sm">
          {p.backups.map((b) => (
            <li key={b.nome} className="flex justify-between gap-3">
              <code className="truncate text-[#C0CAC3]">{b.nome}</code>
              <span className="shrink-0 tabular-nums text-[#8A9A90]">{(b.bytes / 1024 / 1024).toFixed(2)} MB</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-[#8A9A90]">Backup na hora: <code>/equipe backup</code> no Discord.</p>
      </div>
    </section>
  );
}
