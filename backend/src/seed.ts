import prisma from "./prisma";

const DEFAULT_INCOME_CATEGORIES = [
  { name: "Sotuv / Sales", color: "#10b981", icon: "shopping-cart" },
  { name: "Xizmatlar / Services", color: "#6366f1", icon: "briefcase" },
  { name: "Investitsiya / Investment", color: "#f59e0b", icon: "trending-up" },
  { name: "Qarz qaytarish / Loan Received", color: "#3b82f6", icon: "arrow-down-circle" },
  { name: "Boshqa / Other Income", color: "#8b5cf6", icon: "plus-circle" },
];

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: "Logistika / Logistics", color: "#f97316", icon: "truck" },
  { name: "Ish haqi / Salaries", color: "#ef4444", icon: "users" },
  { name: "Ijara / Rent", color: "#ec4899", icon: "home" },
  { name: "Kommunal / Utilities", color: "#06b6d4", icon: "zap" },
  { name: "Marketing", color: "#84cc16", icon: "megaphone" },
  { name: "Xom ashyo / Raw Materials", color: "#a16207", icon: "package" },
  { name: "Soliq / Taxes", color: "#64748b", icon: "file-text" },
  { name: "Boshqa / Other Expense", color: "#475569", icon: "minus-circle" },
];

export async function seedDefaultCategories(companyId: string) {
  const income = await Promise.all(
    DEFAULT_INCOME_CATEGORIES.map((c, i) =>
      prisma.category.create({
        data: { ...c, companyId, type: "INCOME", isDefault: true, order: i },
      })
    )
  );

  const expense = await Promise.all(
    DEFAULT_EXPENSE_CATEGORIES.map((c, i) =>
      prisma.category.create({
        data: { ...c, companyId, type: "EXPENSE", isDefault: true, order: i },
      })
    )
  );

  return { income, expense };
}

async function main() {
  console.log("Seed complete (run per-company seeding on company creation)");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
