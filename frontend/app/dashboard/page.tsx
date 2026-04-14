import { auth } from "@/lib/auth";
import OverviewClient from "@/components/dashboard/OverviewClient";

export default async function DashboardPage() {
  const session = await auth();
  return <OverviewClient token={session?.user?.bizflowToken ?? ""} />;
}
