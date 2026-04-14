import { auth } from "@/lib/auth";
import CategoriesClient from "@/components/categories/CategoriesClient";

export default async function CategoriesPage() {
  const session = await auth();
  return <CategoriesClient token={session?.user?.bizflowToken ?? ""} />;
}
