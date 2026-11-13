import type { Metadata } from "next";

export const metadata: Metadata = { title: "Issue reports" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
