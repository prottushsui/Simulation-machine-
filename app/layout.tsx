import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Climate Scenario Simulator", description: "Interactive geographic environmental scenario laboratory." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
