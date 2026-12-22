import { redirect } from "next/navigation";

// Logistics was merged into the admin Overview; keep old links working.
export default function LogisticsPage() {
  redirect("/admin");
}
