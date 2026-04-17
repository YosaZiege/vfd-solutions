"use client";

import { useState } from "react";
import React from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  DocumentTextIcon,
  UserIcon,
  ArrowLeftIcon,
  PhotoIcon,
  VideoCameraIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import Image from "next/image";
import { useAuth } from "@/contexts/AuthContext";
import { useContentItem, ContentItem } from "@/lib/hooks/useContentItem";

// Helper to determine media type
function getMediaType(url: string): "image" | "video" | "pdf" | "other" {
  if (!url) return "other";

  const lowerUrl = url.toLowerCase();
  if (lowerUrl.match(/\.(jpeg|jpg|gif|png|webp|avif|svg)($|\?)/))
    return "image";
  if (lowerUrl.match(/\.(mp4|webm|ogg|mov|avi)($|\?)/)) return "video";
  if (lowerUrl.match(/\.pdf($|\?)/)) return "pdf";
  return "other";
}

export default function ContentDetailPage({
  params,
}: {
  params: Promise<{ id: string }> | { id: string };
}) {
  // Unwrap params with React.use() according to Next.js 15.5.2 requirements
  const unwrappedParams =
    params instanceof Promise ? React.use(params) : params;
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const { isAdmin } = useAuth();
  const { contentItem, isLoading, isError } = useContentItem(
    unwrappedParams.id
  );

  // Add console log to track loading state and content item
  console.log("[ContentDetail] isLoading:", isLoading);
  console.log("[ContentDetail] contentItem:", contentItem);

  // State to hold the fixed content item with corrected file URLs
  const [fixedContentItem, setFixedContentItem] = useState<ContentItem | null>(
    null
  );

  // Fix file URL if needed based on content type
  React.useEffect(() => {
    if (contentItem) {
      // Create a copy of the content item to modify if needed
      const contentCopy = { ...contentItem };
      let needsUpdate = false;

      // Handle file URL if present
      if (contentItem.file_url) {
        // Check for malformed file path stored in the database
        // For field_solution content type, files should be in content_files bucket
        // For manufacturer_doc content type, files should be in elec_documents bucket
        const bucket =
          contentItem.content_type === "field_solution"
            ? "content_files"
            : "elec_documents";

        // Get path portion from URL or use the full path if it's just a path
        let filePath = contentItem.file_url;
        if (contentItem.file_url.includes("/storage/v1/object/public/")) {
          // Extract just the path portion after the bucket name
          const parts = contentItem.file_url.split(`/public/${bucket}/`);
          if (parts.length > 1) {
            filePath = parts[1];
          }
        }

        // Get the correct URL from storage
        const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);

        if (data.publicUrl !== contentItem.file_url) {
          console.log("[ContentDetail] Fixing file URL:", {
            original: contentItem.file_url,
            fixed: data.publicUrl,
          });
          contentCopy.file_url = data.publicUrl;
          needsUpdate = true;
        }
      }

      if (needsUpdate || !fixedContentItem) {
        setFixedContentItem(contentCopy);
      }
    }
  }, [contentItem]);

  // Handle error state from SWR
  if (isError) {
    const errorMessage =
      isError instanceof Error
        ? isError.message
        : "Failed to load content item";
    if (!error) setError(errorMessage);
  }

  // Helper to format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  // Use the fixed content item if available, otherwise use the original contentItem
  const displayContent = fixedContentItem || contentItem;

  if (isLoading || (contentItem && !fixedContentItem)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] p-4 sm:p-8">
        <div className="animate-spin rounded-full h-10 w-10 sm:h-12 sm:w-12 border-b-2 border-gray-900 mb-3 sm:mb-4"></div>
        <h3 className="text-lg sm:text-xl font-medium">Loading content...</h3>
      </div>
    );
  }

  if (error || !displayContent) {
    return (
      <div className="mx-auto max-w-5xl py-6 sm:py-10 px-3 sm:px-4">
        <Link
          href="/dashboard/library"
          className="inline-flex items-center mb-6 sm:mb-8 text-sm sm:text-base text-blue-600 hover:text-blue-800"
        >
          <ArrowLeftIcon className="h-4 w-4 mr-1" />
          Back to library
        </Link>

        <div className="bg-red-50 dark:bg-red-900/20 p-4 sm:p-6 rounded-lg">
          <h2 className="text-lg sm:text-xl font-semibold text-red-700 dark:text-red-400">
            Error
          </h2>
          <p className="mt-2 text-sm sm:text-base text-red-600 dark:text-red-300">
            {error || "Content not found"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl py-6 sm:py-10 px-3 sm:px-4">
      {/* Header with back button and admin actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0 mb-6 sm:mb-8">
        <Link
          href="/dashboard/library"
          className="inline-flex items-center text-sm sm:text-base text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300"
        >
          <ArrowLeftIcon className="h-4 w-4 mr-1" />
          Back to library
        </Link>

        {/* Admin actions in top right */}
        {isAdmin && (
          <button
            onClick={() =>
              router.push(`/dashboard/admin/documents/${displayContent.id}`)
            }
            className="inline-flex items-center px-3 sm:px-4 py-2 border border-transparent text-xs sm:text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 transition-colors duration-200 w-full sm:w-auto justify-center"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4 mr-1"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
              />
            </svg>
            Edit Content
          </button>
        )}
      </div>

      {/* Content header */}
      <div className="mb-6 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 wrap-break-word">
          {displayContent.title}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm text-gray-500 dark:text-gray-400">
          <span className="flex items-center">
            <UserIcon className="mr-1 h-3 w-3 sm:h-4 sm:w-4" />
            <span className="truncate max-w-[150px] sm:max-w-none">
              {displayContent.profiles?.full_name || "Unknown author"}
            </span>
          </span>
          <span>•</span>
          <span>{formatDate(displayContent.created_at)}</span>
          <span>•</span>
          <span>{displayContent.view_count || 0} views</span>
          <span
            className={`inline-flex items-center rounded-full px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-xs font-medium ${
              displayContent.content_type === "manufacturer_doc"
                ? "bg-blue-100 text-blue-800"
                : "bg-green-100 text-green-800"
            }`}
          >
            {displayContent.content_type === "manufacturer_doc"
              ? "Official Doc"
              : "Field Solution"}
          </span>
          <span className="inline-flex items-center rounded-full bg-gray-100 dark:bg-gray-700 px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-xs font-medium text-gray-800 dark:text-gray-200">
            {displayContent.language.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Content body */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 sm:p-6 md:p-8 mb-6 sm:mb-8 border border-gray-200 dark:border-gray-700">
        <div className="prose prose-sm sm:prose max-w-none">
          {displayContent.description && (
            <div className="mb-6 sm:mb-8">
              <h2 className="text-xl sm:text-2xl font-semibold mb-3 sm:mb-4 text-gray-800 dark:text-gray-200 border-b dark:border-gray-700 pb-2">
                Description
              </h2>
              <p className="text-sm sm:text-base text-gray-700 dark:text-gray-300">
                {displayContent.description}
              </p>
            </div>
          )}

          {/* Content with proper formatting */}
          <div className="whitespace-pre-line text-sm sm:text-base text-gray-800 dark:text-gray-200 bg-gray-50 dark:bg-gray-900 p-4 sm:p-6 rounded-lg border border-gray-100 dark:border-gray-700">
            {displayContent.content}
          </div>

          {/* Thumbnail if available */}
          {displayContent.thumbnail_url && (
            <div className="mt-6 sm:mt-8">
              <h3 className="text-base sm:text-lg font-medium text-gray-800 dark:text-gray-200 mb-3 sm:mb-4">
                Preview
              </h3>
              <div className="relative h-48 sm:h-64 w-full overflow-hidden rounded-lg">
                <Image
                  src={displayContent.thumbnail_url}
                  alt="Content thumbnail"
                  fill
                  style={{ objectFit: "contain" }}
                  className="rounded-lg"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* File attachment section with media handling */}
      {displayContent.file_url && (
        <div className="mt-6 sm:mt-8 bg-gray-50 dark:bg-gray-800 rounded-lg p-4 sm:p-6 border border-gray-200 dark:border-gray-700 shadow-sm">
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-gray-100 mb-3 sm:mb-4 border-b dark:border-gray-700 pb-2">
            Attachments
          </h2>

          {/* Handle different media types */}
          {(() => {
            const mediaType = getMediaType(displayContent.file_url);

            switch (mediaType) {
              case "image":
                return (
                  <div className="space-y-3 sm:space-y-4">
                    <div className="relative w-full h-64 sm:h-96 bg-black rounded-lg overflow-hidden">
                      <Image
                        src={displayContent.file_url}
                        alt="Image attachment"
                        fill
                        style={{ objectFit: "contain" }}
                        className="rounded-lg"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                      <span className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                        Image attachment
                      </span>
                      <a
                        href={displayContent.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center px-3 py-2 border border-gray-300 dark:border-gray-600 text-xs sm:text-sm font-medium rounded-md shadow-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 w-full sm:w-auto justify-center"
                      >
                        <PhotoIcon className="mr-2 h-4 w-4 sm:h-5 sm:w-5 text-blue-500" />
                        Open full size
                      </a>
                    </div>
                  </div>
                );

              case "video":
                return (
                  <div className="space-y-3 sm:space-y-4">
                    <div className="w-full bg-black rounded-lg overflow-hidden">
                      <video
                        src={displayContent.file_url}
                        controls
                        className="w-full max-h-64 sm:max-h-96 rounded-lg"
                        poster={displayContent.thumbnail_url || undefined}
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                      <span className="text-xs sm:text-sm text-gray-500">
                        Video attachment
                      </span>
                      <a
                        href={displayContent.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center px-3 py-2 border border-gray-300 text-xs sm:text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 w-full sm:w-auto justify-center"
                      >
                        <VideoCameraIcon className="mr-2 h-4 w-4 sm:h-5 sm:w-5 text-blue-500" />
                        Open in new tab
                      </a>
                    </div>
                  </div>
                );

              case "pdf":
                return (
                  <div className="space-y-3 sm:space-y-4">
                    <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-lg p-3 sm:p-4 border border-gray-300 dark:border-gray-600 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="flex items-center">
                        <DocumentTextIcon className="h-6 w-6 sm:h-8 sm:w-8 text-red-500" />
                        <span className="ml-2 text-sm sm:text-base text-gray-700 dark:text-gray-300 font-medium">
                          PDF Document
                        </span>
                      </div>
                      <a
                        href={displayContent.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center px-3 sm:px-4 py-2 border border-transparent text-xs sm:text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 dark:bg-blue-700 hover:bg-blue-700 dark:hover:bg-blue-600 w-full sm:w-auto justify-center"
                      >
                        <DocumentTextIcon className="mr-2 h-4 w-4 sm:h-5 sm:w-5" />
                        View PDF
                      </a>
                    </div>
                    <iframe
                      src={displayContent.file_url}
                      className="w-full h-64 sm:h-96 rounded-lg border border-gray-300 shadow-sm"
                      title="PDF Document"
                    />
                  </div>
                );

              default:
                return (
                  <a
                    href={displayContent.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center px-3 sm:px-4 py-2 border border-transparent text-xs sm:text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 w-full sm:w-auto justify-center"
                  >
                    <DocumentTextIcon className="mr-2 h-4 w-4 sm:h-5 sm:w-5" />
                    Download Attachment
                  </a>
                );
            }
          })()}
        </div>
      )}

      {/* Admin actions have been moved to top right */}
    </div>
  );
}
