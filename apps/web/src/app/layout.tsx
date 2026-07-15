import type { Metadata } from "next";
// Removed next/font/google to fix Turbopack build issues

import "./globals.css";

import { ReactQueryProvider } from "@/components/providers/query-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";

export const metadata: Metadata = {
  title: "Vora: The AI Assistant",
  description: "An enterprise-grade AI assistant",
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className="h-full antialiased"
    >
      <body className="antialiased h-screen overflow-hidden font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          storageKey="ai-chatbot-theme"
          enableSystem
          disableTransitionOnChange
        >
          <ReactQueryProvider>
            {children}
          </ReactQueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
