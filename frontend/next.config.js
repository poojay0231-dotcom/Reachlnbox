/** @type {import('next').NextConfig} */
const isGitHubPages = process.env.GITHUB_ACTIONS === "true";
const repositoryName = (process.env.GITHUB_REPOSITORY || "").split("/")[1] || "";
const basePath = isGitHubPages ? `/${repositoryName}` : "";

const nextConfig = {
  reactStrictMode: true,
  ...(isGitHubPages
    ? {
        output: "export",
        basePath,
        assetPrefix: `${basePath}/`,
        trailingSlash: true,
      }
    : {
        async rewrites() {
          if (process.env.NODE_ENV !== "production") {
            return [
              {
                source: "/api/:path*",
                destination: "http://localhost:3001/api/:path*",
              },
              {
                source: "/auth/:path*",
                destination: "http://localhost:3001/auth/:path*",
              },
            ];
          }
          return [];
        },
      }),
};

module.exports = nextConfig;
