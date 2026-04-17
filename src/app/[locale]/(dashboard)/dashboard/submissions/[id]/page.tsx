"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import DashboardContainer from "@/app/components/DashboardContainer";
import Link from "next/link";
import {
  DocumentTextIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  UserIcon,
  ArrowLeftIcon,
  ExclamationCircleIcon,
  DocumentArrowDownIcon,
} from "@heroicons/react/24/outline";
import { Database } from "@/types/supabase";

// Define submission type since it's not in generated types
type Submission = {
  id: string;
  title: string;
  description: string;
  content: string;
  status: "pending" | "approved" | "rejected";
  submitted_by: string;
  feedback?: string | null;
  approved_by?: string | null;
  file_url?: string | null;
  created_at: string;
  updated_at: string;
  profiles?: Database["public"]["Tables"]["profiles"]["Row"];
};

export default function SubmissionDetail({
  params,
}: {
  params: { id: string };
}) {
  // Get the submission ID directly from params
  const { id: submissionId } = params;
  const router = useRouter();
  const { user, profile, isAdmin } = useAuth();
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [showFeedbackInput, setShowFeedbackInput] = useState(false);

  useEffect(() => {
    const fetchSubmission = async () => {
      if (!isAdmin) {
        router.push("/dashboard");
        return;
      }

      setIsLoading(true);
      setErrorMessage("");

      try {
        const { data, error } = await supabase
          .from("submissions")
          .select(
            `
            *,
            profiles:submitted_by(*)
          `
          )
          .eq("id", submissionId)
          .single();

        if (error) throw error;
        setSubmission((data as Submission) || null);
      } catch (error: any) {
        console.error("[Submission] Error fetching submission:", error);
        setErrorMessage(error.message || "Failed to load submission");
      } finally {
        setIsLoading(false);
      }
    };

    fetchSubmission();
  }, [submissionId, isAdmin, router]);

  const handleApproveSubmission = async () => {
    if (isProcessing) return;

    setIsProcessing(true);

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any)
        .from("submissions")
        .update({
          status: "approved",
          approved_by: user?.id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", submissionId);

      if (error) throw error;

      // Update local state
      if (submission) {
        setSubmission({
          ...submission,
          status: "approved",
        });
      }
    } catch (error: any) {
      console.error("[Submission] Error approving submission:", error);
      setErrorMessage("Failed to approve submission. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRejectSubmission = async () => {
    if (isProcessing || !feedbackMessage) return;

    setIsProcessing(true);

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any)
        .from("submissions")
        .update({
          status: "rejected",
          feedback: feedbackMessage,
          updated_at: new Date().toISOString(),
        })
        .eq("id", submissionId);

      if (error) throw error;

      // Update local state
      if (submission) {
        setSubmission({
          ...submission,
          status: "rejected",
          feedback: feedbackMessage,
        });
      }

      // Reset feedback form
      setShowFeedbackInput(false);
      setFeedbackMessage("");
    } catch (error: any) {
      console.error("[Submission] Error rejecting submission:", error);
      setErrorMessage("Failed to reject submission. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <DashboardContainer
      title="Submission Details"
      description="Review submission details and manage approval"
      adminOnly={true}
    >
      <div className="mb-4">
        <button
          onClick={() => router.push("/dashboard/submissions")}
          className="inline-flex items-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          <ArrowLeftIcon className="mr-2 h-4 w-4" />
          Back to Submissions
        </button>
      </div>

      {errorMessage && (
        <div className="mb-6 rounded-md bg-red-50 dark:bg-red-900/20 p-4">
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

      {isLoading ? (
        <div className="flex justify-center rounded-lg bg-white dark:bg-gray-800 p-8 shadow">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 dark:border-blue-400 border-t-transparent"></div>
        </div>
      ) : submission ? (
        <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
          {/* Submission Header */}
          <div className="border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-5 sm:px-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-100">
                  {submission.title || "Untitled Submission"}
                </h3>
                <p className="mt-1 max-w-2xl text-sm text-gray-500 dark:text-gray-400">
                  Submitted by{" "}
                  {submission.profiles?.full_name || "Unknown User"} on{" "}
                  {new Date(submission.created_at).toLocaleDateString()}
                </p>
              </div>
              <span
                className={`inline-flex items-center rounded-full px-3 py-0.5 text-sm font-medium ${
                  submission.status === "pending"
                    ? "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-400"
                    : submission.status === "approved"
                    ? "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400"
                    : "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400"
                }`}
              >
                {submission.status === "pending"
                  ? "Pending"
                  : submission.status === "approved"
                  ? "Approved"
                  : "Rejected"}
              </span>
            </div>
          </div>

          {/* Submission Content */}
          <div className="px-4 py-5 sm:p-6">
            <div className="mb-6">
              <h4 className="text-base font-medium text-gray-900 dark:text-gray-100">
                Description
              </h4>
              <p className="mt-2 whitespace-pre-line text-sm text-gray-500 dark:text-gray-400">
                {submission.description || "No description provided"}
              </p>
            </div>

            <div className="mb-6">
              <h4 className="text-base font-medium text-gray-900 dark:text-gray-100">
                Content
              </h4>
              <div className="mt-2 overflow-x-auto rounded-md bg-gray-50 p-4">
                <pre className="whitespace-pre-wrap text-sm text-gray-800">
                  {submission.content || "No content provided"}
                </pre>
              </div>
            </div>

            {submission.file_url && (
              <div className="mb-6">
                <h4 className="text-base font-medium text-gray-900 dark:text-gray-100">
                  Attachment
                </h4>
                <div className="mt-2">
                  <a
                    href={submission.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                  >
                    <DocumentArrowDownIcon className="mr-2 h-5 w-5 text-gray-400" />
                    Download Attachment
                  </a>
                </div>
              </div>
            )}

            {submission.feedback && (
              <div className="mb-6">
                <h4 className="text-base font-medium text-gray-900 dark:text-gray-100">
                  Feedback
                </h4>
                <div className="mt-2 rounded-md bg-gray-50 p-4">
                  <p className="text-sm text-gray-800">{submission.feedback}</p>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          {submission.status === "pending" && (
            <div className="border-t border-gray-200 px-4 py-5 sm:px-6">
              <div className="flex flex-col space-y-3 sm:flex-row sm:space-x-3 sm:space-y-0">
                <button
                  onClick={handleApproveSubmission}
                  disabled={isProcessing}
                  className="inline-flex items-center justify-center rounded-md border border-transparent bg-green-600 dark:bg-green-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-green-700 dark:hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-50"
                >
                  {isProcessing ? (
                    <ClockIcon className="mr-2 h-5 w-5 animate-spin" />
                  ) : (
                    <CheckCircleIcon className="mr-2 h-5 w-5" />
                  )}
                  Approve Submission
                </button>

                {showFeedbackInput ? (
                  <div className="flex w-full flex-col space-y-2">
                    <textarea
                      value={feedbackMessage}
                      onChange={(e) => setFeedbackMessage(e.target.value)}
                      placeholder="Enter feedback for rejection"
                      rows={3}
                      className="block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                    />
                    <div className="flex space-x-2">
                      <button
                        onClick={handleRejectSubmission}
                        disabled={isProcessing || !feedbackMessage}
                        className="inline-flex items-center justify-center rounded-md border border-transparent bg-red-600 dark:bg-red-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-red-700 dark:hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:opacity-50"
                      >
                        {isProcessing ? (
                          <ClockIcon className="mr-2 h-5 w-5 animate-spin" />
                        ) : (
                          <XCircleIcon className="mr-2 h-5 w-5" />
                        )}
                        Submit Rejection
                      </button>
                      <button
                        onClick={() => {
                          setShowFeedbackInput(false);
                          setFeedbackMessage("");
                        }}
                        className="inline-flex items-center justify-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowFeedbackInput(true)}
                    disabled={isProcessing}
                    className="inline-flex items-center justify-center rounded-md border border-transparent bg-red-100 px-4 py-2 text-sm font-medium text-red-700 shadow-sm hover:bg-red-200 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:opacity-50"
                  >
                    <XCircleIcon className="mr-2 h-5 w-5" />
                    Reject with Feedback
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-lg bg-white dark:bg-gray-800 p-6 text-center shadow">
          <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-gray-100">
            Submission not found
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            The submission you&apos;re looking for does not exist or has been
            removed.
          </p>
          <div className="mt-6">
            <Link
              href="/dashboard/submissions"
              className="inline-flex items-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Go to Submissions
            </Link>
          </div>
        </div>
      )}
    </DashboardContainer>
  );
}
