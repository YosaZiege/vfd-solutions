"use client";

import { useState, useEffect, Fragment } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import DashboardContainer from "@/app/components/DashboardContainer";
import { useCategories, Category } from "@/lib/hooks/useCategories";
import {
  TagIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
  FunnelIcon,
  XMarkIcon,
  ArrowPathIcon,
} from "@heroicons/react/24/outline";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Database } from "@/types/supabase";

// Category type is imported from useCategories hook

// Define category schema for validation
const categorySchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must not exceed 100 characters"),
  type: z.enum(["manufacturer", "equipment_type", "error_severity"]),
});

type CategoryFormData = z.infer<typeof categorySchema>;

export default function CategoriesManagement() {
  const router = useRouter();
  const { user, profile, isAdmin } = useAuth();
  const {
    categories,
    isLoading,
    isError,
    errorMessage: fetchErrorMessage,
    mutate,
  } = useCategories();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(
    null
  );
  const [showFormModal, setShowFormModal] = useState(false);
  const [categoryTypeFilter, setCategoryTypeFilter] = useState<string | null>(
    null
  );

  // Initialize form
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
    setValue,
  } = useForm<CategoryFormData>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      type: "equipment_type",
    },
  });

  // DashboardContainer handles admin-only access control

  // Set error message from SWR hook if any
  useEffect(() => {
    if (isError && fetchErrorMessage) {
      setErrorMessage(fetchErrorMessage);
    } else {
      setErrorMessage("");
    }
  });

  // Set form values when editing a category
  useEffect(() => {
    if (editingCategory) {
      setValue("name", editingCategory.name);
      setValue(
        "type",
        editingCategory.type as
          | "manufacturer"
          | "equipment_type"
          | "error_severity"
      );
    } else {
      reset({
        name: "",
        type: "equipment_type",
      });
    }
  }, [editingCategory, setValue, reset]);

  const onSubmit = async (data: CategoryFormData) => {
    if (!isAdmin) return;

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      if (editingCategory) {
        // Update existing category
        const updateData: Database["public"]["Tables"]["categories"]["Update"] =
          {
            name: data.name,
            type: data.type,
          };

        // Type assertion for Supabase client to resolve typing issues
        const typedClient = supabase as unknown as {
          from: (table: string) => {
            update: (data: Record<string, unknown>) => {
              eq: (
                column: string,
                value: string
              ) => Promise<{ error: unknown }>;
            };
          };
        };
        const { error } = await typedClient
          .from("categories")
          .update(updateData)
          .eq("id", editingCategory.id);

        if (error) throw error;

        // Update cache with SWR
        await mutate((currentCategories) => {
          if (!currentCategories) return [];
          return currentCategories.map((cat) =>
            cat.id === editingCategory.id
              ? { ...cat, name: data.name, type: data.type }
              : cat
          );
        }, false); // false means don't revalidate immediately
      } else {
        // Create new category with proper typing
        // Note: removed description field as it doesn't exist in the actual database schema
        const insertData: Database["public"]["Tables"]["categories"]["Insert"] =
          {
            name: data.name,
            type: data.type,
            // Explicitly adding timestamps to avoid server/client mismatch
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };

        console.log(
          "[AdminCategories] Attempting to create category with data:",
          JSON.stringify(insertData, null, 2)
        );

        try {
          // Need to use type assertion because of Supabase client typing limitations
          const { data: newCategory, error } = await (
            supabase as unknown as {
              from: (table: string) => {
                insert: (data: Record<string, unknown>) => {
                  select: () => {
                    single: () => Promise<{ data: unknown; error: unknown }>;
                  };
                };
              };
            }
          )
            .from("categories")
            .insert(insertData)
            .select()
            .single();

          if (error) {
            console.error(
              "[AdminCategories] Detailed Supabase error:",
              JSON.stringify(error, null, 2)
            );
            throw error;
          }

          // Update cache with SWR if successful
          await mutate((currentCategories: Category[] | undefined) => {
            if (!currentCategories) return [newCategory as Category];
            return [...currentCategories, newCategory as Category];
          }, false);
        } catch (error: unknown) {
          console.error("[AdminCategories] Error creating category:", error);

          // Extract error information using multiple approaches
          const err = error as {
            message?: string;
            details?: string;
            hint?: string;
            code?: string;
          };
          const errorDetails = {
            message: err.message || "Unknown error",
            details: err.details || null,
            hint: err.hint || null,
            code: err.code || null,
            fullError: JSON.stringify(error, null, 2),
          };

          console.error(
            "[AdminCategories] Detailed error information:",
            errorDetails
          );
          throw new Error(`Failed to create category: ${errorDetails.message}`);
        }
      }

      // Revalidate after mutation to ensure consistency
      await mutate();

      // Reset form and editing state
      setEditingCategory(null);
      reset({
        name: "",
        type: "equipment_type",
      });

      // Show success message
      setSuccessMessage(
        editingCategory
          ? "Category updated successfully!"
          : "Category created successfully!"
      );

      // Clear success message after 3 seconds then close modal
      setTimeout(() => {
        setSuccessMessage("");
        setShowFormModal(false);
      }, 3000);
    } catch (error: unknown) {
      console.error("[AdminCategories] Error saving category:", error);

      // Extract more detailed error information
      let errorMsg = "Failed to save category";
      if (error) {
        if (typeof error === "object" && error !== null) {
          // Try to extract the most helpful error message
          const err = error as {
            message?: string;
            error_description?: string;
            details?: unknown;
          };
          errorMsg =
            err.message ||
            err.error_description ||
            (err.details ? JSON.stringify(err.details) : "") ||
            JSON.stringify(error);
        } else if (typeof error === "string") {
          errorMsg = error;
        }
      }

      setErrorMessage(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditCategory = (category: Category) => {
    setEditingCategory(category);
    setShowFormModal(true);
  };

  const handleDeleteClick = (category: Category) => {
    setCategoryToDelete(category);
    setShowDeleteModal(true);
  };

  const handleDeleteCategory = async () => {
    if (!categoryToDelete) return;

    try {
      const { error } = await supabase
        .from("categories")
        .delete()
        .eq("id", categoryToDelete.id);

      if (error) throw error;

      // Update cache with SWR
      await mutate((currentCategories) => {
        if (!currentCategories) return [];
        return currentCategories.filter(
          (cat) => cat.id !== categoryToDelete.id
        );
      }, true); // true to revalidate immediately after the update

      setShowDeleteModal(false);
      setCategoryToDelete(null);
    } catch (error: unknown) {
      console.error("[AdminCategories] Error deleting category:", error);
      setErrorMessage(
        "Failed to delete category. It may be in use by some documents."
      );
    }
  };

  const cancelEdit = () => {
    setEditingCategory(null);
    reset({
      name: "",
      type: "equipment_type",
    });
  };

  return (
    <DashboardContainer
      title="Categories Management"
      description="Manage equipment types, manufacturers, and error severity levels"
      adminOnly={true}
    >
      {/* Error message */}
      {errorMessage && (
        <div className="mb-4 rounded-md bg-red-50 dark:bg-red-900/20 p-4">
          <div className="flex">
            <div className="shrink-0">
              <ExclamationCircleIcon
                className="h-5 w-5 text-red-400 dark:text-red-300"
                aria-hidden="true"
              />
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800 dark:text-red-200">
                Error
              </h3>
              <div className="mt-2 text-sm text-red-700 dark:text-red-300">
                <p>{errorMessage}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="mb-6 rounded-lg bg-white dark:bg-gray-800 p-3 sm:p-4 shadow">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label
                htmlFor="categoryTypeFilter"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                Filter by Type
              </label>
              <select
                id="categoryTypeFilter"
                value={categoryTypeFilter || ""}
                onChange={(e) => setCategoryTypeFilter(e.target.value || null)}
                className="block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 py-2 pl-3 pr-10 focus:border-blue-500 focus:ring-blue-500 text-sm min-h-10"
              >
                <option value="">All Types</option>
                <option value="equipment_type">Equipment Types</option>
                <option value="manufacturer">Manufacturers</option>
                <option value="error_severity">Error Severities</option>
              </select>
            </div>

            <button
              onClick={() => setCategoryTypeFilter(null)}
              className="inline-flex items-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 min-h-10"
              title="Reset filters"
            >
              <FunnelIcon className="mr-1.5 h-4 w-4 text-gray-400 shrink-0" />
              <span>Reset</span>
            </button>

            <button
              onClick={() => {
                setEditingCategory(null);
                reset({
                  name: "",
                  type: "equipment_type",
                });
                setShowFormModal(true);
              }}
              className="inline-flex items-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-3 sm:px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 min-h-10"
            >
              <PlusIcon
                className="mr-1.5 h-4 w-4 sm:h-5 sm:w-5 shrink-0"
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">Add Category</span>
            </button>
          </div>
        </div>
      </div>

      {/* Categories Table */}
      <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
        <div className="px-4 py-5 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-medium text-gray-900 dark:text-gray-100">
                Categories
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Total:{" "}
                {categories
                  ? categories.filter(
                      (cat) =>
                        !categoryTypeFilter || cat.type === categoryTypeFilter
                    ).length
                  : 0}{" "}
                categories
              </p>
            </div>
            <p className="mt-2 text-xs text-gray-500 italic sm:mt-0">
              Scroll horizontally to view all data on mobile
            </p>
          </div>
        </div>

        {!categories ||
        categories.filter(
          (cat) => !categoryTypeFilter || cat.type === categoryTypeFilter
        ).length === 0 ? (
          <div className="border-t border-gray-200 px-4 py-5 text-center sm:px-6">
            <TagIcon className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" />
            <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-gray-100">
              No categories found
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {categoryTypeFilter
                ? "Try adjusting your filters"
                : "Get started by adding a new category"}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th
                    scope="col"
                    className="px-3 sm:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400"
                  >
                    Name
                  </th>
                  <th
                    scope="col"
                    className="px-3 sm:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400"
                  >
                    Type
                  </th>
                  <th
                    scope="col"
                    className="px-3 sm:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400 hidden md:table-cell"
                  >
                    Description
                  </th>
                  <th
                    scope="col"
                    className="px-3 sm:px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800">
                {categories &&
                  categories
                    .filter(
                      (cat) =>
                        !categoryTypeFilter || cat.type === categoryTypeFilter
                    )
                    .map((category) => (
                      <tr key={category.id}>
                        <td className="px-3 sm:px-6 py-3 sm:py-4">
                          <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate max-w-[120px] sm:max-w-[200px] md:max-w-full">
                            {category.name}
                          </div>
                          <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 md:hidden truncate max-w-[120px] sm:max-w-[200px]">
                            {category.description || "No description"}
                          </div>
                        </td>
                        <td className="px-3 sm:px-6 py-3 sm:py-4">
                          <span
                            className={`inline-flex rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-xs font-semibold leading-none ${
                              category.type === "equipment_type"
                                ? "bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-400"
                                : category.type === "manufacturer"
                                ? "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400"
                                : "bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-400"
                            }`}
                          >
                            {category.type === "equipment_type"
                              ? "Equipment Type"
                              : category.type === "manufacturer"
                              ? "Manufacturer"
                              : "Error Severity"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm text-gray-500 dark:text-gray-400 hidden md:table-cell">
                          {category.description || "No description"}
                        </td>
                        <td className="whitespace-nowrap px-3 sm:px-6 py-3 sm:py-4 text-right text-sm font-medium">
                          <div className="flex justify-end gap-1.5 sm:gap-2">
                            <button
                              onClick={() => handleEditCategory(category)}
                              className="p-1.5 sm:p-2 text-blue-600 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-md transition-colors min-h-9 min-w-9 flex items-center justify-center"
                              title="Edit category"
                            >
                              <PencilIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                            </button>
                            <button
                              onClick={() => handleDeleteClick(category)}
                              className="p-1.5 sm:p-2 text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-colors min-h-9 min-w-9 flex items-center justify-center"
                              title="Delete category"
                            >
                              <TrashIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Category Form Modal */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto"
          aria-labelledby="modal-title"
          role="dialog"
          aria-modal="true"
        >
          {/* Backdrop - semi-transparent */}
          <div
            className="fixed inset-0 transition-opacity"
            style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
            onClick={() => {
              setShowFormModal(false);
              setEditingCategory(null);
              reset({
                name: "",
                type: "equipment_type",
              });
            }}
          ></div>

          <div className="flex min-h-screen items-center justify-center p-4 text-center">
            {/* Modal panel */}
            <div className="relative w-full max-w-md transform overflow-hidden rounded-lg bg-white dark:bg-gray-800 text-left shadow-xl transition-all">
              {/* Close button */}
              <button
                type="button"
                className="absolute top-3 right-3 z-50 rounded-full p-1 bg-white dark:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-gray-500 dark:hover:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                onClick={() => {
                  setShowFormModal(false);
                  setEditingCategory(null);
                  reset({
                    name: "",
                    type: "equipment_type",
                  });
                }}
              >
                <span className="sr-only">Close</span>
                <XMarkIcon className="h-6 w-6" aria-hidden="true" />
              </button>

              {/* Header */}
              <div className="bg-white dark:bg-gray-800 px-6 pt-5 pb-4">
                <div className="flex items-start">
                  <div className=" w-full">
                    <h3
                      className="text-lg font-semibold leading-6 text-gray-900 dark:text-gray-100"
                      id="modal-title"
                    >
                      {editingCategory ? "Edit Category" : "Add New Category"}
                    </h3>

                    {errorMessage && (
                      <div className="mt-2 rounded-md bg-red-50 dark:bg-red-900/20 p-3">
                        <div className="flex">
                          <div className="shrink-0">
                            <ExclamationCircleIcon
                              className="h-5 w-5 text-red-400 dark:text-red-300"
                              aria-hidden="true"
                            />
                          </div>
                          <div className="ml-3">
                            <p className="text-sm font-medium text-red-800 dark:text-red-200">
                              {errorMessage}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {successMessage && (
                      <div className="mt-2 rounded-md bg-green-50 dark:bg-green-900/20 p-3">
                        <div className="flex">
                          <div className="shrink-0">
                            <CheckCircleIcon
                              className="h-5 w-5 text-green-400 dark:text-green-300"
                              aria-hidden="true"
                            />
                          </div>
                          <div className="ml-3">
                            <p className="text-sm font-medium text-green-800 dark:text-green-200">
                              {successMessage}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Form */}
                    <div className="mt-4">
                      <div className="grid grid-cols-1 gap-4">
                        <div>
                          <label
                            htmlFor="name"
                            className="block text-sm font-medium text-gray-700 dark:text-gray-300"
                          >
                            Name *
                          </label>
                          <input
                            type="text"
                            id="name"
                            {...register("name")}
                            className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm text-gray-900 dark:text-gray-100 dark:bg-gray-900"
                            style={{ height: "38px" }}
                            disabled={isSubmitting}
                            placeholder="Enter category name"
                          />
                          {errors.name && (
                            <p className="mt-1 text-sm text-red-600">
                              {errors.name.message}
                            </p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="type"
                            className="block text-sm font-medium text-gray-700 dark:text-gray-300"
                          >
                            Category Type *
                          </label>
                          <select
                            id="type"
                            {...register("type")}
                            className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm text-gray-900 dark:text-gray-100 dark:bg-gray-900"
                            style={{ height: "38px" }}
                            disabled={isSubmitting || !!editingCategory}
                          >
                            <option value="equipment_type">
                              Equipment Type
                            </option>
                            <option value="manufacturer">Manufacturer</option>
                            <option value="error_severity">
                              Error Severity
                            </option>
                          </select>
                          {errors.type && (
                            <p className="mt-1 text-sm text-red-600">
                              {errors.type.message}
                            </p>
                          )}
                        </div>

                        {/* Description field removed as it doesn't exist in database schema */}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                <button
                  type="button"
                  className="inline-flex w-full justify-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={handleSubmit(onSubmit)}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <ArrowPathIcon className="mr-3 -ml-1 h-5 w-5 animate-spin" />
                      {editingCategory ? "Updating..." : "Creating..."}
                    </>
                  ) : editingCategory ? (
                    "Update Category"
                  ) : (
                    "Add Category"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && categoryToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-end justify-center px-4 pt-4 pb-20 text-center sm:block sm:p-0">
            <div
              className="fixed inset-0 transition-opacity"
              style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
              aria-hidden="true"
            ></div>
            <span
              className="hidden sm:inline-block sm:h-screen sm:align-middle"
              aria-hidden="true"
            >
              &#8203;
            </span>
            <div className="inline-block transform overflow-hidden rounded-lg bg-white dark:bg-gray-800 text-left align-bottom shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg sm:align-middle z-50 relative">
              <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <div className="mx-auto flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/20 sm:mx-0 sm:h-10 sm:w-10">
                    <ExclamationCircleIcon
                      className="h-6 w-6 text-red-600 dark:text-red-400"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left">
                    <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-100">
                      Delete Category
                    </h3>
                    <div className="mt-2">
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        Are you sure you want to delete the category &quot;
                        {categoryToDelete.name}&quot;? This action cannot be
                        undone. All documents associated with this category will
                        be affected.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                <button
                  type="button"
                  className="inline-flex w-full justify-center rounded-md border border-transparent bg-red-600 dark:bg-red-700 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-red-700 dark:hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                  onClick={handleDeleteCategory}
                >
                  Delete
                </button>
                <button
                  type="button"
                  className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2 text-base font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:mt-0 sm:w-auto sm:text-sm"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setCategoryToDelete(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardContainer>
  );
}
