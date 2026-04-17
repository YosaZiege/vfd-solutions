"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import {
  ArrowUpTrayIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
  DocumentDuplicateIcon,
} from "@heroicons/react/24/outline";
import { ArrowLeftIcon, DocumentTextIcon } from "@heroicons/react/24/solid";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Database } from "@/types/supabase";
import dynamic from "next/dynamic";
import DashboardContainer from "@/app/components/DashboardContainer";

// Import rich text editor dynamically to avoid SSR issues
const ReactQuill = dynamic(() => import("react-quill"), { ssr: false });
import "react-quill/dist/quill.snow.css";

type Category = Database["public"]["Tables"]["categories"]["Row"];
type ContentItem = Database["public"]["Tables"]["content_items"]["Row"];
type ContentCategory =
  Database["public"]["Tables"]["content_categories"]["Row"];
type ErrorCode = Database["public"]["Tables"]["error_codes"]["Row"];

// Custom types for content item operations
type ContentItemUpdate = {
  title: string;
  description: string;
  content: string;
  content_type: "manufacturer_doc" | "field_solution";
  status: "draft" | "pending" | "published" | "rejected";
  language: string;
  updated_at: string;
  file_url?: string;
};

type ContentItemFileUpdate = {
  file_url: string;
};

type ContentCategoryInsert = {
  content_item_id: string;
  category_id: string;
};

type ErrorCodeInsert = {
  content_item_id: string;
  code: string;
};

type ErrorCodeUpdate = {
  code: string;
};

// Define content item schema for validation
const contentItemSchema = z.object({
  title: z
    .string()
    .min(5, "Title must be at least 5 characters")
    .max(100, "Title must not exceed 100 characters"),
  description: z
    .string()
    .min(10, "Description must be at least 10 characters")
    .max(500, "Description must not exceed 500 characters"),
  content: z.string().min(50, "Content must be at least 50 characters"),
  source_type: z.enum(["manufacturer_doc", "field_solution"]),
  status: z.enum(["published", "draft", "pending", "rejected"]),
  language: z.string(),
  selectedCategories: z.array(z.string()),
  errorCode: z.string().optional(),
});

type ContentItemFormData = z.infer<typeof contentItemSchema>;

