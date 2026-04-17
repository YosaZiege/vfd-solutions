"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import {
  ArrowLeftIcon,
  DocumentTextIcon,
  ArrowUpTrayIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
  ArrowPathIcon as Spinner,
} from "@heroicons/react/24/outline";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import dynamic from "next/dynamic";

// Create a custom editor component using a textarea
const SimpleEditor = dynamic(
  async () => {
    // Define a simple rich text editor component based on textarea
    const SimpleTextEditor = ({
      value,
      onChange,
      placeholder,
    }: {
      value: string;
      onChange: (value: string) => void;
      placeholder?: string;
    }) => {
      return (
        <div className="border border-gray-300 dark:border-gray-600 rounded-md overflow-hidden">
          <div className="bg-gray-100 dark:bg-gray-700 p-2 border-b border-gray-300 dark:border-gray-600 flex gap-2">
            <button
              type="button"
              onClick={() => {
                const textarea = document.getElementById(
                  "simple-editor"
                ) as HTMLTextAreaElement;
                if (textarea) {
                  const start = textarea.selectionStart;
                  const end = textarea.selectionEnd;
                  const newValue =
                    value.substring(0, start) +
                    "**" +
                    value.substring(start, end) +
                    "**" +
                    value.substring(end);
                  onChange(newValue);
                }
              }}
              className="px-2 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-900 dark:text-gray-100"
            >
              <strong>B</strong>
            </button>
            <button
              type="button"
              onClick={() => {
                const textarea = document.getElementById(
                  "simple-editor"
                ) as HTMLTextAreaElement;
                if (textarea) {
                  const start = textarea.selectionStart;
                  const end = textarea.selectionEnd;
                  const newValue =
                    value.substring(0, start) +
                    "*" +
                    value.substring(start, end) +
                    "*" +
                    value.substring(end);
                  onChange(newValue);
                }
              }}
              className="px-2 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-900 dark:text-gray-100 italic"
            >
              I
            </button>
            <button
              type="button"
              onClick={() => {
                const textarea = document.getElementById(
                  "simple-editor"
                ) as HTMLTextAreaElement;
                if (textarea) {
                  const start = textarea.selectionStart;
                  const newValue =
                    value.substring(0, start) + "\n- " + value.substring(start);
                  onChange(newValue);
                }
              }}
              className="px-2 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-900 dark:text-gray-100"
            >
              • List
            </button>
            <button
              type="button"
              onClick={() => {
                const textarea = document.getElementById(
                  "simple-editor"
                ) as HTMLTextAreaElement;
                if (textarea) {
                  const start = textarea.selectionStart;
                  const newValue =
                    value.substring(0, start) +
                    "\n1. " +
                    value.substring(start);
                  onChange(newValue);
                }
              }}
              className="px-2 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-900 dark:text-gray-100"
            >
              1. List
            </button>
          </div>
          <textarea
            id="simple-editor"
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full h-64 p-4 text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 border-none focus:outline-none focus:ring-0 placeholder:text-gray-400 dark:placeholder:text-gray-500"
          />
          <div className="p-2 text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 border-t border-gray-300 dark:border-gray-600">
            Use Markdown for formatting: **bold**, *italic*, - list, 1. numbered
            list
          </div>
        </div>
      );
    };

    return SimpleTextEditor;
  },
  {
    ssr: false,
    loading: () => <p className="p-4 text-gray-500">Loading editor...</p>,
  }
);

// Define document schema for validation
const documentSchema = z.object({
  title: z
    .string()
    .min(5, "Title must be at least 5 characters")
    .max(100, "Title must not exceed 100 characters"),
  description: z
    .string()
    .min(10, "Description must be at least 10 characters")
    .max(500, "Description must not exceed 500 characters"),
  content: z.string().min(50, "Content must be at least 50 characters"),
  status: z.enum(["draft", "pending", "published", "rejected"]),
  language: z.string(),
  equipmentType: z.string().optional(),
  manufacturer: z.string().optional(),
  errorSeverity: z.string().optional(),
  errorCode: z.string().optional(),
});

type DocumentFormData = z.infer<typeof documentSchema>;
type Category = any;

// Props for the client component
interface EditContentClientProps {
  contentId: string;
  initialContent: any;
  initialCategories: Category[];
  initialContentCategories: any[];
}

