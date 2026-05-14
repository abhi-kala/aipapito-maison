import type { Metadata } from "next";
import "./globals.css";
import { SdkBootstrap } from "@/components/SdkBootstrap";

export const metadata: Metadata = {
  title: "Maison · aipapito",
  description: "Editorial campaign studio for aipapito members.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SdkBootstrap />
        {children}
      </body>
    </html>
  );
}
