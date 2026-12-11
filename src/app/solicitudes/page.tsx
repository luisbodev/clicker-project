import type { Metadata } from "next";
import ClickerApp from "@/components/clicker-app";

export const metadata: Metadata = {
  title: "Mis solicitudes",
};

export default function RequestsPage() {
  return <ClickerApp initialView="requests" />;
}
