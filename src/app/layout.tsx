import type { Metadata } from "next";
import React from "react";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";

// Use Inter font with fallback to system fonts
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
  fallback: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
});

export const metadata: Metadata = {
  title: "VFD Solutions Documentation Platform",
  description:
    "AI-powered Documentation & Troubleshooting Platform for Electricians",
  icons: {
    icon: [
      { url: "/vfd_favicon.png", sizes: "any" },
      { url: "/vfd_favicon.png", sizes: "32x32", type: "image/png" },
      { url: "/vfd.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      { url: "/vfd.png", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/manifest.json",
};

// Use React.memo to prevent unnecessary re-renders of the layout
function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html suppressHydrationWarning>
      <head>
        {/* Add preconnect for Supabase to speed up API calls */}
        <link
          rel="preconnect"
          href={process.env.NEXT_PUBLIC_SUPABASE_URL || ""}
        />
      </head>
      <body
        className={`${inter.variable} font-sans antialiased`}
      >
        <ThemeProvider>
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

export default React.memo(RootLayout);
