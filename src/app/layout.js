import { Poppins } from "next/font/google";
import "./globals.css";
import AuthProvider from "@/components/auth/authProvider";
import { Toaster } from "react-hot-toast";
import Head from "next/head";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata = {
  title: "POS System",
  description: "Powerful Restaurant POS system",
  manifest: "/manifest.json",
  icons: {
    icon: "icon512_maskable.png",
    shortcut: "icon512_maskable.png",
    apple: "icon512_maskable.png",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <Head>
        <meta name="theme-color" content="#F0B949" />
      </Head>
      <body className={`${poppins.variable} antialiased`}>
        <AuthProvider>{children}</AuthProvider>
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
      </body>
    </html>
  );
}
