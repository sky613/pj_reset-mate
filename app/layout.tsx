import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "RESET MATE",
  description: "회사는 끝났으니까, 이제 당신의 시간.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#182230" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="ko"><body>{children}</body></html>;
}
