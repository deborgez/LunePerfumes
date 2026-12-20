import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // O catálogo público é o app lune-catalogo, publicado à parte. Links antigos vão para lá.
  async redirects() {
    return [{ source: '/catalogo/:path*', destination: 'https://catalogoluneperfumes.vercel.app/', permanent: false }];
  },
};

export default nextConfig;
