"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createApiClient, CategoryWithStats } from "@/lib/api";
import { formatAmount } from "@/lib/utils";
import { Plus, Pencil, Trash2, X, Check } from "lucide-react";
import { toast } from "sonner";

interface Props { token: string; }

const PRESET_COLORS = [
  "#6366f1", "#10b981", "#f43f5e", "#f59e0b", "#3b82f6",
  "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16", "#f97316",
];

const PRESET_ICONS = ["tag", "shopping-cart", "briefcase", "truck", "users", "home", "zap", "package", "file-text", "trending-up"];

export default function CategoriesClient({ token }: Props) {
  const api = createApiClient(token);
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState<"INCOME" | "EXPENSE" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<{ name: string; color: string; icon: string }>({ name: "", color: "", icon: "" });
  const [newForm, setNewForm] = useState({ name: "", type: "EXPENSE" as "INCOME" | "EXPENSE", color: "#6366f1", icon: "tag" });
  const [deleteTarget, setDeleteTarget] = useState<CategoryWithStats | null>(null);
  const [reassignTo, setReassignTo] = useState("");

  const { data: categories, isLoading } = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.getCategories(),
  });

  const createMutation = useMutation({
    mutationFn: () => api.createCategory({ name: newForm.name, type: newForm.type, color: newForm.color, icon: newForm.icon }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      setShowAdd(null);
      setNewForm({ name: "", type: "EXPENSE", color: "#6366f1", icon: "tag" });
      toast.success("Category created.");
    },
    onError: () => toast.error("Failed to create category."),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: typeof editValues }) =>
      api.updateCategory(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      setEditingId(null);
      toast.success("Category updated.");
    },
    onError: () => toast.error("Failed to update."),
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, reassignTo }: { id: string; reassignTo?: string }) =>
      api.deleteCategory(id, reassignTo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      setDeleteTarget(null);
      setReassignTo("");
      toast.success("Category deleted.");
    },
    onError: () => toast.error("Failed to delete."),
  });

  const income = categories?.filter(c => c.type === "INCOME") ?? [];
  const expense = categories?.filter(c => c.type === "EXPENSE") ?? [];

  function startEdit(cat: CategoryWithStats) {
    setEditingId(cat.id);
    setEditValues({ name: cat.name, color: cat.color, icon: cat.icon });
  }

  function handleDelete(cat: CategoryWithStats) {
    if (cat.transactionCount > 0) {
      setDeleteTarget(cat);
    } else {
      deleteMutation.mutate({ id: cat.id });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Categories</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Organize your income and expenses</p>
      </div>

      {isLoading ? (
        <div className="grid lg:grid-cols-2 gap-6">
          {[0, 1].map(i => (
            <div key={i} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, j) => (
                  <div key={j} className="h-14 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Income Categories */}
          <CategoryColumn
            title="Income Categories"
            type="INCOME"
            categories={income}
            onAdd={() => { setShowAdd("INCOME"); setNewForm(f => ({ ...f, type: "INCOME" })); }}
            onEdit={startEdit}
            onDelete={handleDelete}
            editingId={editingId}
            editValues={editValues}
            setEditValues={setEditValues}
            onSaveEdit={(id) => updateMutation.mutate({ id, data: editValues })}
            onCancelEdit={() => setEditingId(null)}
          />

          {/* Expense Categories */}
          <CategoryColumn
            title="Expense Categories"
            type="EXPENSE"
            categories={expense}
            onAdd={() => { setShowAdd("EXPENSE"); setNewForm(f => ({ ...f, type: "EXPENSE" })); }}
            onEdit={startEdit}
            onDelete={handleDelete}
            editingId={editingId}
            editValues={editValues}
            setEditValues={setEditValues}
            onSaveEdit={(id) => updateMutation.mutate({ id, data: editValues })}
            onCancelEdit={() => setEditingId(null)}
          />
        </div>
      )}

      {/* Add Category Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                New {showAdd === "INCOME" ? "Income" : "Expense"} Category
              </h3>
              <button onClick={() => setShowAdd(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Name</label>
                <input
                  type="text"
                  value={newForm.name}
                  onChange={(e) => setNewForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Category name"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Color</label>
                <div className="flex gap-2 flex-wrap">
                  {PRESET_COLORS.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewForm(f => ({ ...f, color: c }))}
                      className={`w-8 h-8 rounded-full transition-transform ${newForm.color === c ? "scale-110 ring-2 ring-offset-2 ring-slate-400" : ""}`}
                      style={{ background: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setShowAdd(null)}
                  className="flex-1 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  onClick={() => createMutation.mutate()}
                  disabled={!newForm.name.trim() || createMutation.isPending}
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white rounded-xl text-sm font-semibold transition-colors"
                >
                  {createMutation.isPending ? "Creating..." : "Create"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete with reassignment modal */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-2">Delete &ldquo;{deleteTarget.name}&rdquo;?</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
              This category has {deleteTarget.transactionCount} transactions. Choose a category to reassign them to:
            </p>
            <select
              value={reassignTo}
              onChange={(e) => setReassignTo(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white mb-4"
            >
              <option value="">Select category</option>
              {categories?.filter(c => c.id !== deleteTarget.id && c.type === deleteTarget.type).map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-400">
                Cancel
              </button>
              <button
                disabled={!reassignTo || deleteMutation.isPending}
                onClick={() => deleteMutation.mutate({ id: deleteTarget.id, reassignTo })}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:bg-rose-300 text-white rounded-xl text-sm font-semibold"
              >
                Delete & Reassign
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CategoryColumn({
  title, type, categories, onAdd, onEdit, onDelete,
  editingId, editValues, setEditValues, onSaveEdit, onCancelEdit,
}: {
  title: string;
  type: "INCOME" | "EXPENSE";
  categories: CategoryWithStats[];
  onAdd: () => void;
  onEdit: (c: CategoryWithStats) => void;
  onDelete: (c: CategoryWithStats) => void;
  editingId: string | null;
  editValues: { name: string; color: string; icon: string };
  setEditValues: (v: { name: string; color: string; icon: string }) => void;
  onSaveEdit: (id: string) => void;
  onCancelEdit: () => void;
}) {
  const accentColor = type === "INCOME" ? "text-emerald-600" : "text-rose-500";
  const addBtnClass = type === "INCOME"
    ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800"
    : "bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/30 border-rose-200 dark:border-rose-800";

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className={`text-sm font-semibold ${accentColor}`}>{title}</h3>
        <button
          onClick={onAdd}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${addBtnClass}`}
        >
          <Plus className="w-3.5 h-3.5" />
          Add
        </button>
      </div>

      {categories.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-8">No categories yet</p>
      ) : (
        <div className="space-y-2">
          {categories.map((cat) => {
            const isEditing = editingId === cat.id;
            return (
              <div key={cat.id} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 transition-colors group">
                {/* Color swatch */}
                <div
                  className="w-8 h-8 rounded-lg shrink-0"
                  style={{ background: isEditing ? editValues.color : cat.color }}
                />

                {/* Content */}
                <div className="flex-1 min-w-0">
                  {isEditing ? (
                    <input
                      type="text"
                      value={editValues.name}
                      onChange={(e) => setEditValues({ ...editValues, name: e.target.value })}
                      className="w-full text-sm font-medium border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-0.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      autoFocus
                    />
                  ) : (
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{cat.name}</p>
                  )}
                  <p className="text-xs text-slate-400 font-mono tabular-nums">
                    {cat.transactionCount} tx · {formatAmount(cat.totalAmount)}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0">
                  {isEditing ? (
                    <>
                      <button onClick={() => onSaveEdit(cat.id)} className="w-7 h-7 flex items-center justify-center text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg">
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={onCancelEdit} className="w-7 h-7 flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => onEdit(cat)}
                        className="w-7 h-7 flex items-center justify-center text-slate-300 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDelete(cat)}
                        className="w-7 h-7 flex items-center justify-center text-slate-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
