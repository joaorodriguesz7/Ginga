import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { AppShell } from "@/components/shell/AppShell";
import { isDesignLabEnabled } from "@/lib/env";
import { AppProviders } from "./providers";
import { restoreTheme } from "@/lib/theme";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "GINGA — Da várzea à prancheta",
    template: "%s — GINGA",
  },
  description:
    "Da várzea à prancheta: inteligência para quem vive o jogo. Plataforma brasileira de tecnologia esportiva para Competições amadoras, análise tática no Vision e estudo 2D no Playbook.",
  applicationName: "GINGA",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "GINGA",
    title: "GINGA — Da várzea à prancheta",
    description:
      "Inteligência para quem vive o jogo: Competições amadoras, análise tática assistida no Vision e biblioteca 2D no Playbook.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const showDesignLabLink = isDesignLabEnabled();

  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: restoreTheme }} />
        {/* Satoshi servida via CDN oficial Fontshare conforme ITF Free Font License (sem redistribuição de arquivos no Git) */}
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&display=swap"
        />
      </head>
      <body>
        <AppProviders>
          <AppShell showDesignLabLink={showDesignLabLink}>{children}</AppShell>
        </AppProviders>
      </body>
    </html>
  );
}
