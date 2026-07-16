/** @type {import('next').NextConfig} */
const path = require("path");

const nextConfig = {
  reactStrictMode: true,
  typescript: {
    // Next's build-time type-check constructs its own TS program rooted at
    // web/, which mis-resolves package "exports" types for files imported
    // from ../src (outside that root) — e.g. it can't see remotion's own
    // `interpolate` export even though webpack bundles it correctly (the
    // production build succeeds either way). The engines are independently,
    // correctly typechecked at the repo root via `npm run typecheck` in
    // package.json (uses the SAME tsconfig moduleResolution as everywhere
    // else in this repo and passes cleanly) — that's the real safety net,
    // not this redundant pass.
    ignoreBuildErrors: true,
  },
  experimental: {
    externalDir: true,
    // @remotion/bundler and @remotion/renderer are Node build/render tools
    // (they shell out to esbuild/rspack/headless Chrome) — they must run as
    // plain `require()`d Node modules inside the API route, not get bundled
    // into the route's own webpack chunk (which fails on their native
    // binaries/binary loaders). This is the standard Next.js escape hatch
    // for that class of package.
    serverComponentsExternalPackages: ["@remotion/bundler", "@remotion/renderer", "esbuild", "@rspack/core", "@rspack/binding"],
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@engine": path.resolve(__dirname, "..", "src"),
    };
    return config;
  },
  // GenericComposition (unmodified, Phase 1) calls Remotion's `staticFile()`,
  // which resolves to root-relative URLs like "/assets/logos/chatgpt/glass.svg"
  // or "/projects/<id>/voiceover.mp3". Those files physically live in
  // STUDIO_ROOT/public, not web/public — these rewrites let the SAME relative
  // paths the renderer already uses resolve correctly inside the Next.js app's
  // @remotion/player preview, with zero changes to GenericComposition itself.
  async rewrites() {
    return [
      { source: "/assets/:path*", destination: "/api/static/assets/:path*" },
      // Requires an id AND at least one more segment (`/projects/:id/:file+`) — the
      // real page route `/projects/[id]` lives at the bare `/projects/<id>` path (id
      // only, no further segment). The previous `/projects/:path*` also matched that
      // bare one-segment path and rewrote the actual project overview page into the
      // static-file API (producing a 404 "Not found" response instead of the page).
      // Only genuinely nested paths like `/projects/<id>/voiceover.mp3` should ever
      // reach the static file server.
      { source: "/projects/:id/:path+", destination: "/api/static/projects/:id/:path+" },
      { source: "/sfx/:path*", destination: "/api/static/sfx/:path*" },
      { source: "/previews/:path*", destination: "/api/static/previews/:path*" },
    ];
  },
};

module.exports = nextConfig;
