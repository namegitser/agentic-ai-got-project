import type { Metadata } from "next";
import { Cinzel, EB_Garamond } from "next/font/google";
import { Suspense } from "react";
import { Header } from "@/frontend/components/Header";
import "./globals.css";

// Cinzel for carved-stone headings, EB Garamond for the court record.
const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["400", "600"],
});

const garamond = EB_Garamond({
  variable: "--font-garamond",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "The Tribunal",
  description:
    "Four advocates argue, three judges rule alone. The verdicts are never merged.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${cinzel.variable} ${garamond.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Suspense fallback={null}>
          <Header />
        </Suspense>
        {children}
        <footer className="mt-auto border-t border-rule/60 px-6 py-5 text-center text-sm text-ash">
          <span className="smallcaps">The Tribunal</span> · a course project, Agentic Software
          Engineering, Plaksha University · characters from HBO&apos;s <em>Game of Thrones</em>,
          used for a classroom exercise
        </footer>
      </body>
    </html>
  );
}
