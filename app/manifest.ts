import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "RESET MATE", short_name: "RESET MATE", lang: "ko",
    description: "회사는 끝났으니까, 이제 당신의 시간.",
    start_url: "/", display: "standalone", background_color: "#182230", theme_color: "#182230",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
