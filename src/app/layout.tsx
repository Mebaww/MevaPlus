import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import AuthProvider from "@/components/auth/authProvider";
import { Toaster } from "react-hot-toast";
import { ThemeProvider } from "@/components/ThemeProvider";
import ThemeMetaUpdater from "@/components/Theme-Updater";
import SocketDebugPanel from "@/components/shared/SocketDebugPanel";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MevaPlus — Restaurant POS",
  description:
    "Tables, orders, kitchen tickets, payments, and reporting in one restaurant system.",
  manifest: "/manifest.json",
  icons: {
    icon: "icon512_maskable.png",
    shortcut: "icon512_maskable.png",
    apple: "icon512_maskable.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${poppins.variable} antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem={true}
          disableTransitionOnChange
        >
          <AuthProvider>{children}</AuthProvider>
          <ThemeMetaUpdater />
        </ThemeProvider>

        <Toaster
          position="bottom-center"
          toastOptions={{
            duration: 4000,
            style: {
              fontWeight: "600",
              borderRadius: "8px",
              background: "#03513e",
              color: "#F0B949",
            },
            success: {
              iconTheme: {
                primary: "#F0B949",
                secondary: "#03513e",
              },
            },
            error: {
              iconTheme: {
                primary: "#dc2626",
                secondary: "#fff",
              },
            },
          }}
        />
        <SocketDebugPanel />
      </body>
    </html>
  );
}
