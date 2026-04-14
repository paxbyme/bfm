import { auth } from "@/lib/auth";
import AnalyticsClient from "@/components/analytics/AnalyticsClient";

export default async function AnalyticsPage() {
  const session = await auth();
  return <AnalyticsClient token={session?.user?.bizflowToken ?? ""} />;
}
