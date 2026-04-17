"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import DashboardContainer from "@/app/components/DashboardContainer";
import {
  ChartBarIcon,
  DocumentTextIcon,
  UserIcon,
  ChatBubbleLeftRightIcon,
  ArrowTrendingUpIcon,
  ClockIcon,
  ExclamationCircleIcon,
} from "@heroicons/react/24/outline";
import { Database } from "@/types/supabase";

interface AnalyticsSummary {
  totalDocuments: number;
  totalUsers: number;
  totalViews: number;
  aiInteractions: number;
  recentlyUpdated: { id: string; title: string; updated_at: string }[];
  popularDocuments: { id: string; title: string; view_count: number }[];
  documentsByType: { type: string; count: number }[];
  submissionsByMonth: { month: string; count: number }[];
}

export default function AnalyticsPage() {
  const router = useRouter();
  const { user, profile, isAdmin } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [analytics, setAnalytics] = useState<AnalyticsSummary>({
    totalDocuments: 0,
    totalUsers: 0,
    totalViews: 0,
    aiInteractions: 0,
    recentlyUpdated: [],
    popularDocuments: [],
    documentsByType: [],
    submissionsByMonth: [],
  });

  // DashboardContainer handles admin-only access control

  // Fetch analytics data
  useEffect(() => {
    const fetchAnalytics = async () => {
      if (!isAdmin) return;

      setIsLoading(true);
      setErrorMessage("");

      try {
        // Fetch total document count
        const { count: docCount, error: docCountError } = await supabase
          .from("documents")
          .select("*", { count: "exact", head: true });

        if (docCountError) throw docCountError;

        // Fetch total user count
        const { count: userCount, error: userCountError } = await supabase
          .from("profiles")
          .select("*", { count: "exact", head: true });

        if (userCountError) throw userCountError;

        // Fetch total views
        const { data: viewsData, error: viewsError } = await supabase.rpc(
          "get_total_views"
        );

        if (viewsError) throw viewsError;

        // Fetch AI interactions count
        const { count: aiCount, error: aiCountError } = await supabase
          .from("ai_interactions")
          .select("*", { count: "exact", head: true });

        if (aiCountError) throw aiCountError;

        // Fetch recently updated documents
        const { data: recentDocs, error: recentError } = await supabase
          .from("documents")
          .select("id, title, updated_at")
          .order("updated_at", { ascending: false })
          .limit(5);

        if (recentError) throw recentError;

        // Fetch most viewed documents
        const { data: popularDocs, error: popularError } = await supabase
          .from("documents")
          .select("id, title, view_count")
          .order("view_count", { ascending: false })
          .limit(5);

        if (popularError) throw popularError;

        // Fetch documents by source type
        const { data: typeData, error: typeError } = await supabase.rpc(
          "get_document_counts_by_type"
        );

        if (typeError) throw typeError;

        // Fetch submissions by month
        const { data: submissionData, error: submissionError } =
          await supabase.rpc("get_submissions_by_month");

        if (submissionError) throw submissionError;

        // Set analytics data
        setAnalytics({
          totalDocuments: docCount || 0,
          totalUsers: userCount || 0,
          totalViews: viewsData || 0,
          aiInteractions: aiCount || 0,
          recentlyUpdated: recentDocs || [],
          popularDocuments: popularDocs || [],
          documentsByType: typeData || [],
          submissionsByMonth: submissionData || [],
        });
      } catch (error: unknown) {
        console.error("[AdminAnalytics] Error fetching analytics:", error);
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Failed to load analytics data"
        );
      } finally {
        setIsLoading(false);
      }
    };

    fetchAnalytics();
  }, [isAdmin]);

  return (
    <DashboardContainer
      title="Platform Analytics"
      description="Overview and statistics of platform usage"
      adminOnly={true} // Only allow admin users to access this page
    >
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

      {/* Key Metrics */}
      <div className="mb-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Documents */}
        <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
          <div className="p-5">
            <div className="flex items-center">
              <div className="shrink-0">
                <DocumentTextIcon
                  className="h-6 w-6 text-blue-600 dark:text-blue-400"
                  aria-hidden="true"
                />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="truncate text-sm font-medium text-gray-500 dark:text-gray-400">
                    Total Documents
                  </dt>
                  <dd>
                    <div className="text-lg font-medium text-gray-900 dark:text-gray-100">
                      {analytics.totalDocuments}
                    </div>
                  </dd>
                </dl>
              </div>
            </div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-700 px-5 py-3">
            <Link
              href="/dashboard/library"
              className="text-sm font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
            >
              View all documents
            </Link>
          </div>
        </div>

        {/* Total Users */}
        <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
          <div className="p-5">
            <div className="flex items-center">
              <div className="shrink-0">
                <UserIcon
                  className="h-6 w-6 text-green-600 dark:text-green-400"
                  aria-hidden="true"
                />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="truncate text-sm font-medium text-gray-500 dark:text-gray-400">
                    Total Users
                  </dt>
                  <dd>
                    <div className="text-lg font-medium text-gray-900 dark:text-gray-100">
                      {analytics.totalUsers}
                    </div>
                  </dd>
                </dl>
              </div>
            </div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-700 px-5 py-3">
            <Link
              href="/dashboard/users"
              className="text-sm font-medium text-green-700 dark:text-green-400 hover:text-green-900 dark:hover:text-green-300"
            >
              Manage users
            </Link>
          </div>
        </div>

        {/* Document Views */}
        <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
          <div className="p-5">
            <div className="flex items-center">
              <div className="shrink-0">
                <ArrowTrendingUpIcon
                  className="h-6 w-6 text-purple-600 dark:text-purple-400"
                  aria-hidden="true"
                />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="truncate text-sm font-medium text-gray-500 dark:text-gray-400">
                    Total Document Views
                  </dt>
                  <dd>
                    <div className="text-lg font-medium text-gray-900 dark:text-gray-100">
                      {analytics.totalViews}
                    </div>
                  </dd>
                </dl>
              </div>
            </div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-700 px-5 py-3">
            <div className="text-sm font-medium text-purple-700 dark:text-purple-400">
              All-time page views
            </div>
          </div>
        </div>

        {/* AI Interactions */}
        <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
          <div className="p-5">
            <div className="flex items-center">
              <div className="shrink-0">
                <ChatBubbleLeftRightIcon
                  className="h-6 w-6 text-orange-600 dark:text-orange-400"
                  aria-hidden="true"
                />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="truncate text-sm font-medium text-gray-500 dark:text-gray-400">
                    AI Interactions
                  </dt>
                  <dd>
                    <div className="text-lg font-medium text-gray-900 dark:text-gray-100">
                      {analytics.aiInteractions}
                    </div>
                  </dd>
                </dl>
              </div>
            </div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-700 px-5 py-3">
            <div className="text-sm font-medium text-orange-700 dark:text-orange-400">
              Total AI assistant queries
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Popular Documents */}
        <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
          <div className="px-4 py-5 sm:px-6">
            <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-100">
              Most Popular Documents
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-gray-500 dark:text-gray-400">
              Documents with the highest view counts
            </p>
          </div>
          <div className="border-t border-gray-200 dark:border-gray-700">
            <ul
              role="list"
              className="divide-y divide-gray-200 dark:divide-gray-700"
            >
              {analytics.popularDocuments.length > 0 ? (
                analytics.popularDocuments.map((doc) => (
                  <li key={doc.id} className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <Link
                        href={`/dashboard/library/${doc.id}`}
                        className="truncate text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
                      >
                        {doc.title}
                      </Link>
                      <div className="ml-2 flex shrink-0">
                        <span className="inline-flex items-center rounded-full bg-green-100 dark:bg-green-900/30 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:text-green-400">
                          {doc.view_count} views
                        </span>
                      </div>
                    </div>
                  </li>
                ))
              ) : (
                <li className="px-4 py-6 text-center sm:px-6">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    No document views recorded yet
                  </p>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Recent Updates */}
        <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
          <div className="px-4 py-5 sm:px-6">
            <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-100">
              Recently Updated Documents
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-gray-500 dark:text-gray-400">
              Last modified documents
            </p>
          </div>
          <div className="border-t border-gray-200 dark:border-gray-700">
            <ul
              role="list"
              className="divide-y divide-gray-200 dark:divide-gray-700"
            >
              {analytics.recentlyUpdated.length > 0 ? (
                analytics.recentlyUpdated.map((doc) => (
                  <li key={doc.id} className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <Link
                        href={`/dashboard/library/${doc.id}`}
                        className="truncate text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
                      >
                        {doc.title}
                      </Link>
                      <div className="ml-2 flex shrink-0">
                        <ClockIcon className="mr-1.5 h-4 w-4 text-gray-400 dark:text-gray-500" />
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {new Date(doc.updated_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </li>
                ))
              ) : (
                <li className="px-4 py-6 text-center sm:px-6">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    No recent updates
                  </p>
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Documents by Type */}
        <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
          <div className="px-4 py-5 sm:px-6">
            <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-100">
              Documents by Source Type
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-gray-500 dark:text-gray-400">
              Distribution of documents by origin
            </p>
          </div>
          <div className="border-t border-gray-200 dark:border-gray-700 p-4">
            {analytics.documentsByType.length > 0 ? (
              <div className="space-y-4">
                {analytics.documentsByType.map((item) => (
                  <div key={item.type} className="relative">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        {item.type === "manufacturer"
                          ? "Manufacturer Documentation"
                          : item.type === "electrician_solution"
                          ? "Electrician Solutions"
                          : "Admin Created Content"}
                      </div>
                      <div className="text-sm font-medium text-gray-900 dark:text-gray-100">
                        {item.count}
                      </div>
                    </div>
                    <div className="mt-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                      <div
                        className={`h-2 rounded-full ${
                          item.type === "manufacturer"
                            ? "bg-blue-600"
                            : item.type === "electrician_solution"
                            ? "bg-green-600"
                            : "bg-purple-600"
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            (item.count /
                              Math.max(1, analytics.totalDocuments)) *
                              100
                          )}%`,
                        }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  No document type data available
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Submissions by Month */}
        <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
          <div className="px-4 py-5 sm:px-6">
            <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-100">
              Monthly Submissions
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-gray-500 dark:text-gray-400">
              Electrician solutions submitted by month
            </p>
          </div>
          <div className="border-t border-gray-200 dark:border-gray-700 p-4">
            {analytics.submissionsByMonth.length > 0 ? (
              <div className="h-64">
                <div className="flex h-full flex-col justify-end space-y-2">
                  <div className="flex h-full items-end justify-around space-x-2">
                    {analytics.submissionsByMonth.map((data) => {
                      const maxValue = Math.max(
                        ...analytics.submissionsByMonth.map(
                          (item) => item.count
                        )
                      );
                      const percentage =
                        (data.count / Math.max(1, maxValue)) * 100;

                      return (
                        <div
                          key={data.month}
                          className="flex flex-col items-center"
                        >
                          <div className="w-16 text-center text-xs font-medium text-gray-600 dark:text-gray-400">
                            {data.count}
                          </div>
                          <div
                            className="w-10 rounded-t-md bg-blue-500"
                            style={{ height: `${Math.max(5, percentage)}%` }}
                          ></div>
                          <div className="w-16 text-center text-xs font-medium text-gray-600 dark:text-gray-400">
                            {data.month}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-6 text-center">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  No submission data available
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardContainer>
  );
}
