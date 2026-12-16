import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "YouTube Tech Digest — AI & Developer Video Summaries",
  description:
    "Automated tech digest turning the latest AI models, AI coding tools, MCP servers, and dev tooling YouTube videos into clear, easy-to-read summaries.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#F4F4F4] text-[#111111] selection:bg-[#0078D7] selection:text-white">
        {children}
      </body>
    </html>
  );
}