export default function EditContentClient({
  contentId,
  initialContent,
  initialCategories,
  initialContentCategories,
}: EditContentClientProps) {
  const router = useRouter();
  const { user, profile, isAdmin } = useAuth();

  // Form submission states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [ingestionProgress, setIngestionProgress] = useState<string>("");

  // Find category IDs from initialContentCategories
  const initialCategoryIds = initialContentCategories.map(
    (cc) => cc.category_id
  );

  // Initialize the form
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    reset,
  } = useForm<DocumentFormData>({
    resolver: zodResolver(documentSchema) as any,
    defaultValues: {
      title: initialContent.title,
      description: initialContent.description || "",
      content: initialContent.content || "",
      status: initialContent.status,
      language: initialContent.language || "en",
      equipmentType: initialCategoryIds.find((id: string) =>
        initialCategories.find(
          (cat) => cat.id === id && cat.type === "equipment_type"
        )
      ),
      manufacturer: initialCategoryIds.find((id: string) =>
        initialCategories.find(
          (cat) => cat.id === id && cat.type === "manufacturer"
        )
      ),
      errorSeverity: initialCategoryIds.find((id: string) =>
        initialCategories.find(
          (cat) => cat.id === id && cat.type === "error_severity"
        )
      ),
    },
  });

  const onSubmit = async (data: DocumentFormData) => {
    if (!user || !isAdmin) {
      setErrorMessage("You must be an admin to edit documents");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      // Update content item
      const contentItem = {
        title: data.title,
        description: data.description,
        content: data.content,
        status: data.status,
        language: data.language,
        updated_at: new Date().toISOString(),
      };

      const { data: updatedContent, error: contentError } = await (
        supabase.from("content_items") as any
      )
        .update(contentItem)
        .eq("id", contentId)
        .select()
        .single();

      if (contentError) throw contentError;

      // Delete existing categories
      const { error: deleteError } = await supabase
        .from("content_categories")
        .delete()
        .eq("content_id", contentId);

      if (deleteError) throw deleteError;

      // Create an array to hold content categories
      const contentCategories = [];

      // Add equipment type if selected
      if (data.equipmentType && data.equipmentType !== "") {
        contentCategories.push({
          content_id: contentId,
          category_id: data.equipmentType,
        });
      }

      // Add manufacturer if selected
      if (data.manufacturer && data.manufacturer !== "") {
        contentCategories.push({
          content_id: contentId,
          category_id: data.manufacturer,
        });
      }

      // Add error severity if selected
      if (data.errorSeverity && data.errorSeverity !== "") {
        contentCategories.push({
          content_id: contentId,
          category_id: data.errorSeverity,
        });
      }

      // Insert categories if any are selected
      if (contentCategories.length > 0) {
        const { error: categoriesError } = await (
          supabase.from("content_categories") as any
        ).insert(contentCategories);

        if (categoriesError) throw categoriesError;
      }

      // Upload file if provided
      if (file) {
        const fileExt = file.name.split(".").pop();
        const fileName = `${contentId}_${Date.now()}.${fileExt}`;
        const filePath = `content/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("content_files")
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        // Get the public URL
        const { data: fileUrl } = supabase.storage
          .from("content_files")
          .getPublicUrl(filePath);

        // Update content with file URL
        const { error: updateError } = await (
          supabase.from("content_items") as any
        )
          .update({
            file_url: fileUrl.publicUrl,
            updated_at: new Date().toISOString(),
          })
          .eq("id", contentId);

        if (updateError) throw updateError;

        // Ingest PDF document if it's a PDF file (async, non-blocking)
        if (file.type === "application/pdf") {
          // Fire and forget - ingestion happens in background
          const formData = new FormData();
          formData.append("file", file);
          formData.append("contentItemId", contentId);
          formData.append("pagesPerChunk", "10");
          formData.append("strategy", "fast");

          console.log(
            "[EditContentClient] Starting background ingestion for:",
            contentId
          );

          // Start ingestion in background with timeout (don't await)
          const timeoutId = setTimeout(() => {
            console.warn(
              "[EditContentClient] Ingestion timeout - this may take a while"
            );
            setIngestionProgress(
              "Document processing is taking longer than expected. It will continue in the background."
            );
          }, 30000); // 30 second warning

          fetch("/api/documents/ingest", {
            method: "POST",
            body: formData,
            signal: AbortSignal.timeout(300000), // 5 minute total timeout
          })
            .then((response) => {
              clearTimeout(timeoutId);
              if (!response.ok) {
                return response
                  .json()
                  .then((err) => {
                    throw new Error(
                      err.details || err.error || "Ingestion failed"
                    );
                  })
                  .catch(() => {
                    throw new Error(`Server error: ${response.status}`);
                  });
              }
              return response.json();
            })
            .then((result) => {
              console.log(
                "[EditContentClient] Background ingestion completed:",
                result
              );
              setIngestionProgress(
                "Document processed successfully! It is now searchable."
              );
            })
            .catch((err) => {
              clearTimeout(timeoutId);
              console.error(
                "[EditContentClient] Background ingestion error:",
                err
              );
              console.error("[EditContentClient] Document ID:", contentId);
              console.error("[EditContentClient] Error details:", err.message);

              // Update UI with error but don't fail the whole upload
              if (err.name === "TimeoutError" || err.name === "AbortError") {
                setIngestionProgress(
                  "Document uploaded but processing timed out. You can try re-uploading or contact support."
                );
              } else {
                setIngestionProgress(
                  "Document uploaded but processing failed. The document is saved but may not be searchable."
                );
              }
            });

          // Inform user it will process in background
          setIngestionProgress(
            "Document will be processed in the background for search functionality."
          );
        }
      }

      setSubmitSuccess(true);
    } catch (error: any) {
      console.error("[EditContentClient] Error updating document:", error);
      setErrorMessage(error.message || "Failed to update document");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  if (submitSuccess) {
    return (
      <div className="rounded-lg bg-white dark:bg-gray-800 p-4 sm:p-6 shadow">
        <div className="text-center">
          <CheckCircleIcon className="mx-auto h-10 w-10 sm:h-12 sm:w-12 text-green-500 dark:text-green-400" />
          <h3 className="mt-2 text-base sm:text-lg font-medium text-gray-900 dark:text-gray-100">
            Document Updated Successfully!
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-gray-500 dark:text-gray-400">
            The document has been updated in the knowledge library.
          </p>
          {ingestionProgress && (
            <div className="mt-3 sm:mt-4 rounded-md bg-blue-50 dark:bg-blue-900/20 p-3 sm:p-4">
              <p className="text-xs sm:text-sm text-blue-700 dark:text-blue-300">
                {ingestionProgress}
              </p>
            </div>
          )}
          <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row justify-center gap-2 sm:gap-3">
            <Link
              href={`/dashboard/library/${contentId}`}
              className="inline-flex items-center justify-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              View Document
            </Link>
            <Link
              href="/dashboard/library"
              className="inline-flex items-center justify-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Return to Library
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg bg-white dark:bg-gray-800 p-4 sm:p-6 shadow">
      {errorMessage && (
        <div className="mb-3 sm:mb-4 rounded-md bg-red-50 dark:bg-red-900/20 p-3 sm:p-4">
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

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4 sm:space-y-6"
      >
        <div>
          <label
            htmlFor="title"
            className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Document Title *
          </label>
          <input
            type="text"
            id="title"
            {...register("title")}
            className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 sm:px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-500"
            placeholder="e.g., AC-500 Controller Manual"
            disabled={isSubmitting}
          />
          {errors.title && (
            <p className="mt-1 text-xs sm:text-sm text-red-600">
              {errors.title.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="description"
            className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Brief Description *
          </label>
          <textarea
            id="description"
            {...register("description")}
            rows={3}
            className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 sm:px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-500"
            placeholder="A short summary of what this document contains"
            disabled={isSubmitting}
          />
          {errors.description && (
            <p className="mt-1 text-xs sm:text-sm text-red-600">
              {errors.description.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="content"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Document Content *
          </label>
          <div className="mt-1">
            <Controller
              name="content"
              control={control}
              render={({ field }) => (
                <div className="relative min-h-[200px]">
                  <SimpleEditor
                    value={field.value}
                    onChange={(content: string) => {
                      field.onChange(content);
                    }}
                    placeholder="Enter the full content of the document here..."
                  />
                </div>
              )}
            />
          </div>
          {errors.content && (
            <p className="mt-1 text-sm text-red-600">
              {errors.content.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
          <div>
            <label
              htmlFor="status"
              className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Status *
            </label>
            <select
              id="status"
              {...register("status")}
              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 sm:px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 text-sm [&>option]:bg-white [&>option]:dark:bg-gray-900 [&>option]:text-gray-900 [&>option]:dark:text-gray-100"
              disabled={isSubmitting}
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="pending">Pending Approval</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="language"
              className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Language *
            </label>
            <select
              id="language"
              {...register("language")}
              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 sm:px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 text-sm [&>option]:bg-white [&>option]:dark:bg-gray-900 [&>option]:text-gray-900 [&>option]:dark:text-gray-100"
              disabled={isSubmitting}
            >
              <option value="en">English</option>
              <option value="fr">French</option>
              <option value="es">Spanish</option>
              <option value="de">German</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-3">
          {/* Equipment Type */}
          <div>
            <label
              htmlFor="equipment_type"
              className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Equipment Type
            </label>
            <select
              id="equipment_type"
              {...register("equipmentType")}
              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 sm:px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 text-sm [&>option]:bg-white [&>option]:dark:bg-gray-900 [&>option]:text-gray-900 [&>option]:dark:text-gray-100"
              disabled={isSubmitting}
            >
              <option value="">Select equipment type</option>
              {initialCategories
                .filter((cat) => cat.type === "equipment_type")
                .map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
            </select>
          </div>

          {/* Manufacturer */}
          <div>
            <label
              htmlFor="manufacturer"
              className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Manufacturer
            </label>
            <select
              id="manufacturer"
              {...register("manufacturer")}
              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 sm:px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 text-sm [&>option]:bg-white [&>option]:dark:bg-gray-900 [&>option]:text-gray-900 [&>option]:dark:text-gray-100"
              disabled={isSubmitting}
            >
              <option value="">Select manufacturer</option>
              {initialCategories
                .filter((cat) => cat.type === "manufacturer")
                .map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
            </select>
          </div>

          {/* Error Severity */}
          <div>
            <label
              htmlFor="error_severity"
              className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Error Severity
            </label>
            <select
              id="error_severity"
              {...register("errorSeverity")}
              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 sm:px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 text-sm [&>option]:bg-white [&>option]:dark:bg-gray-900 [&>option]:text-gray-900 [&>option]:dark:text-gray-100"
              disabled={isSubmitting}
            >
              <option value="">Select error severity</option>
              {initialCategories
                .filter((cat) => cat.type === "error_severity")
                .map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="file"
            className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Attachment{" "}
            {initialContent.file_url
              ? "(Leave empty to keep current file)"
              : "(optional)"}
          </label>
          <div className="mt-1 flex flex-col sm:flex-row sm:items-center gap-2">
            <input
              type="file"
              id="file"
              onChange={handleFileChange}
              className="block w-full text-xs sm:text-sm text-gray-500 dark:text-gray-400 file:mr-2 sm:file:mr-4 file:rounded-md file:border-0 file:bg-blue-50 dark:file:bg-blue-900/30 file:py-1.5 sm:file:py-2 file:px-3 sm:file:px-4 file:text-xs sm:file:text-sm file:font-semibold file:text-blue-700 dark:file:text-blue-400 hover:file:bg-blue-100 dark:hover:file:bg-blue-900/50"
              disabled={isSubmitting}
            />
            {file && (
              <span className="text-xs sm:text-sm text-gray-500">
                {file.name} ({Math.round(file.size / 1024)} KB)
              </span>
            )}
          </div>
          {initialContent.file_url && !file && (
            <div className="mt-2">
              <span className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                Current file:{" "}
              </span>
              <a
                href={initialContent.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs sm:text-sm text-blue-600 dark:text-blue-400 hover:underline"
              >
                View current file
              </a>
            </div>
          )}
          <p className="mt-1 text-[10px] sm:text-xs text-gray-500 dark:text-gray-400">
            Upload PDF files, diagrams, or schematics. PDF files will be
            automatically processed in the background (usually 1-2 minutes) for
            intelligent search.
          </p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-0">
          <button
            type="button"
            onClick={() => router.push("/dashboard/library")}
            className="sm:mr-3 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 py-2 px-3 sm:px-4 text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex justify-center items-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 py-2 px-3 sm:px-4 text-xs sm:text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Spinner className="h-4 w-4 mr-2 animate-spin" />
                Updating...
              </>
            ) : (
              <>
                <ArrowUpTrayIcon className="-ml-1 mr-2 h-4 w-4 sm:h-5 sm:w-5" />
                Update Document
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
