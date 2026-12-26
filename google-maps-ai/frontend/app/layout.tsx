import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { TripSelectionProvider } from "@/context/TripSelectionContext";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Google Maps AI — Intelligent Road Trip Planner & India Tourism Explorer",
  description:
    "Explore all 28 Indian States & 8 Union Territories and plan personalized road trips with Google ADK agents, Google Maps, and smart budgets.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans min-h-screen flex flex-col bg-[#F8F7F2] text-[#172B3A]">
        <AuthProvider>
          <TripSelectionProvider>
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
          </TripSelectionProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
