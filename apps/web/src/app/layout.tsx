import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "@/styles/globals.css";
import { NavigationMarker } from "@/components/layout/navigation-marker";
import { ServiceWorker } from "@/components/layout/sw-register";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { SimulationBanner } from "@/components/layout/simulation-banner";
import { ToastProvider } from "@/components/patterns/toast";
import { QueryProvider } from "@/data/query-provider";
import { ServicesProvider } from "@/services/provider";
import { THEME_COLORS, themeInitScript } from "@/lib/theme";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: { default: "Achados", template: "%s · Achados" },
  description: "O que vale a pena, encontra você.",
  applicationName: "Achados",
  appleWebApp: { capable: true, title: "Achados", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icons/favicon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }],
    apple: [{ url: "/icons/apple-touch-icon-180.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: THEME_COLORS.light,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={jakarta.variable} suppressHydrationWarning>
      <head>
        {/* define data-theme antes da primeira pintura (sem flash do tema errado) */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ServiceWorker>
        <ThemeProvider>
          <ServicesProvider>
            <QueryProvider>
              <ToastProvider>
                <SimulationBanner />
                <NavigationMarker />
                {children}
              </ToastProvider>
            </QueryProvider>
          </ServicesProvider>
        </ThemeProvider>
        </ServiceWorker>
      </body>
    </html>
  );
}