// Quill modules configuration
const quillModules = {
  toolbar: [
    [{ header: [1, 2, 3, false] }],
    ["bold", "italic", "underline", "strike"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["link"],
    ["clean"],
  ],
};

export default function EditContentItem({
  params,
}: {
  params: { id: string };
}) {
  const router = useRouter();
  const { user, profile, isAdmin } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [contentItem, setContentItem] = useState<ContentItem | null>(null);
  const [contentCategories, setContentCategories] = useState<ContentCategory[]>(
    []
  );
  const [errorCode, setErrorCode] = useState<ErrorCode | null>(null);
  const [currentFileUrl, setCurrentFileUrl] = useState<string | null>(null);

  // Initialize the form
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<ContentItemFormData>({
    resolver: zodResolver(contentItemSchema),
    defaultValues: {
      source_type: "manufacturer_doc",
      status: "published",
      language: "en",
      selectedCategories: [],
    },
  });

  const sourceType = watch("source_type");

  // No need for manual redirect - DashboardContainer handles admin-only access

  // Fetch document and its categories
  useEffect(() => {
    const fetchContentItem = async () => {
      if (!params.id || !isAdmin || !user) {
        setIsLoading(false);
        return;
      }

      try {
        const { data: contentItemData, error: contentItemError } =
          await supabase
            .from("content_items")
            .select("*")
            .eq("id", params.id)
            .single();

        if (contentItemError) throw contentItemError;
        // Type assertion for content item data
        setContentItem(contentItemData as ContentItem);

        // Fetch categories
        const { data: catData, error: catError } = await supabase
          .from("categories")
          .select("*")
          .order("type")
          .order("name");

        if (catError) throw catError;
        setCategories(catData || []);

        // Fetch content item categories
        const { data: contentCatData, error: contentCatError } = await supabase
          .from("content_categories")
          .select("*")
          .eq("content_item_id", params.id);

        if (contentCatError) throw contentCatError;
        setContentCategories(contentCatData || []);

        // Fetch error code if any
        const { data: errorCodeData, error: errorCodeError } = await supabase
          .from("error_codes")
          .select("*")
          .eq("content_item_id", params.id)
          .single();

        if (!errorCodeError) {
          setErrorCode(errorCodeData);
        }

        // Set form values - Use type assertion to fix TypeScript errors
        const typedContentItemData = contentItemData as ContentItem;
        setValue("title", typedContentItemData.title);
        setValue("description", typedContentItemData.description || "");
        setValue("content", typedContentItemData.content || "");
        // Map content_type to source_type in the form
        setValue("source_type", typedContentItemData.content_type);
        setValue("status", typedContentItemData.status);
        setValue("language", typedContentItemData.language);

        // Type assertion for category data
        const typedContentCatData = contentCatData as ContentCategory[];
        setValue(
          "selectedCategories",
          typedContentCatData
            ? typedContentCatData.map((cc) => cc.category_id)
            : []
        );

        // Type assertion for error code data
        if (errorCodeData) {
          setValue("errorCode", (errorCodeData as ErrorCode).code);
        }

        // Set file URL if any
        if (typedContentItemData.file_url) {
          setCurrentFileUrl(typedContentItemData.file_url);
        }
      } catch (error: unknown) {
        console.error(
          "[AdminDocuments] Error fetching content item data:",
          error
        );
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to load content item"
        );
      } finally {
        setIsLoading(false);
      }
    };

    fetchContentItem();
  }, [isAdmin, params.id, setValue]);

  const onSubmit = async (data: Record<string, unknown>) => {
    if (!user || !isAdmin || !contentItem) {
      setErrorMessage("You must be an admin to edit content items");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      // Update content item
      const contentItemUpdate: ContentItemUpdate = {
        title: data.title as string,
        description: data.description as string,
        content: data.content as string,
        content_type: data.source_type as "manufacturer_doc" | "field_solution",
        status: data.status as "draft" | "pending" | "published" | "rejected",
        language: data.language as string,
        updated_at: new Date().toISOString(),
      };
      // Type assertion for Supabase client to resolve typing issues
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const typedClient = supabase as any;
      const { error: contentItemError } = await typedClient
        .from("content_items")
        .update(contentItemUpdate)
        .eq("id", contentItem.id);

      if (contentItemError) throw contentItemError;

      // Delete existing category associations
      // Type assertion for Supabase client to resolve typing issues
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const typedClientForDelete = supabase as any;
      const { error: deleteCatError } = await typedClientForDelete
        .from("content_categories")
        .delete()
        .eq("content_item_id", contentItem.id);

      if (deleteCatError) throw deleteCatError;

      // Add new categories
      if (
        data.selectedCategories &&
        Array.isArray(data.selectedCategories) &&
        data.selectedCategories.length > 0
      ) {
        const documentCategories: ContentCategoryInsert[] = (
          data.selectedCategories as string[]
        ).map((categoryId: string) => ({
          content_item_id: contentItem.id,
          category_id: categoryId,
        }));

        // Type assertion for Supabase client to resolve typing issues
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const typedClient = supabase as any;
        const { error: categoriesError } = await typedClient
          .from("content_categories")
          .insert(documentCategories);

        if (categoriesError) throw categoriesError;
      }

      // Handle error code
      if (errorCode) {
        if (data.errorCode) {
          // Update existing error code
          const errorCodeUpdate: ErrorCodeUpdate = {
            code: data.errorCode as string,
          };
          // Type assertion for Supabase client to resolve typing issues
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const typedClient = supabase as any;
          const { error: updateErrorCodeError } = await typedClient
            .from("error_codes")
            .update(errorCodeUpdate)
            .eq("id", errorCode.id);

          if (updateErrorCodeError) throw updateErrorCodeError;
        } else {
          // Delete error code if cleared
          // Type assertion for Supabase client to resolve typing issues
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const typedClientForDeleteCode = supabase as any;
          const { error: deleteErrorCodeError } = await typedClientForDeleteCode
            .from("error_codes")
            .delete()
            .eq("id", errorCode.id);

          if (deleteErrorCodeError) throw deleteErrorCodeError;
        }
      }

      // Update file URL if new file was uploaded
      if (file) {
        const fileExt = file.name.split(".").pop();
        const fileName = `${contentItem.id}_${Date.now()}.${fileExt}`;
        const filePath = `content_files/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("content_files")
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        // Get the public URL
        const { data: fileUrl } = supabase.storage
          .from("content_files")
          .getPublicUrl(filePath);

        // Update content item with file URL
        const fileUpdate: ContentItemFileUpdate = {
          file_url: fileUrl.publicUrl,
        };
        // Type assertion for Supabase client to resolve typing issues
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const typedClient = supabase as any;
        const { error: updateFileError } = await typedClient
          .from("content_items")
          .update(fileUpdate)
          .eq("id", contentItem.id);

        if (updateFileError) throw updateFileError;

        // Update local state
        setCurrentFileUrl(fileUrl.publicUrl);
      }

      // Show success message
      setSubmitSuccess(true);
    } catch (error: any) {
      console.error("[AdminDocuments] Error updating content item:", error);
      setErrorMessage(error.message || "Failed to update content item");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const quillModules = {
    toolbar: [
      [{ header: [1, 2, 3, false] }],
      ["bold", "italic", "underline", "strike"],
      [{ list: "ordered" }, { list: "bullet" }],
      ["link", "image", "code-block"],
      [{ color: [] }],
      ["clean"],
    ],
  };

  // Loading state handled by DashboardContainer

  // Return content item not found if it doesn't exist
  if (!contentItem) {
    return (
      <div className="rounded-lg bg-yellow-50 dark:bg-yellow-900/20 p-4">
        <div className="flex">
          <div className="shrink-0">
            <ExclamationCircleIcon
              className="h-5 w-5 text-yellow-400 dark:text-yellow-300"
              aria-hidden="true"
            />
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
              Content Item Not Found
            </h3>
            <div className="mt-2 text-sm text-yellow-700 dark:text-yellow-300">
              <p>
                The requested content item could not be found or may have been
                deleted.
              </p>
            </div>
            <div className="mt-4">
              <Link
                href="/dashboard/library"
                className="rounded-md bg-yellow-50 dark:bg-yellow-900/30 px-2 py-1.5 text-sm font-medium text-yellow-800 dark:text-yellow-200 hover:bg-yellow-100 dark:hover:bg-yellow-900/50"
              >
                Return to Content Library
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (submitSuccess) {
    return (
      <div className="rounded-lg bg-white dark:bg-gray-800 p-6 shadow">
        <div className="text-center">
          <CheckCircleIcon className="mx-auto h-12 w-12 text-green-500 dark:text-green-400" />
          <h3 className="mt-2 text-lg font-medium text-gray-900 dark:text-gray-100">
            Content Item Updated Successfully!
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            The changes have been saved.
          </p>
          <div className="mt-6 flex justify-center space-x-3">
            <button
              onClick={() => setSubmitSuccess(false)}
              className="inline-flex items-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Continue Editing
            </button>
            <Link
              href={`/dashboard/library/${contentItem.id}`}
              className="inline-flex items-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              View Document
            </Link>
            <Link
              href="/dashboard/library"
              className="inline-flex items-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Return to Library
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <DashboardContainer
      title="Edit Content Item"
      description="Modify the content item details and content"
      adminOnly={true}
    >
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Edit Content Item
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Modify the content item details and content
          </p>
        </div>
        <div className="flex space-x-3">
          <Link
            href={`/dashboard/library/${contentItem?.id}`}
            className="inline-flex items-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <DocumentTextIcon className="mr-2 h-4 w-4" aria-hidden="true" />
            View Document
          </Link>
          <Link
            href="/dashboard/library"
            className="inline-flex items-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <ArrowLeftIcon className="mr-2 h-4 w-4" aria-hidden="true" />
            Back to Library
          </Link>
        </div>
      </div>

      <div className="rounded-lg bg-white dark:bg-gray-800 p-6 shadow">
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

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <label
                htmlFor="title"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Document Title *
              </label>
              <input
                type="text"
                id="title"
                {...register("title")}
                className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500"
                placeholder="e.g., AC-500 Controller Manual"
                disabled={isSubmitting}
              />
              {errors.title && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.title.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="source_type"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Document Source *
              </label>
              <select
                id="source_type"
                {...register("source_type")}
                className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-900 dark:text-gray-100 [&>option]:bg-white [&>option]:dark:bg-gray-900 [&>option]:text-gray-900 [&>option]:dark:text-gray-100"
                disabled={isSubmitting}
              >
                <option value="manufacturer_doc">
                  Manufacturer Documentation
                </option>
                <option value="field_solution">Electrician Solution</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="description"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Brief Description *
            </label>
            <textarea
              id="description"
              {...register("description")}
              rows={3}
              className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500"
              placeholder="A short summary of what this document contains"
              disabled={isSubmitting}
            />
            {errors.description && (
              <p className="mt-1 text-sm text-red-600">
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
            <div className="mt-1 [&_.ql-toolbar]:bg-gray-50 [&_.ql-toolbar]:dark:bg-gray-700 [&_.ql-toolbar]:border-gray-300 [&_.ql-toolbar]:dark:border-gray-600 [&_.ql-container]:border-gray-300 [&_.ql-container]:dark:border-gray-600 [&_.ql-editor]:bg-white [&_.ql-editor]:dark:bg-gray-800 [&_.ql-editor]:text-gray-900 [&_.ql-editor]:dark:text-gray-100 [&_.ql-stroke]:dark:stroke-gray-400 [&_.ql-fill]:dark:fill-gray-400 [&_.ql-picker-label]:dark:text-gray-300">
              <Controller
                name="content"
                control={control}
                render={({ field }) => (
                  <ReactQuill
                    theme="snow"
                    modules={quillModules}
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="Enter the full content of the document here..."
                  />
                )}
              />
              {errors.content && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.content.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div>
              <label
                htmlFor="status"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Status *
              </label>
              <select
                id="status"
                {...register("status")}
                className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-900 dark:text-gray-100 [&>option]:bg-white [&>option]:dark:bg-gray-900 [&>option]:text-gray-900 [&>option]:dark:text-gray-100"
                disabled={isSubmitting}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="pending_review">Pending Review</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="language"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Language *
              </label>
              <select
                id="language"
                {...register("language")}
                className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-900 dark:text-gray-100 [&>option]:bg-white [&>option]:dark:bg-gray-900 [&>option]:text-gray-900 [&>option]:dark:text-gray-100"
                disabled={isSubmitting}
              >
                <option value="en">English</option>
                <option value="fr">French</option>
                <option value="es">Spanish</option>
                <option value="de">German</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="errorCode"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Error Code (optional)
              </label>
              <input
                type="text"
                id="errorCode"
                {...register("errorCode")}
                className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500"
                placeholder="e.g., E504, HVAC-001"
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Categories
            </label>
            <div className="mt-2 grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* Equipment Types */}
              <div className="rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 p-3">
                <h4 className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                  Equipment Types
                </h4>
                <div className="max-h-40 overflow-y-auto">
                  {categories
                    .filter((cat) => cat.type === "equipment_type")
                    .map((category) => (
                      <div key={category.id} className="flex items-start py-1">
                        <input
                          id={`category-${category.id}`}
                          type="checkbox"
                          value={category.id}
                          {...register("selectedCategories")}
                          className="h-4 w-4 rounded border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-blue-600 focus:ring-blue-500 dark:focus:ring-blue-400"
                        />
                        <label
                          htmlFor={`category-${category.id}`}
                          className="ml-2 block text-sm text-gray-700 dark:text-gray-300"
                        >
                          {category.name}
                        </label>
                      </div>
                    ))}
                  {categories.filter((cat) => cat.type === "equipment_type")
                    .length === 0 && (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      No equipment types defined
                    </p>
                  )}
                </div>
              </div>

              {/* Manufacturers */}
              <div className="rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 p-3">
                <h4 className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                  Manufacturers
                </h4>
                <div className="max-h-40 overflow-y-auto">
                  {categories
                    .filter((cat) => cat.type === "manufacturer")
                    .map((category) => (
                      <div key={category.id} className="flex items-start py-1">
                        <input
                          id={`category-${category.id}`}
                          type="checkbox"
                          value={category.id}
                          {...register("selectedCategories")}
                          className="h-4 w-4 rounded border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-blue-600 focus:ring-blue-500 dark:focus:ring-blue-400"
                        />
                        <label
                          htmlFor={`category-${category.id}`}
                          className="ml-2 block text-sm text-gray-700 dark:text-gray-300"
                        >
                          {category.name}
                        </label>
                      </div>
                    ))}
                  {categories.filter((cat) => cat.type === "manufacturer")
                    .length === 0 && (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      No manufacturers defined
                    </p>
                  )}
                </div>
              </div>

              {/* Error Severities */}
              <div className="rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 p-3">
                <h4 className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                  Error Severities
                </h4>
                <div className="max-h-40 overflow-y-auto">
                  {categories
                    .filter((cat) => cat.type === "error_severity")
                    .map((category) => (
                      <div key={category.id} className="flex items-start py-1">
                        <input
                          id={`category-${category.id}`}
                          type="checkbox"
                          value={category.id}
                          {...register("selectedCategories")}
                          className="h-4 w-4 rounded border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-blue-600 focus:ring-blue-500 dark:focus:ring-blue-400"
                        />
                        <label
                          htmlFor={`category-${category.id}`}
                          className="ml-2 block text-sm text-gray-700 dark:text-gray-300"
                        >
                          {category.name}
                        </label>
                      </div>
                    ))}
                  {categories.filter((cat) => cat.type === "error_severity")
                    .length === 0 && (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      No error severities defined
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="file"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Attachment
            </label>
            <div className="mt-1">
              {currentFileUrl && !file && (
                <div className="mb-2 flex items-center">
                  <DocumentDuplicateIcon className="mr-2 h-5 w-5 text-blue-500 dark:text-blue-400" />
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    Current file:{" "}
                  </span>
                  <a
                    href={currentFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline"
                  >
                    View current attachment
                  </a>
                </div>
              )}
              <div className="flex items-center">
                <input
                  type="file"
                  id="file"
                  onChange={handleFileChange}
                  className="block w-full text-sm text-gray-500 dark:text-gray-400 file:mr-4 file:rounded-md file:border-0 file:bg-blue-50 dark:file:bg-blue-900/30 file:py-2 file:px-4 file:text-sm file:font-semibold file:text-blue-700 dark:file:text-blue-400 hover:file:bg-blue-100 dark:hover:file:bg-blue-900/50"
                  disabled={isSubmitting}
                />
                {file && (
                  <span className="ml-2 text-sm text-gray-500 dark:text-gray-400">
                    {file.name} ({Math.round(file.size / 1024)} KB)
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {currentFileUrl
                  ? "Upload a new file to replace the existing attachment"
                  : "Upload PDF files, diagrams, or schematics related to this document"}
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <Link
              href="/dashboard/library"
              className="mr-3 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 py-2 px-4 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Cancel
            </Link>
            <button
              type="submit"
              className="inline-flex items-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <svg
                    className="mr-3 -ml-1 h-5 w-5 animate-spin text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </button>
          </div>
        </form>
      </div>
    </DashboardContainer>
  );
}
