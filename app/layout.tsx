import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Let's Chat: talk with people from everywhere",
  description: "Meet and chat with AI personas from around the world.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
