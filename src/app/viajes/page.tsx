import type { Metadata } from "next";
import ClickerApp from "@/components/clicker-app";

export const metadata: Metadata = {
  title: "Encontrá tu ruta",
};

export default function TripsPage() {
  return <ClickerApp initialView="rides" />;
}
