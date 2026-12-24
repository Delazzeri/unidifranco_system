import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dashboard" };

export default function Page() {
  return <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>;
}
