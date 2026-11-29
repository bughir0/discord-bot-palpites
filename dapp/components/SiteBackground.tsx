/** Fundo de todas as páginas: gramado à noite, faixas de corte e a luz do refletor. */
export function SiteBackground() {
  return (
    <div className="site-bg" aria-hidden="true">
      <div className="site-bg-base" />
      <div className="site-bg-refletor" />
      <div className="site-bg-vignette" />
    </div>
  );
}
