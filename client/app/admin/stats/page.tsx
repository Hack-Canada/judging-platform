import { redirect } from "next/navigation";

// Stats were merged into the admin Overview (numbers up top, charts under
// "More stats"); keep old links working.
export default function StatsPage() {
  redirect("/admin");
}
