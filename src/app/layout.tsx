import type { Metadata, Viewport } from "next";
import { EB_Garamond } from "next/font/google";
import { theme, themeCssVariables } from "@/config/theme";
import "./globals.css";

// EB Garamond ships a Greek subset, so π renders in the typeface itself.
const serif = EB_Garamond({
  subsets: ["latin", "greek"],
  variable: "--font-eb-garamond",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PI — Infinite Bloom",
  description: "An interactive mathematical art experience built around π.",
};

export const viewport: Viewport = {
  themeColor: theme.colors.background,
  colorScheme: "dark",
  // Lets the page reach the screen edges; the caption respects safe areas.
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={serif.variable} style={themeCssVariables as React.CSSProperties}>
      <body>{children}</body>
    </html>
  );
}
