import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Triple Elimination CDS",
    short_name: "Triple Elimination",
    description:
      "Offline decision support for HIV, syphilis, and hepatitis B in pregnancy. This app does not prescribe.",
    start_url: "/dashboard/triple-elimination",
    scope: "/",
    display: "standalone",
    background_color: "white",
    theme_color: "white",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
