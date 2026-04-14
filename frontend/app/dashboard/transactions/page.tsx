import { auth } from "@/lib/auth";
import TransactionsClient from "@/components/transactions/TransactionsClient";

export default async function TransactionsPage() {
  const session = await auth();
  return <TransactionsClient token={session?.user?.bizflowToken ?? ""} />;
}
