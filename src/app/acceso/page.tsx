import type { Metadata } from "next";
import AccountFrame from "@/components/account-frame";
import AccountPanel from "@/components/account-panel";

export const metadata: Metadata = { title: "Acceso" };

export default function AccessPage() {
  return <AccountFrame><AccountPanel /></AccountFrame>;
}
