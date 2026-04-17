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
import DashboardContainer from "@/app/components/DashboardContainer";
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

// Define solution schema for validation
const solutionSchema = z.object({
  title: z
    .string()
    .min(5, "Title must be at least 5 characters")
    .max(100, "Title must not exceed 100 characters"),
  description: z
    .string()
    .min(10, "Description must be at least 10 characters")
    .max(500, "Description must not exceed 500 characters"),
  content: z
    .string()
    .min(50, "Solution details must be at least 50 characters"),
  equipmentType: z.string().optional(),
  manufacturer: z.string().optional(),
  errorSeverity: z.string().optional(),
  errorCode: z.string().optional(),
});

type SolutionFormData = z.infer<typeof solutionSchema>;
type Category = any;

export default function AddSolutionPage() {
  const router = useRouter();
  const { user, profile, isAdmin } = useAuth();

  // Form submission states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);

  // Categories for form
  const [categories, setCategories] = useState<Category[]>([]);

  // Initialize the form
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    reset,
  } = useForm<SolutionFormData>({
    resolver: zodResolver(solutionSchema) as any,
    defaultValues: {
      equipmentType: "",
      manufacturer: "",
      errorSeverity: "",
    },
  });

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const { data, error } = await supabase
          .from("categories")
          .select("*")
          .order("type")
          .order("name");

        if (error) throw error;
        setCategories(data || []);
      } catch (error: any) {
        console.error("[NewSolution] Error fetching categories:", error);
        setErrorMessage("Failed to load categories");
      }
    };

    fetchCategories();
  }, []);

  const onSubmit = async (data: SolutionFormData) => {
    if (!user) {
      setErrorMessage("You must be logged in to submit a solution");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      // Insert content item using the unified table
      const contentItem = {
        title: data.title,
        description: data.description,
        content: data.content,
        content_type: "field_solution",
        status: isAdmin ? "published" : "pending", // Admin submissions are auto-published, user submissions need review
        language: "en",
        created_by: user.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: newContent, error: contentError } = await (supabase as any)
        .from("content_items")
        .insert(contentItem)
        .select()
        .single();

      if (contentError) throw contentError;

      // Create an array to hold content categories
      const contentCategories = [];

      // Add equipment type if selected
      if (data.equipmentType && data.equipmentType !== "") {
        contentCategories.push({
          content_id: newContent.id,
          category_id: data.equipmentType,
        });
      }

      // Add manufacturer if selected
      if (data.manufacturer && data.manufacturer !== "") {
        contentCategories.push({
          content_id: newContent.id,
          category_id: data.manufacturer,
        });
      }

      // Add error severity if selected
      if (data.errorSeverity && data.errorSeverity !== "") {
        contentCategories.push({
          content_id: newContent.id,
          category_id: data.errorSeverity,
        });
      }

      // Insert categories if any are selected
      if (contentCategories.length > 0) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { error: categoriesError } = await (supabase as any)
          .from("content_categories")
          .insert(contentCategories);

        if (categoriesError) throw categoriesError;
      }

      // Upload file if provided
      if (file) {
        const fileExt = file.name.split(".").pop();
        const fileName = `${newContent.id}_${Date.now()}.${fileExt}`;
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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { error: updateError } = await (supabase as any)
          .from("content_items")
          .update({
            file_url: fileUrl.publicUrl,
            updated_at: new Date().toISOString(),
          })
          .eq("id", newContent.id);

        if (updateError) throw updateError;
      }

      // Reset form and show success message
      reset();
      setFile(null);
      setSubmitSuccess(true);
    } catch (error: any) {
      console.error("[NewSolution] Error submitting solution:", error);
      setErrorMessage(error.message || "Failed to submit solution");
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
      <DashboardContainer>
        <div className="rounded-lg bg-white dark:bg-gray-800 p-6 shadow">
          <div className="text-center">
            <CheckCircleIcon className="mx-auto h-12 w-12 text-green-500" />
            <h3 className="mt-2 text-lg font-medium text-gray-900 dark:text-gray-100">
              {isAdmin
                ? "Solution Added Successfully!"
                : "Solution Submitted Successfully!"}
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {isAdmin
                ? "The solution has been published to the knowledge library."
                : "Your solution has been submitted for review. Thank you for your contribution!"}
            </p>
            <div className="mt-6 flex justify-center space-x-3">
              <button
                onClick={() => {
                  setSubmitSuccess(false);
                  reset();
                }}
                className="inline-flex items-center rounded-md border border-transparent bg-green-600 dark:bg-green-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-green-700 dark:hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
              >
                Add Another Solution
              </button>
              <Link
                href="/dashboard/library"
                className="inline-flex items-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Return to Library
              </Link>
            </div>
          </div>
        </div>
      </DashboardContainer>
    );
  }

  return (
    <DashboardContainer
      title="Add Field Solution"
      description="Share your expertise and solutions with other electricians"
    >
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
          <div>
            <label
              htmlFor="title"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Solution Title *
            </label>
            <input
              type="text"
              id="title"
              {...register("title")}
              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 dark:bg-gray-900 sm:text-sm"
              placeholder="e.g., How to fix E504 error on AC-500 Controller"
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
              htmlFor="description"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Brief Description *
            </label>
            <textarea
              id="description"
              {...register("description")}
              rows={3}
              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 dark:bg-gray-900 sm:text-sm"
              placeholder="A short summary of the problem and your solution"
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
              Solution Details *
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
                      placeholder="Explain the problem and your solution in detail. Include step-by-step instructions..."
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

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {/* Equipment Type */}
            <div>
              <label
                htmlFor="equipment_type"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Equipment Type
              </label>
              <select
                id="equipment_type"
                {...register("equipmentType")}
                className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 dark:bg-gray-900 sm:text-sm"
                disabled={isSubmitting}
              >
                <option value="">Select equipment type</option>
                {categories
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
                className="block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Manufacturer
              </label>
              <select
                id="manufacturer"
                {...register("manufacturer")}
                className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 dark:bg-gray-900 sm:text-sm"
                disabled={isSubmitting}
              >
                <option value="">Select manufacturer</option>
                {categories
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
                className="block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Error Severity
              </label>
              <select
                id="error_severity"
                {...register("errorSeverity")}
                className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 dark:bg-gray-900 sm:text-sm"
                disabled={isSubmitting}
              >
                <option value="">Select error severity</option>
                {categories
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
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Attachment (optional)
            </label>
            <div className="mt-1 flex items-center">
              <input
                type="file"
                id="file"
                onChange={handleFileChange}
                className="block w-full text-sm text-gray-500 file:mr-4 file:rounded-md file:border-0 file:bg-blue-50 file:py-2 file:px-4 file:text-sm file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
                disabled={isSubmitting}
              />
              {file && (
                <span className="ml-2 text-sm text-gray-500 dark:text-gray-400">
                  {file.name} ({Math.round(file.size / 1024)} KB)
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Upload images, diagrams, or documentation related to your solution
            </p>
          </div>

          {!isAdmin && (
            <div className="rounded-md bg-blue-50 dark:bg-blue-900/20 p-4">
              <div className="flex">
                <div className="shrink-0">
                  <ExclamationCircleIcon
                    className="h-5 w-5 text-blue-400 dark:text-blue-300"
                    aria-hidden="true"
                  />
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-blue-800 dark:text-blue-200">
                    Submission Notice
                  </h3>
                  <div className="mt-2 text-sm text-blue-700 dark:text-blue-300">
                    <p>
                      Your solution will be reviewed by our team before being
                      published to the knowledge base. Thank you for
                      contributing to our community!
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => router.push("/dashboard/library")}
              className="mr-3 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 py-2 px-4 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex justify-center rounded-md border border-transparent bg-green-600 dark:bg-green-700 py-2 px-4 text-sm font-medium text-white shadow-sm hover:bg-green-700 dark:hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Spinner className="h-4 w-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <ArrowUpTrayIcon className="-ml-1 mr-2 h-5 w-5" />
                  Submit Solution
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </DashboardContainer>
  );
}
