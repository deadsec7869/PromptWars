import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fraud Shield - AI-Powered Scam Detection for India",
  description: "Instantly analyze suspicious messages, screenshots, and voice notes for fraud. Powered by Gemini 2.5 Flash. Includes Indian cybercrime reporting (1930, Chakshu).",
  keywords: ["fraud detection", "scam detection", "cybersecurity", "India", "UPI fraud", "OTP scam", "Gemini AI"],
  authors: [{ name: "PromptWars x Quad Hackathon" }],
  openGraph: {
    title: "Fraud Shield - AI-Powered Scam Detection",
    description: "Analyze suspicious messages, screenshots, and voice notes instantly. Built for Indian users.",
    type: "website",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "Fraud Shield",
    description: "AI-powered fraud detection for Indian users",
  },
  robots: "index, follow",
};

export const viewport: Viewport = {
  themeColor: "#2563eb",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-IN" className="scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 antialiased">
        {children}
      </body>
    </html>
  );
}