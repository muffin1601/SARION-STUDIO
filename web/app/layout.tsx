import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { PrimarySidebar } from "@/components/shell/PrimarySidebar/PrimarySidebar";

export const metadata: Metadata = {
  title: "SARION Studio",
  description: "Generate a professional YouTube Short in minutes.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-background bg-mesh bg-fixed min-h-screen">
        <Providers>
          <div className="flex">
            <PrimarySidebar />
            <main className="flex-1 min-w-0">{children}</main>
          </div>
        </Providers>
      </body>
    </html>
  );
}
