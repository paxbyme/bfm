import { auth } from "@/lib/auth";
import SettingsClient from "@/components/settings/SettingsClient";

export default async function SettingsPage() {
  const session = await auth();
  return <SettingsClient token={session?.user?.bizflowToken ?? ""} userId={session?.user?.userId ?? ""} />;
}
