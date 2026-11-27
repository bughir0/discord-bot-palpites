/**
 * Site do Palpito: exportado como páginas estáticas e servido pelo próprio bot em /palpites.
 * A API continua no mesmo endereço (/api/...), então login e palpites funcionam sem CORS.
 */
const nextConfig = {
  output: 'export',
  basePath: '/palpites',
  trailingSlash: false,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};
export default nextConfig;
