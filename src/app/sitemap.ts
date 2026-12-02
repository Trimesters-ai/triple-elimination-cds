import type { MetadataRoute } from "next";

const PUBLIC_ROUTES = ["/", "/dashboard/triple-elimination", "/offline"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!configured) return [];

  const base = configured.replace(/\/$/, "");
  return PUBLIC_ROUTES.map((route) => ({
    url: new URL(route, `${base}/`).href,
  }));
}
