import type { Metadata } from "next";

export const metadata: Metadata = { title: "Admin booking servis" };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <main>{children}</main>;
}
