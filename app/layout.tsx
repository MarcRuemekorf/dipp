import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Dipp", template: "%s · Dipp" },
  description: "Wishlists that watch prices for you.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body>
        {children}
        <Toaster position="bottom-center" />
      </body>
    </html>
  );
}
