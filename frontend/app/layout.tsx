import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "react-hot-toast";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "RetinaSense — AI Diabetic Retinopathy Detection",
  description: "AI-powered platform for diabetic retinopathy screening and patient care",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.className} style={{ background: "var(--bg-primary)", color: "var(--text-primary)", minHeight: "100vh" }}>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: "#ffffff",
              color: "#0f1623",
              border: "1px solid #e4e7ec",
              borderRadius: "10px",
              fontSize: "13px",
              boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
            },
            success: { iconTheme: { primary: "#16a34a", secondary: "#fff" } },
            error:   { iconTheme: { primary: "#dc2626", secondary: "#fff" } },
          }}
        />
        {children}
      </body>
    </html>
  );
}
