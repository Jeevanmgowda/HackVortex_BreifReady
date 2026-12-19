import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { THEME_SCRIPT } from "@/lib/settings";
import Splash, { SPLASH_SCRIPT } from "./Splash";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const grotesk = Space_Grotesk({ variable: "--font-grotesk", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "BriefReady",
  description: "Turn a vague client message into a checked brief and the questions to send back.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme is set by THEME_SCRIPT before paint; React must not warn that it differs from the server's "dark".
    <html lang="en" data-theme="dark" suppressHydrationWarning className={`${inter.variable} ${grotesk.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + SPLASH_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <Splash />
        {children}
      </body>
    </html>
  );
}
