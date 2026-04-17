"use client";

import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { Database } from "@/types/supabase";
import { useTranslations } from "next-intl";
import { useContentItems } from "@/lib/hooks/useContentItems";
import { useRouter } from "next/navigation";
import DashboardContainer from "@/app/components/DashboardContainer";
import RoleBasedContent from "@/app/components/RoleBasedContent";
import {
  DocumentTextIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  ChevronDownIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  UserIcon,
  ArrowPathIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import { extractStoragePathFromUrl } from "@/lib/storageUtils";

// Define our unified content type based on the new schema
type ContentItem = {
  id: string;
  title: string;
  description: string | null;
  content: string | null;
  file_url: string | null;
  thumbnail_url: string | null;
  content_type: "manufacturer_doc" | "field_solution";
  status: "draft" | "pending" | "published" | "rejected";
  feedback: string | null;
  language: string;
  view_count: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  approved_by: string | null;
  profiles?: {
    full_name: string | null;
    email: string;
    avatar_url: string | null;
    role: string;
  };
};

type Category = Database["public"]["Tables"]["categories"]["Row"];

export default function LibraryPage() {
  const { user, profile, isAdmin } = useAuth();
  const t = useTranslations();
  const { contentItems, categories, isLoading, isError, mutate } =
    useContentItems();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFilters, setSelectedFilters] = useState({
    contentType: "",
    manufacturer: "",
    equipmentType: "",
    errorSeverity: "",
    language: "",
    status: "",
  });
  const [showFilters, setShowFilters] = useState(false);
  const [contentToDelete, setContentToDelete] = useState<ContentItem | null>(
    null
  );
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [processingIds, setProcessingIds] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState("");
  const router = useRouter();

  // Handle error from SWR
  if (isError && !errorMessage) {
    const message =
      isError instanceof Error ? isError.message : "Failed to load content";
    setErrorMessage(message);
  }

  // Filter content based on search term and filters
  const filteredContent = contentItems.filter((item) => {
    // Search term filter
    const matchesSearch =
      searchTerm === "" ||
      item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.description &&
        item.description.toLowerCase().includes(searchTerm.toLowerCase()));

    // Content type filter
    const matchesContentType =
      selectedFilters.contentType === "" ||
      item.content_type === selectedFilters.contentType;

    // Status filter
    const matchesStatus =
      selectedFilters.status === "" || item.status === selectedFilters.status;

    // Additional filters would go here based on categories

    return matchesSearch && matchesContentType && matchesStatus;
  });

  // Group categories by type
  const categoryGroups = {
    manufacturer: categories.filter(
      (cat) => (cat as any).type === "manufacturer"
    ),
    equipmentType: categories.filter(
      (cat) => (cat as any).type === "equipment_type"
    ),
    errorSeverity: categories.filter(
      (cat) => (cat as any).type === "error_severity"
    ),
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    // The filtering is already handled by the filteredContent computed value
  };

  const handleFilterChange = (
    filterType: keyof typeof selectedFilters,
    value: string
  ) => {
    setSelectedFilters((prev) => ({
      ...prev,
      [filterType]: value,
    }));
  };

  const resetFilters = () => {
    setSelectedFilters({
      contentType: "",
      manufacturer: "",
      equipmentType: "",
      errorSeverity: "",
      language: "",
      status: "",
    });
    setSearchTerm("");
  };

  const handleDeleteClick = (content: ContentItem) => {
    setContentToDelete(content);
    setShowDeleteModal(true);
  };

  const handleDeleteContent = async () => {
    if (!contentToDelete || !isAdmin) return;

    try {
      // Add to processing list
      setProcessingIds((prev) => [...prev, contentToDelete.id]);
      console.log("[Library] Starting deletion for:", contentToDelete.id);

      // Step 1: Delete document chunks and embeddings
      // This removes all text chunks and their embeddings from the database
      console.log("[Library] Deleting document chunks...");
      const { error: chunksError, count: chunksCount } = await supabase
        .from("document_chunks")
        .delete({ count: "exact" })
        .eq("content_item_id", contentToDelete.id);

      if (chunksError) {
        console.warn("[Library] Failed to delete chunks:", chunksError);
        // Continue anyway - chunks might not exist for non-PDF documents
      } else {
        console.log(`[Library] Deleted ${chunksCount || 0} document chunks`);
      }

      // Step 2: Delete file from Supabase Storage (if exists)
      // This removes the actual PDF file from the storage bucket
      if (contentToDelete.file_url) {
        try {
          console.log("[Library] Deleting file from storage:", contentToDelete.file_url);
          const filePath = extractStoragePathFromUrl(contentToDelete.file_url);
          console.log("[Library] Extracted file path:", filePath);

          const { error: storageError } = await supabase.storage
            .from("content_files")
            .remove([filePath]);

          if (storageError) {
            console.warn("[Library] Failed to delete file from storage:", storageError);
            // Continue anyway - file might already be deleted or not exist
          } else {
            console.log("[Library] Successfully deleted file from storage");
          }
        } catch (storageErr) {
          console.warn("[Library] Storage deletion error:", storageErr);
          // Continue anyway - don't fail the whole deletion for storage issues
        }
      }

      // Step 3: Delete content categories
      console.log("[Library] Deleting content categories...");
      const { error: catError } = await supabase
        .from("content_categories")
        .delete()
        .eq("content_id", contentToDelete.id);

      if (catError) throw catError;

      // Step 4: Delete any related images
      console.log("[Library] Deleting content images...");
      const { error: imagesError } = await supabase
        .from("content_images")
        .delete()
        .eq("content_id", contentToDelete.id);

      if (imagesError) throw imagesError;

      // Step 5: Finally delete the content item itself
      console.log("[Library] Deleting content item...");
      const { error } = await supabase
        .from("content_items")
        .delete()
        .eq("id", contentToDelete.id);

      if (error) throw error;

      console.log("[Library] Successfully deleted all content and related data");

      // Update local state using SWR mutate
      mutate({
        contentItems: contentItems.filter(
          (item) => item.id !== contentToDelete.id
        ),
        categories,
      });

      setShowDeleteModal(false);
      setContentToDelete(null);
      setErrorMessage(""); // Clear any previous errors

    } catch (error: any) {
      console.error("[Library] Error deleting content:", error);
      console.error("[Library] Error details:", {
        message: error.message,
        code: error.code,
        details: error.details,
      });
      setErrorMessage(
        `Failed to delete content: ${error.message}. Some data may remain. Please contact support if the issue persists.`
      );
    } finally {
      if (contentToDelete) {
        setProcessingIds((prev) =>
          prev.filter((id) => id !== contentToDelete.id)
        );
      }
    }
  };

  // Helper function to render admin actions to avoid code duplication
  const renderAdminActions = (item: ContentItem) => (
    <div className="flex flex-wrap gap-1">
      {(item.status === "draft" || item.status === "rejected") && (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            updateContentStatus(item.id, "published");
          }}
          disabled={processingIds.includes(item.id)}
          className="inline-flex items-center gap-1 rounded-md bg-green-100 dark:bg-green-900/30 px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-semibold text-green-700 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50 disabled:opacity-50 transition-colors min-h-8"
        >
          <svg
            className="h-3 w-3 sm:h-3.5 sm:w-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 13l4 4L19 7"
            />
          </svg>
          <span>Publish</span>
        </button>
      )}
      {item.status === "pending" && (
        <>
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              updateContentStatus(item.id, "published");
            }}
            disabled={processingIds.includes(item.id)}
            className="inline-flex items-center gap-1 rounded-md bg-green-100 dark:bg-green-900/30 px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-semibold text-green-700 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50 disabled:opacity-50 transition-colors min-h-8"
          >
            <svg
              className="h-3 w-3 sm:h-3.5 sm:w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
            <span>Approve</span>
          </button>
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              updateContentStatus(item.id, "rejected");
            }}
            disabled={processingIds.includes(item.id)}
            className="inline-flex items-center gap-1 rounded-md bg-red-100 dark:bg-red-900/30 px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50 disabled:opacity-50 transition-colors min-h-8"
          >
            <svg
              className="h-3 w-3 sm:h-3.5 sm:w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
            <span>Reject</span>
          </button>
        </>
      )}
      {item.status === "published" && (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            updateContentStatus(item.id, "draft");
          }}
          disabled={processingIds.includes(item.id)}
          className="inline-flex items-center gap-1 rounded-md bg-yellow-100 dark:bg-yellow-900/30 px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-semibold text-yellow-700 dark:text-yellow-400 hover:bg-yellow-200 dark:hover:bg-yellow-900/50 disabled:opacity-50 transition-colors min-h-8"
        >
          {processingIds.includes(item.id) ? (
            <ArrowPathIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5 animate-spin" />
          ) : (
            <svg
              className="h-3 w-3 sm:h-3.5 sm:w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          )}
          <span>Unpublish</span>
        </button>
      )}
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleEdit(item);
        }}
        className="inline-flex items-center gap-1 rounded-md bg-blue-100 dark:bg-blue-900/30 px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors min-h-8"
      >
        <PencilIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
        <span>Edit</span>
      </button>
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleDeleteClick(item);
        }}
        className="inline-flex items-center gap-1 rounded-md bg-red-100 dark:bg-red-900/30 px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors min-h-8"
      >
        <TrashIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
        <span>Delete</span>
      </button>
    </div>
  );

  const updateContentStatus = async (
    contentId: string,
    status: "draft" | "pending" | "published" | "rejected"
  ) => {
    if (!isAdmin || processingIds.includes(contentId)) return;

    setProcessingIds((prev) => [...prev, contentId]);

    try {
      const { error } = await (supabase.from("content_items") as any)
        .update({
          status,
          approved_by: status === "published" ? user?.id : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", contentId);

      if (error) throw error;

      // Update local state using SWR mutate
      mutate({
        contentItems: contentItems.map((item: any) =>
          item.id === contentId ? { ...item, status } : item
        ),
        categories,
      });
    } catch (error: any) {
      console.error("[Library] Error updating content status:", error);
      setErrorMessage("Failed to update content status. Please try again.");
    } finally {
      setProcessingIds((prev) => prev.filter((id) => id !== contentId));
    }
  };

  const handleEdit = (content: ContentItem) => {
    router.push(`/dashboard/library/${content.id}/edit`);
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case "published":
        return "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400";
      case "pending":
        return "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-400";
      case "draft":
        return "bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-400";
      case "rejected":
        return "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400";
      default:
        return "bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-400";
    }
  };

  return (
    <DashboardContainer
      title={t('library.title')}
      description={t('library.description')}
    >
      {errorMessage && (
        <div className="mb-4 sm:mb-6 rounded-md bg-red-50 dark:bg-red-900/20 p-3 sm:p-4">
          <div className="flex">
            <div className="shrink-0">
              <ExclamationCircleIcon
                className="h-4 w-4 sm:h-5 sm:w-5 text-red-400 dark:text-red-300"
                aria-hidden="true"
              />
            </div>
            <div className="ml-2 sm:ml-3">
              <h3 className="text-xs sm:text-sm font-medium text-red-800 dark:text-red-200">
                Error
              </h3>
              <div className="mt-1 sm:mt-2 text-xs sm:text-sm text-red-700 dark:text-red-300">
                <p>{errorMessage}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search and Filter Bar */}
      <div className="mb-4 sm:mb-6 rounded-lg bg-white dark:bg-gray-800 p-3 sm:p-4 shadow">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <form onSubmit={handleSearch} className="flex-1 min-w-0">
            <div className="relative rounded-md shadow-sm">
              <div
                className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2 sm:pl-3"
                style={{ pointerEvents: "none" }}
              >
                <MagnifyingGlassIcon
                  className="h-4 w-4 text-gray-400"
                  aria-hidden="true"
                />
              </div>
              <input
                type="text"
                name="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 pl-8 sm:pl-10 py-2 focus:border-blue-500 focus:outline-none focus:ring-0 text-gray-900 dark:text-gray-100 text-sm"
                placeholder={t('library.searchPlaceholder')}
              />
            </div>
          </form>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              className="inline-flex items-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              onClick={() => setShowFilters(!showFilters)}
            >
              <FunnelIcon
                className="h-4 w-4 text-gray-400 sm:mr-1.5"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{t('common.filter')}</span>
              <ChevronDownIcon
                className="h-3 w-3 sm:ml-1.5"
                aria-hidden="true"
              />
            </button>

            {isAdmin && (
              <>
                <Link
                  href="/dashboard/library/new/document"
                  className="inline-flex items-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                >
                  <PlusIcon
                    className="h-4 w-4 sm:mr-1.5"
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline whitespace-nowrap">{t('library.addDocument')}</span>
                </Link>
                <Link
                  href="/dashboard/library/new/solution"
                  className="inline-flex items-center rounded-md border border-transparent bg-green-600 dark:bg-green-700 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-green-700 dark:hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
                >
                  <PlusIcon
                    className="h-4 w-4 sm:mr-1.5"
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline whitespace-nowrap">{t('library.addSolution')}</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Filter Panel (conditionally rendered) */}
      {showFilters && (
        <div className="mb-4 sm:mb-6 rounded-lg bg-white dark:bg-gray-800 p-3 sm:p-4 shadow">
          <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
            {/* Content Type Filter */}
            <div>
              <label
                htmlFor="contentType"
                className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Content Type
              </label>
              <select
                id="contentType"
                value={selectedFilters.contentType}
                onChange={(e) =>
                  handleFilterChange("contentType", e.target.value)
                }
                className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 py-2 pl-2 sm:pl-3 pr-8 sm:pr-10 text-gray-900 dark:text-gray-100 dark:bg-gray-900 focus:border-blue-500 focus:outline-none focus:ring-0 text-xs sm:text-sm"
              >
                <option value="">All Content</option>
                <option value="manufacturer_doc">Official Documentation</option>
                <option value="field_solution">Field Solution</option>
              </select>
            </div>

            {/* Status Filter */}
            <div>
              <label
                htmlFor="status"
                className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Status
              </label>
              <select
                id="status"
                value={selectedFilters.status}
                onChange={(e) => handleFilterChange("status", e.target.value)}
                className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 py-2 pl-2 sm:pl-3 pr-8 sm:pr-10 text-gray-900 dark:text-gray-100 dark:bg-gray-900 focus:border-blue-500 focus:outline-none focus:ring-0 text-xs sm:text-sm"
              >
                <option value="">All Status</option>
                <option value="published">Published</option>
                <option value="pending">Pending Review</option>
                <option value="draft">Draft</option>
              </select>
            </div>

            {/* Manufacturer Filter */}
            <div>
              <label
                htmlFor="manufacturer"
                className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Manufacturer
              </label>
              <select
                id="manufacturer"
                value={selectedFilters.manufacturer}
                onChange={(e) =>
                  handleFilterChange("manufacturer", e.target.value)
                }
                className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 py-2 pl-2 sm:pl-3 pr-8 sm:pr-10 text-gray-900 dark:text-gray-100 dark:bg-gray-900 focus:border-blue-500 focus:outline-none focus:ring-0 text-xs sm:text-sm"
              >
                <option value="">All Manufacturers</option>
                {categoryGroups.manufacturer.map((cat) => (
                  <option key={(cat as any).id} value={(cat as any).id}>
                    {(cat as any).name}
                  </option>
                ))}
              </select>
            </div>

            {/* Reset Filters Button */}
            <div className="flex items-end justify-start md:col-span-2 lg:col-span-3">
              <button
                onClick={resetFilters}
                className="inline-flex items-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                <FunnelIcon className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4 text-gray-400" />
                Reset Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Content List */}
      <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
        {isLoading ? (
          <div className="flex justify-center p-4 sm:p-6">
            <div className="h-6 w-6 sm:h-8 sm:w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
          </div>
        ) : filteredContent.length === 0 ? (
          <div className="p-4 sm:p-6 text-center">
            <DocumentTextIcon className="mx-auto h-10 w-10 sm:h-12 sm:w-12 text-gray-400" />
            <h3 className="mt-2 text-xs sm:text-sm font-medium text-gray-900 dark:text-gray-100">
              No content found
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-gray-500 dark:text-gray-400">
              {searchTerm ||
                Object.values(selectedFilters).some((v) => v !== "")
                ? "Try adjusting your search or filters."
                : "Start by adding documentation or solutions to your library."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-200 dark:divide-gray-700">
            {filteredContent.map((item) => (
              <li
                key={item.id}
                className="hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                {item.content_type === "manufacturer_doc" ? (
                  // For manufacturer docs, use <a> to open PDF link directly in new tab
                  <a
                    href={item.file_url || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-3 sm:p-4"
                    onClick={(e) => {
                      if (!item.file_url) {
                        e.preventDefault();
                        alert("No file available for this document");
                      }
                    }}
                  >
                    <div className="flex items-start gap-2 sm:gap-3">
                      <div className="shrink-0">
                        <div className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-900/30">
                          <DocumentTextIcon className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600 dark:text-blue-400" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                          <p className="text-sm sm:text-base font-medium text-gray-900 dark:text-gray-100 truncate">
                            {item.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                            {/* Content Type Badge */}
                            <span
                              className={`inline-flex items-center rounded-full px-1.5 sm:px-2.5 py-0.5 text-[10px] sm:text-xs font-medium ${item.content_type === "manufacturer_doc"
                                ? "bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-400"
                                : "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400"
                                }`}
                            >
                              {item.content_type === "manufacturer_doc"
                                ? "Official Doc"
                                : "Field Solution"}
                            </span>

                            {/* Status Badge */}
                            <span
                              className={`inline-flex items-center rounded-full px-1.5 sm:px-2.5 py-0.5 text-[10px] sm:text-xs font-medium ${getStatusBadgeClass(
                                item.status
                              )}`}
                            >
                              {item.status.charAt(0).toUpperCase() +
                                item.status.slice(1)}
                            </span>

                            {/* Language Badge */}
                            <span className="inline-flex items-center rounded-full bg-gray-100 dark:bg-gray-700 px-1.5 sm:px-2.5 py-0.5 text-[10px] sm:text-xs font-medium text-gray-800 dark:text-gray-300">
                              {item.language.toUpperCase()}
                            </span>

                            {/* Admin Actions */}
                            <RoleBasedContent
                              adminContent={renderAdminActions(item)}
                            />
                          </div>
                        </div>
                        <p className="mt-1 text-xs sm:text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                          {item.description || "No description provided"}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-2 text-[10px] sm:text-xs text-gray-500 dark:text-gray-400">
                          <span>{item.view_count} views</span>
                          <span>•</span>
                          <span>
                            {new Date(item.created_at).toLocaleDateString()}
                          </span>
                          {item.profiles?.full_name && (
                            <>
                              <span>•</span>
                              <span className="flex items-center">
                                <UserIcon className="mr-1 h-3 w-3 shrink-0" />
                                <span className="truncate">
                                  {item.profiles.full_name}
                                </span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </a>
                ) : (
                  // For field solutions, use Next.js Link to navigate to detail page
                  <Link
                    href={`/dashboard/library/${item.id}`}
                    className="block p-3 sm:p-4"
                  >
                    <div className="flex items-start gap-2 sm:gap-3">
                      <div className="shrink-0">
                        <div className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-900/30">
                          <DocumentTextIcon className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600 dark:text-blue-400" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                          <p className="text-sm sm:text-base font-medium text-gray-900 dark:text-gray-100 truncate">
                            {item.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                            {/* Content Type Badge */}
                            <span
                              className={`inline-flex items-center rounded-full px-1.5 sm:px-2.5 py-0.5 text-[10px] sm:text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400`}
                            >
                              Field Solution
                            </span>

                            {/* Status Badge */}
                            <span
                              className={`inline-flex items-center rounded-full px-1.5 sm:px-2.5 py-0.5 text-[10px] sm:text-xs font-medium ${getStatusBadgeClass(
                                item.status
                              )}`}
                            >
                              {item.status.charAt(0).toUpperCase() +
                                item.status.slice(1)}
                            </span>

                            {/* Language Badge */}
                            <span className="inline-flex items-center rounded-full bg-gray-100 dark:bg-gray-700 px-1.5 sm:px-2.5 py-0.5 text-[10px] sm:text-xs font-medium text-gray-800 dark:text-gray-300">
                              {item.language.toUpperCase()}
                            </span>

                            {/* Admin Actions - Same as before */}
                            <RoleBasedContent
                              adminContent={renderAdminActions(item)}
                            />
                          </div>
                        </div>
                        <p className="mt-1 text-xs sm:text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                          {item.description || "No description provided"}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-2 text-[10px] sm:text-xs text-gray-500 dark:text-gray-400">
                          <span>{item.view_count} views</span>
                          <span>•</span>
                          <span>
                            {new Date(item.created_at).toLocaleDateString()}
                          </span>
                          {item.profiles?.full_name && (
                            <>
                              <span>•</span>
                              <span className="flex items-center">
                                <UserIcon className="mr-1 h-3 w-3 shrink-0" />
                                <span className="truncate">
                                  {item.profiles.full_name}
                                </span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && contentToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-end justify-center px-3 sm:px-4 pt-4 pb-20 text-center sm:block sm:p-0">
            <div
              className="fixed inset-0 transition-opacity"
              aria-hidden="true"
            >
              <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
            </div>
            <span
              className="hidden sm:inline-block sm:h-screen sm:align-middle"
              aria-hidden="true"
            >
              &#8203;
            </span>
            <div className="relative inline-block transform overflow-hidden rounded-lg bg-white dark:bg-gray-800 text-left align-bottom shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg sm:align-middle z-50">
              <div className="bg-white dark:bg-gray-800 px-3 sm:px-4 pt-4 sm:pt-5 pb-3 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <div className="mx-auto flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/20 sm:mx-0">
                    <ExclamationCircleIcon
                      className="h-5 w-5 sm:h-6 sm:w-6 text-red-600 dark:text-red-400"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left">
                    <h3 className="text-base sm:text-lg font-medium leading-6 text-gray-900 dark:text-gray-100">
                      Delete Content
                    </h3>
                    <div className="mt-2">
                      <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                        Are you sure you want to delete &quot;
                        {contentToDelete.title}&quot;? This action cannot be
                        undone.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 dark:bg-gray-700 px-3 sm:px-4 py-3 sm:flex sm:flex-row-reverse gap-2">
                <button
                  type="button"
                  className="inline-flex w-full justify-center rounded-md border border-transparent bg-red-600 dark:bg-red-700 px-3 sm:px-4 py-2 text-sm sm:text-base font-medium text-white shadow-sm hover:bg-red-700 dark:hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 sm:w-auto"
                  onClick={handleDeleteContent}
                >
                  Delete
                </button>
                <button
                  type="button"
                  className="mt-2 sm:mt-0 inline-flex w-full justify-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 sm:px-4 py-2 text-sm sm:text-base font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:w-auto"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setContentToDelete(null);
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
