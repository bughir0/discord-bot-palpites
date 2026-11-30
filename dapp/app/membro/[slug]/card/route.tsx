import { ImageResponse } from "next/og";
import { carregarMembro } from "@/lib/comunidade";

/* Imagem 1200x630 do perfil (para baixar e postar, e prévia do link nas redes). */

export const runtime = "edge";
export const revalidate = 300;

/** Fonte do Google em TTF (o gerador de imagem não lê woff2). Sem rede, cai na fonte padrão. */
async function fonteGoogle(familia: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${familia}`, { signal: AbortSignal.timeout(4000) })).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    return await (await fetch(url, { signal: AbortSignal.timeout(4000) })).arrayBuffer();
  } catch {
    return null;
  }
}

const fmt = (n: number) => n.toLocaleString("pt-BR");

export async function GET(req: Request, { params }: { params: { slug: string } }) {
  const retro = new URL(req.url).searchParams.get("tipo") === "retro";
  const m = await carregarMembro(params.slug);
  if (!m) return new Response("Perfil não encontrado", { status: 404 });
  const t = m.metricas;
  const ganhas = m.conquistas.filter((c) => c.obtida);
  const x = m.retrospectivaCompleta;
  const comRetro = retro && x && !x.vazio;
  const moldura = m.visuais?.moldura?.cor ?? "#F7B731";
  const casas = comRetro
    ? [
        { v: fmt(x.pontos ?? 0), r: "pontos em palpites" },
        { v: fmt(x.exatos ?? 0), r: x.exatos === 1 ? "placar exato" : "placares exatos" },
        { v: `${x.aproveitamento ?? 0}%`, r: "resultados certos" },
        { v: x.melhorRodada ? fmt(x.melhorRodada.pontos) : "-", r: x.melhorRodada ? `pts na ${x.melhorRodada.numero}ª rodada` : "melhor rodada" },
      ]
    : [
        { v: fmt(t.saldo), r: "pontos" },
        { v: fmt(t.exatos), r: t.exatos === 1 ? "placar exato" : "placares exatos" },
        { v: fmt(t.eventos), r: t.eventos === 1 ? "evento" : "eventos" },
        { v: `${ganhas.length}/${m.conquistas.length}`, r: "conquistas" },
      ];
  const subtitulo = comRetro
    ? `Retrospectiva${x.temporada ? ` da temporada ${x.temporada}` : ""}${x.placarFavorito ? ` · placar favorito ${x.placarFavorito.placar}` : ""}`
    : (m.visuais?.titulo ? `${m.visuais.titulo} · ` : "") +
      (t.posicao ? `${t.posicao}º no ranking da comunidade` : "na comunidade do Palpito") +
      (t.sequencia > 1 ? ` · ${t.sequencia} dias seguidos` : "");
  const [fonte, fonteTexto] = await Promise.all([fonteGoogle("Big+Shoulders+Display:wght@900"), fonteGoogle("Instrument+Sans:wght@500")]);
  const titulo = fonte ? "Titulo" : undefined;
  const avatar = m.pessoa.avatar ? m.pessoa.avatar.replace(/size=\d+/, "size=256") : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "radial-gradient(ellipse at 30% 0%, #163A2A 0%, #0A1C15 45%, #05110C 100%)",
          color: "#F2EFE6",
          fontFamily: fonteTexto ? "Texto" : undefined,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} width={148} height={148} style={{ borderRadius: 999, border: `6px solid ${moldura}` }} alt="" />
          ) : (
            <div
              style={{
                width: 148,
                height: 148,
                borderRadius: 999,
                background: "#122C21",
                border: `6px solid ${moldura}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 72,
                fontFamily: titulo,
              }}
            >
              {m.pessoa.nome.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: m.pessoa.nome.length > 14 ? 76 : 96, fontWeight: 900, lineHeight: 1, fontFamily: titulo }}>{m.pessoa.nome}</div>
            <div style={{ marginTop: 12, fontSize: 30, color: "#C0CAC3" }}>
              {subtitulo}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 20 }}>
          {casas.map((c, i) => (
            <div
              key={c.r}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                padding: "26px 28px",
                borderRadius: 20,
                background: "rgba(0,0,0,0.45)",
                border: "2px solid rgba(255,255,255,0.08)",
              }}
            >
              <div style={{ fontSize: 64, fontWeight: 900, lineHeight: 1, color: i === 0 ? "#F7B731" : "#F2EFE6", fontFamily: titulo }}>{c.v}</div>
              <div style={{ marginTop: 10, fontSize: 24, color: "#8A9A90" }}>{c.r}</div>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 10, fontSize: 40 }}>{ganhas.slice(0, 12).map((c) => <span key={c.id}>{c.emoji}</span>)}</div>
          <div style={{ fontSize: 44, fontWeight: 900, color: "#F7B731", fontFamily: titulo }}>palpito</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      emoji: "twemoji",
      fonts: [
        ...(fonteTexto ? [{ name: "Texto", data: fonteTexto, weight: 500 as const, style: "normal" as const }] : []),
        ...(fonte ? [{ name: "Titulo", data: fonte, weight: 900 as const, style: "normal" as const }] : []),
      ],
      headers: { "cache-control": "public, max-age=300, s-maxage=300" },
    },
  );
}
