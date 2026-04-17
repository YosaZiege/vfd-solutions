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
  ArrowPathIcon as Spinner
} from '@heroicons/react/24/outline';
import DashboardContainer from '@/app/components/DashboardContainer';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { fixedUpload } from '@/lib/upload-fix';

// Define document schema for validation - removed content, status, and errorSeverity
const documentSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(100, 'Title must not exceed 100 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters').max(500, 'Description must not exceed 500 characters'),
  language: z.string(), 
  equipmentType: z.string().optional(),
  manufacturer: z.string().optional(),
  errorCode: z.string().optional(),
});

type DocumentFormData = z.infer<typeof documentSchema>;
type Category = any;

export default function AddDocumentPage() {
  const router = useRouter();
  const { user, profile, isAdmin } = useAuth();

  // Form submission states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [ingestionProgress, setIngestionProgress] = useState<string>("");

  // Categories for form
  const [categories, setCategories] = useState<Category[]>([]);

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
      language: 'en',
      equipmentType: '',
      manufacturer: '',
    }
  });

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      if (!isAdmin) return;

      try {
        const { data, error } = await supabase
          .from("categories")
          .select("*")
          .order("type")
          .order("name");

        if (error) throw error;
        setCategories(data || []);
      } catch (error: any) {
        console.error("[NewDocument] Error fetching categories:", error);
        setErrorMessage("Failed to load categories");
      }
    };

    fetchCategories();
  }, [isAdmin]);

  const onSubmit = async (data: DocumentFormData) => {
    if (!user || !isAdmin) {
      setErrorMessage("You must be an admin to add documents");
      return;
    }

    // Validate that a PDF file is provided
    if (!file) {
      setErrorMessage('Please upload a PDF file. This field is required.');
      return;
    }

    // Validate file type
    if (file.type !== 'application/pdf') {
      setErrorMessage('Only PDF files are allowed.');
      return;
    }

    // Validate that a PDF file is provided
    if (!file) {
      setErrorMessage('Please upload a PDF file. This field is required.');
      return;
    }

    // Validate file type
    if (file.type !== 'application/pdf') {
      setErrorMessage('Only PDF files are allowed.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      // Insert content item using the unified table - removed content and status fields
      const contentItem = {
        title: data.title,
        description: data.description,
        content: '', // Empty since we removed the content field
        content_type: 'manufacturer_doc',
        status: 'published', // Always published for official documentation
        language: data.language,
        created_by: user.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data: newContent, error: contentError } = await (
        supabase.from("content_items") as any
      )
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
      
      // Insert categories if any are selected
      if (contentCategories.length > 0) {
        const { error: categoriesError } = await (
          supabase.from("content_categories") as any
        ).insert(contentCategories);

        if (categoriesError) throw categoriesError;
      }

      // Upload PDF file (required)
      console.log('[NewDocument] Uploading file:', file.name);
      
      // Use simplified fixed upload function
      const uploadResult = await fixedUpload(file, newContent.id);
      
      if (!uploadResult.success) {
        // If upload fails, delete the content item and show error
        await supabase.from('content_items').delete().eq('id', newContent.id);
        throw new Error(`File upload failed: ${uploadResult.error?.message || 'Unknown error'}`);
      }
      
      console.log('[NewDocument] File uploaded successfully!');
      console.log('[NewDocument] Public URL:', uploadResult.publicUrl);
      
      // Update content with file URL
      const { error: updateError } = await (supabase
        .from('content_items') as any)
        .update({ 
          file_url: uploadResult.publicUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', newContent.id);

      if (updateError) {
        // If updating file URL fails, delete the content item
        await supabase.from('content_items').delete().eq('id', newContent.id);
        throw new Error(`Failed to save file URL: ${updateError.message}`);
      }

      // Ingest PDF document if it's a PDF file (async, non-blocking)
      if (file.type === 'application/pdf') {
        // Fire and forget - ingestion happens in background
        const formData = new FormData();
        formData.append('file', file);
        formData.append('contentItemId', newContent.id);
        formData.append('pagesPerChunk', '10');
        formData.append('strategy', 'fast');

        console.log('[NewDocument] Starting background ingestion for:', newContent.id);

        // Start ingestion in background with timeout (don't await)
        const timeoutId = setTimeout(() => {
          console.warn('[NewDocument] Ingestion timeout - this may take a while');
          setIngestionProgress('Document processing is taking longer than expected. It will continue in the background.');
        }, 30000); // 30 second warning

        fetch('/api/documents/ingest', {
          method: 'POST',
          body: formData,
          signal: AbortSignal.timeout(300000), // 5 minute total timeout
        })
          .then(response => {
            clearTimeout(timeoutId);
            if (!response.ok) {
              return response.json().then(err => {
                throw new Error(err.details || err.error || 'Ingestion failed');
              }).catch(() => {
                throw new Error(`Server error: ${response.status}`);
              });
            }
            return response.json();
          })
          .then(result => {
            console.log('[NewDocument] Background ingestion completed:', result);
            setIngestionProgress('Document processed successfully! It is now searchable.');
          })
          .catch(err => {
            clearTimeout(timeoutId);
            console.error('[NewDocument] Background ingestion error:', err);
            console.error('[NewDocument] Document ID:', newContent.id);
            console.error('[NewDocument] Error details:', err.message);
            
            // Update UI with error but don't fail the whole upload
            if (err.name === 'TimeoutError' || err.name === 'AbortError') {
              setIngestionProgress('Document uploaded but processing timed out. You can try re-uploading or contact support.');
            } else {
              setIngestionProgress('Document uploaded but processing failed. The document is saved but may not be searchable.');
            }
          });

        // Inform user it will process in background
        setIngestionProgress('Document will be processed in the background for search functionality.');
      }

      // Reset form and show success message
      reset();
      setFile(null);
      setSubmitSuccess(true);
    } catch (error: any) {
      console.error("[NewDocument] Error submitting document:", error);
      setErrorMessage(error.message || "Failed to submit document");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];

      // Validate file type
      if (selectedFile.type !== 'application/pdf') {
        setErrorMessage('Please upload a PDF file only. Other file types are not supported.');
        setFile(null);
        e.target.value = ''; // Reset the input
        return;
      }

      // Validate file size (e.g., max 50MB)
      const maxSizeInBytes = 50 * 1024 * 1024; // 50MB
      if (selectedFile.size > maxSizeInBytes) {
        setErrorMessage('File size must be less than 50MB. Please upload a smaller file.');
        setFile(null);
        e.target.value = ''; // Reset the input
        return;
      }

      setFile(selectedFile);
      setErrorMessage(''); // Clear any previous errors
    }
  };

  if (submitSuccess) {
    return (
      <DashboardContainer adminOnly={true}>
        <div className="rounded-lg bg-white dark:bg-gray-800 p-6 shadow">
          <div className="text-center">
            <CheckCircleIcon className="mx-auto h-12 w-12 text-green-500" />
            <h3 className="mt-2 text-lg font-medium text-gray-900 dark:text-gray-100">
              Document Added Successfully!
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              The document has been published to the knowledge library.
            </p>
            {ingestionProgress && (
              <div className="mt-4 rounded-md bg-blue-50 dark:bg-blue-900/30 p-4">
                <div className="flex items-start">
                  <svg
                    className="h-5 w-5 text-blue-400 mr-2 shrink-0"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <p className="text-sm text-blue-700 dark:text-blue-400">
                    {ingestionProgress}
                  </p>
                </div>
              </div>
            )}
            <div className="mt-6 flex justify-center space-x-3">
              <button
                onClick={() => {
                  setSubmitSuccess(false);
                  setIngestionProgress("");
                  reset();
                }}
                className="inline-flex items-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Add Another Document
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
      title="Add New Official Documentation"
      description="Add manufacturer documentation or official reference materials"
      adminOnly={true}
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
              Document Title *
            </label>
            <input
              type="text"
              id="title"
              {...register("title")}
              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 dark:text-gray-100 dark:bg-gray-900 sm:text-sm"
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
            <label htmlFor="language" className="block text-sm font-medium text-gray-700">
              Language *
            </label>
            <select
              id="language"
              {...register('language')}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 sm:text-sm"
              disabled={isSubmitting}
            >
              <option value="en">English</option>
              <option value="fr">French</option>
              <option value="es">Spanish</option>
              <option value="de">German</option>
            </select>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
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
                  .filter(cat => cat.type === 'manufacturer')
                  .map(category => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="file" className="block text-sm font-medium text-gray-700">
              PDF Document * (Required)
            </label>
            <div className="mt-1 flex items-center">
              <input
                type="file"
                id="file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                className="block w-full text-sm text-gray-500 file:mr-4 file:rounded-md file:border-0 file:bg-blue-50 file:py-2 file:px-4 file:text-sm file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
                disabled={isSubmitting}
                required
              />
              {file && (
                <span className="ml-2 text-sm text-gray-500 dark:text-gray-400">
                  {file.name} ({Math.round(file.size / 1024)} KB)
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-gray-500">
              PDF file is required. The document will be automatically processed in the background (usually 1-2 minutes) for intelligent search.
            </p>
          </div>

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
              className="inline-flex justify-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 py-2 px-4 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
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
                  Upload Document
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </DashboardContainer>
  );
}
