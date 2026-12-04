import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Leafbound · Your next good book",
  description:
    "Discover your next book with a companion that learns your taste. Build your shelf, compare formats, and find your next great read.",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
