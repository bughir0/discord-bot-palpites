import type { MetadataRoute } from "next";

/* Faz o site virar app no celular ("Adicionar à tela inicial") e abre direto nos palpites. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Palpito",
    short_name: "Palpito",
    description: "Palpites do Brasileirão da comunidade.",
    start_url: "/palpites",
    scope: "/",
    display: "standalone",
    background_color: "#05110C",
    theme_color: "#05110C",
    lang: "pt-BR",
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Palpitar", url: "/palpites" },
      { name: "Rodada ao vivo", url: "/rodada" },
      { name: "Divisões", url: "/divisoes" },
    ],
  };
}
