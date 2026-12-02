import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const instrument = localFont({
  variable: "--font-instrument",
  display: "swap",
  src: [
    { path: "./fonts/instrument-serif-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/instrument-serif-400-italic.woff2", weight: "400", style: "italic" },
  ],
});

const boldonse = localFont({
  variable: "--font-boldonse",
  display: "swap",
  src: [{ path: "./fonts/boldonse-400-normal.woff2", weight: "400", style: "normal" }],
});

const micro = localFont({
  variable: "--font-micro",
  display: "swap",
  src: [{ path: "./fonts/micro5-400-normal.woff2", weight: "400", style: "normal" }],
});

const abeezee = localFont({
  variable: "--font-abeezee",
  display: "swap",
  src: [
    { path: "./fonts/abeezee-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/abeezee-400-italic.woff2", weight: "400", style: "italic" },
  ],
});

const caveat = localFont({
  variable: "--font-caveat",
  display: "swap",
  src: [{ path: "./fonts/caveat-variable.woff2", weight: "400 700", style: "normal" }],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "Lucky Sain — xaveirr · Multidisciplinary Creator",
  description:
    "Designer, video editor and vibe coder. The interactive portfolio of Lucky Sain (xaveirr).",
  openGraph: {
    title: "Lucky Sain — Multidisciplinary Creator",
    description: "Designer · video editor · vibe coder. December is here. 2027 will be crazy.",
    images: ["/images/lucky-portrait.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#5e00ff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${instrument.variable} ${boldonse.variable} ${micro.variable} ${abeezee.variable} ${caveat.variable} antialiased`}
    >
      <body>{children}</body>
    </html>
  );
}
