"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowUpTrayIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  ArrowPathIcon as Spinner,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import dynamic from "next/dynamic";
import DashboardContainer from "@/app/components/DashboardContainer";
import "../submissions.css"; // We'll create this CSS file for styling

// Create a custom editor component using a textarea instead of ReactQuill
// This avoids the findDOMNode issue entirely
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
        <div className="rich-text-editor border border-gray-300 dark:border-gray-600 rounded-md overflow-hidden">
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
    loading: () => (
      <p className="p-4 text-gray-500 dark:text-gray-400">Loading editor...</p>
    ),
  }
);

// Define the form validation schema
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
    .min(50, "Solution content must be at least 50 characters"),
  equipmentType: z.string().optional(),
  manufacturer: z.string().optional(),
  errorCode: z.string().optional(),
  errorSeverity: z.string().optional(),
  language: z.string().optional(),
});

type SolutionFormData = z.infer<typeof solutionSchema>;

interface Category {
  id: string;
  name: string;
  type: string;
  created_at: string;
}

export default function SubmitSolutionForm() {
  const router = useRouter();
  const { user, profile } = useAuth();

  // Form submission states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);

  // Categories for form
  const [categories, setCategories] = useState<{
    equipmentTypes: Category[];
    manufacturers: Category[];
    errorSeverities: Category[];
  }>({
    equipmentTypes: [],
    manufacturers: [],
    errorSeverities: [],
  });

  // Initialize the form
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    reset,
  } = useForm<SolutionFormData>({
    resolver: zodResolver(solutionSchema),
    defaultValues: {
      language: "en",
    },
  });

  // Fetch categories on component mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const { data: equipmentTypes } = await supabase
          .from("categories")
          .select("*")
          .eq("type", "equipment_type");

        const { data: manufacturers } = await supabase
          .from("categories")
          .select("*")
          .eq("type", "manufacturer");

        const { data: errorSeverities } = await supabase
          .from("categories")
          .select("*")
          .eq("type", "error_severity");

        setCategories({
          equipmentTypes: equipmentTypes || [],
          manufacturers: manufacturers || [],
          errorSeverities: errorSeverities || [],
        });
      } catch (error) {
        console.error("[NewSubmission] Error fetching categories:", error);
      }
    };

    fetchCategories();
  }, []);

  const onSubmit = async (data: SolutionFormData) => {
    if (!user || !profile) {
      setErrorMessage("You must be logged in to submit a solution");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      // Prepare the submission data
      let filePublicUrl = null;

      // Upload file if provided
      if (file) {
        const fileExt = file.name.split(".").pop();
        const fileName = `${Date.now()}_${Math.random()
          .toString(36)
          .substring(2, 15)}.${fileExt}`;
        const filePath = `solutions/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("document_files")
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        // Get the public URL
        const { data: fileUrl } = supabase.storage
          .from("document_files")
          .getPublicUrl(filePath);

        filePublicUrl = fileUrl.publicUrl;
      }

      // Create submission
      const submissionData = {
        title: data.title,
        description: data.description,
        content: data.content,
        file_url: filePublicUrl || undefined,
        submitted_by: user.id,
        status: "pending",
        created_at: new Date().toISOString(),
      };

      // Insert into submissions table
      const { error: submissionError } = await supabase
        .from("submissions")
        .insert(submissionData as any);

      if (submissionError) throw submissionError;

      // Reset form and show success message
      reset();
      setFile(null);
      setSubmitSuccess(true);

      // After a successful submission, redirect to the submissions list after a short delay
      setTimeout(() => {
        router.push("/dashboard/submissions");
      }, 2000);
    } catch (error: any) {
      console.error("[NewSubmission] Error submitting solution:", error);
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

  if (!user || !profile) {
    return (
      <div className="rounded-lg bg-white dark:bg-gray-800 p-6 shadow">
        <div className="text-center">
          <ExclamationCircleIcon className="mx-auto h-12 w-12 text-yellow-400" />
          <h3 className="mt-2 text-lg font-medium text-gray-900 dark:text-gray-100">
            Authentication Required
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            You must be logged in to submit a solution.
          </p>
          <div className="mt-6">
            <Link
              href="/login"
              className="inline-flex items-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Log in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <DashboardContainer
      title="Submit New Solution"
      description="Share your expertise by submitting a solution"
    >
      <div className="rounded-lg bg-white dark:bg-gray-800 p-6 shadow">
        {submitSuccess && (
          <div className="mb-4 rounded-md bg-green-50 dark:bg-green-900/20 p-4">
            <div className="flex">
              <div className="shrink-0">
                <CheckCircleIcon
                  className="h-5 w-5 text-green-500 dark:text-green-400"
                  aria-hidden="true"
                />
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-green-800 dark:text-green-200">
                  Success!
                </h3>
                <div className="mt-2 text-sm text-green-700 dark:text-green-300">
                  <p>
                    Your solution has been submitted for review. Redirecting to
                    submissions list...
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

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
              placeholder="e.g., How to fix error code E4 on Brand X controller"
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
                      placeholder="Provide detailed steps to solve the problem..."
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
              <option value="">-- Select Manufacturer --</option>
              {categories.manufacturers.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="equipmentType"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Equipment Type
            </label>
            <select
              id="equipmentType"
              {...register("equipmentType")}
              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 dark:bg-gray-900 sm:text-sm"
              disabled={isSubmitting}
            >
              <option value="">-- Select Equipment Type --</option>
              {categories.equipmentTypes.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="errorCode"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Error Code
            </label>
            <input
              type="text"
              id="errorCode"
              {...register("errorCode")}
              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 dark:bg-gray-900 sm:text-sm"
              placeholder="e.g., E4, F506"
              disabled={isSubmitting}
            />
          </div>

          <div>
            <label
              htmlFor="errorSeverity"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Error Severity
            </label>
            <select
              id="errorSeverity"
              {...register("errorSeverity")}
              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 dark:bg-gray-900 sm:text-sm"
              disabled={isSubmitting}
            >
              <option value="">-- Select Severity --</option>
              {categories.errorSeverities.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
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
              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 dark:bg-gray-900 sm:text-sm"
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
              Upload related diagrams, images, or additional documentation (PDF,
              JPG, PNG)
            </p>
          </div>

          <div className="rounded-md bg-yellow-50 p-4">
            <div className="flex">
              <div className="shrink-0">
                <ExclamationCircleIcon
                  className="h-5 w-5 text-yellow-400"
                  aria-hidden="true"
                />
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-yellow-800">
                  Submission Notice
                </h3>
                <div className="mt-2 text-sm text-yellow-700">
                  <p>
                    Your solution will be reviewed by our admin team before
                    being published. Please ensure your solution is accurate,
                    clear, and follows industry best practices.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Link
              href="/dashboard/submissions"
              className="mr-3 rounded-md border border-gray-300 bg-white py-2 px-4 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Cancel
            </Link>
            <button
              type="submit"
              className="inline-flex justify-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 py-2 px-4 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Spinner className="h-4 w-4 mr-2" />
                  Submitting...
                </>
              ) : (
                "Submit Solution"
              )}
            </button>
          </div>
        </form>
      </div>
    </DashboardContainer>
  );
}
