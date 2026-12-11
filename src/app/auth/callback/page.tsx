import type { Metadata } from "next";
import AccountCallback from "@/components/account-callback";
import AccountFrame from "@/components/account-frame";

export const metadata: Metadata = {
  title: "Confirmar acceso",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function CallbackPage() {
  return <AccountFrame><AccountCallback /></AccountFrame>;
}
