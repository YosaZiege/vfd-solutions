"use client";

import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { SupabaseClient } from "@supabase/supabase-js";
import { useTranslations } from "next-intl";
import {
  usePopularDocs,
  useDashboardStats,
  useAdminStats,
  usePendingSubmissions,
  ContentItem,
} from "@/lib/hooks/useDashboardData";
import Link from "next/link";
import {
  DocumentTextIcon,
  QuestionMarkCircleIcon,
  PlusIcon,
  BookOpenIcon,
  TagIcon,
  ClockIcon,
  ChartBarIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowPathIcon,
  ExclamationCircleIcon,
  UserIcon,
  BuildingOffice2Icon,
} from "@heroicons/react/24/outline";
import { useClientStats, useCurrentUserClient, useClientEquipment, Client, ClientEquipment } from "@/lib/hooks/useClients";
import { Database } from "@/types/supabase";

// Using ContentItem type from useDashboardData hook
type Submission = ContentItem;

export default function Dashboard() {
  const { profile, isAdmin } = useAuth();
  const t = useTranslations();

  // Use SWR hooks for data fetching
  const {
    popularDocs: recentDocs,
    isLoading: isDocsLoading,
    isError: isDocsError,
    errorMessage: docsErrorMessage,
    mutate: mutatePopularDocs,
  } = usePopularDocs();
  const {
    stats,
    isLoading: isStatsLoading,
    isError: isStatsError,
    errorMessage: statsErrorMessage,
    mutate: mutateStats,
  } = useDashboardStats(!!isAdmin);
  const {
    adminStats,
    isLoading: isAdminStatsLoading,
    isError: isAdminStatsError,
    errorMessage: adminStatsErrorMessage,
    mutate: mutateAdminStats,
  } = useAdminStats(!!isAdmin);
  const {
    pendingSubmissions,
    isLoading: isPendingLoading,
    isError: isPendingError,
    errorMessage: pendingErrorMessage,
    mutate: mutatePendingSubmissions,
  } = usePendingSubmissions(!!isAdmin);
  
  // Client stats for admin dashboard
  const {
    stats: clientStats,
    isLoading: isClientStatsLoading,
    mutate: mutateClientStats,
  } = useClientStats();

  // Current user's client data (for client role users)
  const isClientUser = profile?.role === 'client';
  const {
    client: currentUserClient,
    isLoading: isCurrentClientLoading,
  } = useCurrentUserClient(isClientUser ? profile?.id || null : null);
  
  // Equipment for current client user
  const {
    equipment: clientEquipment,
    isLoading: isEquipmentLoading,
  } = useClientEquipment(currentUserClient?.id || null);
  
  // State for expanded equipment in client dashboard
  const [expandedClientEquipment, setExpandedClientEquipment] = useState<string | null>(null);

  // UI state
  const [processingIds, setProcessingIds] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState("");

  // Derive combined loading and error states
  const isLoading =
    isDocsLoading ||
    isStatsLoading ||
    (isAdmin && (isAdminStatsLoading || isPendingLoading));
  const dashboardError =
    docsErrorMessage || statsErrorMessage || (isAdmin ? "" : "");

  // Function to refresh all data
  const refreshAllData = async () => {
    setErrorMessage("");
    await Promise.all([
      mutatePopularDocs(),
      mutateStats(),
      isAdmin && mutateAdminStats(),
      isAdmin && mutatePendingSubmissions(),
    ]);
  };

  // Admin approval/rejection functions
  const handleApproveSubmission = async (submissionId: string) => {
    if (processingIds.includes(submissionId)) return;

    setProcessingIds((prev: string[]) => [...prev, submissionId]);

    try {
      // Get the current authenticated user
      const { data } = await supabase.auth.getUser();
      const user = data.user;

      // Using a simple type casting approach to fix TypeScript errors
      const { error: submissionError } = await (
        supabase.from("content_items") as any
      )
        .update({
          status: "published",
          approved_by: user?.id,
        })
        .eq("id", submissionId);

      if (submissionError) throw submissionError;

      // Update SWR cache
      await mutatePendingSubmissions((current) => {
        if (!current) return [];
        return current.filter((submission) => submission.id !== submissionId);
      }, false);

      // Update admin stats in SWR cache
      await mutateAdminStats((current) => {
        if (!current) return undefined;
        return {
          ...current,
          pendingSubmissions: (current.pendingSubmissions || 0) - 1,
        };
      }, false);

      // Revalidate data
      await Promise.all([
        mutatePendingSubmissions(),
        mutateAdminStats(),
        mutateStats(),
      ]);
    } catch (error: any) {
      setErrorMessage(
        `Failed to approve content: ${error.message || "Unknown error"}`
      );
    } finally {
      setProcessingIds((prev: string[]) =>
        prev.filter((id) => id !== submissionId)
      );
    }
  };

  const handleRejectSubmission = async (submissionId: string) => {
    // For simplicity, using a basic feedback message
    const feedbackMessage = "Your submission does not meet our requirements.";
    if (processingIds.includes(submissionId)) return;

    setProcessingIds((prev: string[]) => [...prev, submissionId]);

    try {
      // Using a simple type casting approach to fix TypeScript errors
      const { error } = await (supabase.from("content_items") as any)
        .update({
          status: "rejected",
          feedback: feedbackMessage,
        })
        .eq("id", submissionId);

      if (error) throw error;

      // Update SWR cache
      await mutatePendingSubmissions((current) => {
        if (!current) return [];
        return current.filter((submission) => submission.id !== submissionId);
      }, false);

      // Update admin stats in SWR cache
      await mutateAdminStats((current) => {
        if (!current) return undefined;
        return {
          ...current,
          pendingSubmissions: (current.pendingSubmissions || 0) - 1,
        };
      }, false);

      // Revalidate data
      await Promise.all([
        mutatePendingSubmissions(),
        mutateAdminStats(),
        mutateStats(),
      ]);
    } catch (error: any) {
      setErrorMessage(
        `Failed to reject content: ${error.message || "Unknown error"}`
      );
    } finally {
      setProcessingIds((prev: string[]) =>
        prev.filter((id) => id !== submissionId)
      );
    }
  };

  // Define the type for action cards with optional badge property
  type ActionCard = {
    title: string;
    description: string;
    icon: React.ForwardRefExoticComponent<any>;
    href: string;
    color: string;
    textColor: string;
    bgColor: string;
    forRoles: string[];
    badge?: string; // Optional badge property
  };

  // Action cards for quick access
  const actionCards: ActionCard[] = [
    {
      title: t('nav.library'),
      description: t('library.description'),
      icon: BookOpenIcon,
      href: "/dashboard/library",
      color: "bg-blue-500",
      textColor: "text-blue-700",
      bgColor: "bg-blue-50 dark:bg-blue-900/20",
      forRoles: ["electrician", "admin"],
    },
    {
      title: t('nav.aiAssistant'),
      description: t('assistant.description'),
      icon: QuestionMarkCircleIcon,
      href: "/dashboard/assistant",
      color: "bg-purple-500",
      textColor: "text-purple-700",
      bgColor: "bg-purple-50 dark:bg-purple-900/20",
      forRoles: ["electrician", "admin"],
    },
    {
      title: t('nav.clientManagement'),
      description: t('clients.description'),
      icon: BuildingOffice2Icon,
      href: "/dashboard/admin/clients",
      color: "bg-teal-500",
      textColor: "text-teal-700",
      bgColor: "bg-teal-50 dark:bg-teal-900/20",
      forRoles: ["admin"],
    },
  ];

  const filteredCards = actionCards.filter(
    (card) => !profile?.role || card.forRoles.includes(profile.role)
  );

  return (
    <div>
      <div className="mb-4 sm:mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100">
          {t('dashboard.welcome', { name: profile?.full_name || "User" })}
        </h1>
        <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mt-1">
          {isAdmin
            ? t('dashboard.adminDescription')
            : t('dashboard.userDescription')}
        </p>
      </div>

      {/* Display admin error messages */}
      {errorMessage && isAdmin && (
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
              <div className="mt-3 sm:mt-4">
                <button
                  type="button"
                  onClick={() => mutateAdminStats()}
                  className="inline-flex items-center rounded-md border border-transparent bg-red-100 dark:bg-red-900/30 px-2 sm:px-3 py-1 text-xs sm:text-sm font-medium text-red-700 dark:text-red-200 hover:bg-red-200 dark:hover:bg-red-900/50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
                >
                  <ArrowPathIcon className="mr-1 h-3 w-3 sm:h-4 sm:w-4" />
                  Retry
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Display non-admin error messages */}
      {dashboardError && !isAdmin && (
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
                <p>{dashboardError}</p>
              </div>
              <div className="mt-3 sm:mt-4">
                <button
                  type="button"
                  onClick={() =>
                    Promise.all([mutatePopularDocs(), mutateStats()])
                  }
                  className="inline-flex items-center rounded-md border border-transparent bg-red-100 dark:bg-red-900/30 px-2 sm:px-3 py-1 text-xs sm:text-sm font-medium text-red-700 dark:text-red-200 hover:bg-red-200 dark:hover:bg-red-900/50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
                >
                  <ArrowPathIcon className="mr-1 h-3 w-3 sm:h-4 sm:w-4" />
                  Retry
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stats Cards - For Admin/Electrician only */}
      {!isLoading && !dashboardError && stats && !isClientUser && (
        <dl className="grid grid-cols-1 gap-3 sm:gap-4 md:gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 px-3 py-4 sm:px-4 sm:py-5 shadow sm:p-6">
            <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
              Total Documents
            </dt>
            <dd className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
              {stats.totalDocs}
            </dd>
          </div>
          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 px-3 py-4 sm:px-4 sm:py-5 shadow sm:p-6">
            <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
              Total AI Queries
            </dt>
            <dd className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
              {stats.totalQueries}
            </dd>
          </div>
          {isAdmin && stats && (
            <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 px-3 py-4 sm:px-4 sm:py-5 shadow sm:p-6">
              <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
                Pending Approvals
              </dt>
              <dd className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
                {stats.pendingSolutions}
              </dd>
            </div>
          )}
        </dl>
      )}

      {/* Client KPI Stats - Only for client users */}
      {isClientUser && currentUserClient && (
        <dl className="grid grid-cols-1 gap-3 sm:gap-4 md:gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 px-3 py-4 sm:px-4 sm:py-5 shadow sm:p-6">
            <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
              {t('clients.totalEquipment')}
            </dt>
            <dd className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
              {clientEquipment.length}
            </dd>
          </div>
          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 px-3 py-4 sm:px-4 sm:py-5 shadow sm:p-6">
            <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
              {t('clients.maintenanceDueThisWeek')}
            </dt>
            <dd className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-blue-600 dark:text-blue-400">
              {clientEquipment.filter(eq => eq.planned_preventive_maintenance).length}
            </dd>
          </div>
          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 px-3 py-4 sm:px-4 sm:py-5 shadow sm:p-6">
            <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
              {t('clients.overdueMaintenanceCount')}
            </dt>
            <dd className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-red-600 dark:text-red-400">
              {clientEquipment.filter(eq => eq.corrective_maintenance).length}
            </dd>
          </div>
        </dl>
      )}

      {/* Client Dashboard - Only shown to client users */}
      {isClientUser && currentUserClient && (
        <div className="mt-6 sm:mt-8 space-y-6">
          {/* Client Info Card */}
          <div className="rounded-lg bg-white dark:bg-gray-800 shadow overflow-hidden">
            <div className="px-4 py-5 sm:px-6 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100">
                {t('clients.clientInfo')}
              </h3>
            </div>
            <div className="px-4 py-5 sm:p-6">
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    {t('clients.clientName')}
                  </dt>
                  <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">
                    {currentUserClient.client_name}
                  </dd>
                </div>
                {currentUserClient.site_name && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">
                      {t('clients.siteName')}
                    </dt>
                    <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">
                      {currentUserClient.site_name}
                    </dd>
                  </div>
                )}
                {currentUserClient.entity && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">
                      {t('clients.entity')}
                    </dt>
                    <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">
                      {currentUserClient.entity}
                    </dd>
                  </div>
                )}
                {currentUserClient.address && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">
                      {t('clients.address')}
                    </dt>
                    <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">
                      {currentUserClient.address}
                    </dd>
                  </div>
                )}
                {currentUserClient.contact_email && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">
                      {t('clients.contactEmail')}
                    </dt>
                    <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">
                      {currentUserClient.contact_email}
                    </dd>
                  </div>
                )}
                {currentUserClient.contact_phone && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">
                      {t('clients.contactPhone')}
                    </dt>
                    <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">
                      {currentUserClient.contact_phone}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          {/* Equipment List */}
          <div className="rounded-lg bg-white dark:bg-gray-800 shadow overflow-hidden">
            <div className="px-4 py-5 sm:px-6 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100">
                {t('clients.equipmentList')} ({clientEquipment.length})
              </h3>
            </div>
            {isEquipmentLoading ? (
              <div className="flex justify-center p-6">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent"></div>
              </div>
            ) : clientEquipment.length === 0 ? (
              <div className="px-4 py-5 sm:p-6 text-center text-gray-500 dark:text-gray-400">
                {t('clients.noEquipment')}
              </div>
            ) : (
              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                {clientEquipment.map((eq) => (
                  <div key={eq.id} className="px-4 py-4 sm:px-6">
                    <div
                      className="flex items-center justify-between cursor-pointer"
                      onClick={() => setExpandedClientEquipment(expandedClientEquipment === eq.id ? null : eq.id)}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-medium text-gray-900 dark:text-gray-100">
                          {eq.name}
                        </span>
                        {eq.brands && (
                          <span className="text-sm text-gray-500 dark:text-gray-400">
                            ({eq.brands})
                          </span>
                        )}
                      </div>
                      <svg
                        className={`h-5 w-5 text-gray-400 transition-transform ${expandedClientEquipment === eq.id ? 'rotate-180' : ''}`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                    
                    {expandedClientEquipment === eq.id && (
                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
                        {eq.equipment_references && (
                          <div>
                            <dt className="font-medium text-gray-500 dark:text-gray-400">
                              {t('clients.equipmentReferences')}
                            </dt>
                            <dd className="mt-1 text-gray-900 dark:text-gray-100">
                              {eq.equipment_references}
                            </dd>
                          </div>
                        )}
                        {eq.power_rating && (
                          <div>
                            <dt className="font-medium text-gray-500 dark:text-gray-400">
                              {t('clients.powerRating')}
                            </dt>
                            <dd className="mt-1 text-gray-900 dark:text-gray-100">
                              {eq.power_rating}
                            </dd>
                          </div>
                        )}
                        {eq.installation_date && (
                          <div>
                            <dt className="font-medium text-gray-500 dark:text-gray-400">
                              {t('clients.installationDate')}
                            </dt>
                            <dd className="mt-1 text-gray-900 dark:text-gray-100">
                              {new Date(eq.installation_date).toLocaleDateString()}
                            </dd>
                          </div>
                        )}
                        {eq.site_condition && (
                          <div className="sm:col-span-2 lg:col-span-3">
                            <dt className="font-medium text-gray-500 dark:text-gray-400">
                              {t('clients.siteCondition')}
                            </dt>
                            <dd className="mt-1 text-gray-900 dark:text-gray-100 whitespace-pre-wrap">
                              {eq.site_condition}
                            </dd>
                          </div>
                        )}
                        {eq.planned_preventive_maintenance && (
                          <div className="sm:col-span-2 lg:col-span-3">
                            <dt className="font-medium text-gray-500 dark:text-gray-400">
                              {t('clients.plannedPreventiveMaintenance')}
                            </dt>
                            <dd className="mt-1 text-gray-900 dark:text-gray-100 whitespace-pre-wrap">
                              {eq.planned_preventive_maintenance}
                            </dd>
                          </div>
                        )}
                        {eq.completed_preventive_maintenance && (
                          <div className="sm:col-span-2 lg:col-span-3">
                            <dt className="font-medium text-gray-500 dark:text-gray-400">
                              {t('clients.completedPreventiveMaintenance')}
                            </dt>
                            <dd className="mt-1 text-gray-900 dark:text-gray-100 whitespace-pre-wrap">
                              {eq.completed_preventive_maintenance}
                            </dd>
                          </div>
                        )}
                        {eq.corrective_maintenance && (
                          <div className="sm:col-span-2 lg:col-span-3">
                            <dt className="font-medium text-gray-500 dark:text-gray-400">
                              {t('clients.correctiveMaintenance')}
                            </dt>
                            <dd className="mt-1 text-gray-900 dark:text-gray-100 whitespace-pre-wrap">
                              {eq.corrective_maintenance}
                            </dd>
                          </div>
                        )}
                        {eq.spare_parts && (
                          <div className="sm:col-span-2 lg:col-span-3">
                            <dt className="font-medium text-gray-500 dark:text-gray-400">
                              {t('clients.sparePartsInventory')}
                            </dt>
                            <dd className="mt-1 text-gray-900 dark:text-gray-100 whitespace-pre-wrap">
                              {eq.spare_parts}
                            </dd>
                          </div>
                        )}
                        {eq.notes && (
                          <div className="sm:col-span-2 lg:col-span-3">
                            <dt className="font-medium text-gray-500 dark:text-gray-400">
                              {t('clients.additionalNotes')}
                            </dt>
                            <dd className="mt-1 text-gray-900 dark:text-gray-100 whitespace-pre-wrap">
                              {eq.notes}
                            </dd>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Client Loading State */}
      {isClientUser && isCurrentClientLoading && (
        <div className="mt-6 flex justify-center p-12">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent"></div>
        </div>
      )}

      {/* Admin Stats - Only shown to admins */}
      {isAdmin && adminStats && (
        <div className="mt-6 sm:mt-8 mb-4 sm:mb-6 grid grid-cols-1 gap-3 sm:gap-4 md:gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
            <div className="p-4 sm:p-5">
              <div className="flex items-center">
                <div className="shrink-0">
                  <DocumentTextIcon
                    className="h-5 w-5 sm:h-6 sm:w-6 text-gray-400 dark:text-gray-500"
                    aria-hidden="true"
                  />
                </div>
                <div className="ml-4 sm:ml-5 w-0 flex-1">
                  <dl>
                    <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
                      Total Submissions
                    </dt>
                    <dd>
                      <div className="mt-1 sm:mt-2 flex items-baseline">
                        <span className="text-xl sm:text-2xl font-semibold text-gray-900 dark:text-gray-100">
                          {adminStats.totalSubmissions}
                        </span>
                      </div>
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
            <div className="bg-gray-50 dark:bg-gray-700 px-4 sm:px-5 py-2 sm:py-3">
              <div className="text-xs sm:text-sm">
                <Link
                  href="/dashboard/library"
                  className="font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
                >
                  View all
                </Link>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
            <div className="p-4 sm:p-5">
              <div className="flex items-center">
                <div className="shrink-0">
                  <BuildingOffice2Icon
                    className="h-5 w-5 sm:h-6 sm:w-6 text-gray-400 dark:text-gray-500"
                    aria-hidden="true"
                  />
                </div>
                <div className="ml-4 sm:ml-5 w-0 flex-1">
                  <dl>
                    <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
                      Total Clients
                    </dt>
                    <dd>
                      <div className="mt-1 sm:mt-2 flex items-baseline">
                        <span className="text-xl sm:text-2xl font-semibold text-gray-900 dark:text-gray-100">
                          {clientStats?.totalClients || 0}
                        </span>
                      </div>
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
            <div className="bg-gray-50 dark:bg-gray-700 px-4 sm:px-5 py-2 sm:py-3">
              <div className="text-xs sm:text-sm">
                <Link
                  href="/dashboard/admin/clients"
                  className="font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
                >
                  Manage clients
                </Link>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
            <div className="p-4 sm:p-5">
              <div className="flex items-center">
                <div className="shrink-0">
                  <ClockIcon
                    className="h-5 w-5 sm:h-6 sm:w-6 text-gray-400 dark:text-gray-500"
                    aria-hidden="true"
                  />
                </div>
                <div className="ml-4 sm:ml-5 w-0 flex-1">
                  <dl>
                    <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
                      Pending Submissions
                    </dt>
                    <dd>
                      <div className="mt-1 sm:mt-2 flex items-baseline">
                        <span className="text-xl sm:text-2xl font-semibold text-gray-900 dark:text-gray-100">
                          {adminStats.pendingSubmissions}
                        </span>
                      </div>
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
            <div className="bg-gray-50 dark:bg-gray-700 px-4 sm:px-5 py-2 sm:py-3">
              <div className="text-xs sm:text-sm">
                <a
                  href="#pending-submissions"
                  className="font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
                >
                  Review now
                </a>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
            <div className="p-4 sm:p-5">
              <div className="flex items-center">
                <div className="shrink-0">
                  <TagIcon
                    className="h-5 w-5 sm:h-6 sm:w-6 text-gray-400 dark:text-gray-500"
                    aria-hidden="true"
                  />
                </div>
                <div className="ml-4 sm:ml-5 w-0 flex-1">
                  <dl>
                    <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
                      Categories
                    </dt>
                    <dd>
                      <div className="mt-1 sm:mt-2 flex items-baseline">
                        <span className="text-xl sm:text-2xl font-semibold text-gray-900 dark:text-gray-100">
                          {adminStats.totalCategories}
                        </span>
                      </div>
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
            <div className="bg-gray-50 dark:bg-gray-700 px-4 sm:px-5 py-2 sm:py-3">
              <div className="text-xs sm:text-sm">
                <Link
                  href="/dashboard/admin/categories"
                  className="font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
                >
                  Manage categories
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Action Cards - Hidden for client users */}
      {!isClientUser && filteredCards.length > 0 && (
        <>
          <h2 className="mb-3 sm:mb-4 text-lg sm:text-xl font-semibold text-gray-800 dark:text-gray-200">
            Quick Actions
          </h2>
          <div className="mb-6 sm:mb-8 grid grid-cols-1 gap-3 sm:gap-4 md:gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCards.map((card) => (
              <Link
                key={card.title}
                href={card.href}
                className={`group relative flex items-center overflow-hidden rounded-lg ${card.bgColor} p-4 sm:p-6 shadow transition-all hover:shadow-md`}
              >
                <div
                  className={`mr-3 sm:mr-4 rounded-lg ${card.color} p-2 sm:p-3 text-white shadow-sm`}
                >
                  <card.icon className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3
                    className={`font-medium text-sm sm:text-base ${card.textColor} dark:text-gray-100 truncate`}
                  >
                    {card.title}
                    {card.badge && (
                      <span className="ml-2 inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-[10px] sm:text-xs font-medium text-red-800">
                        {card.badge}
                      </span>
                    )}
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                    {card.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}

      {/* Recent Documents - Hidden for client users */}
      {!isClientUser && (
        <div>
          <div className="mb-3 sm:mb-4 flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-semibold text-gray-800 dark:text-gray-200">
              Most Popular Documents
            </h2>
            <Link
              href="/dashboard/library"
              className="text-xs sm:text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300"
            >
              View all
            </Link>
          </div>
          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
            <ul className="divide-y divide-gray-200 dark:divide-gray-700">
              {isDocsLoading ? (
                <div className="flex justify-center p-4 sm:p-6">
                  <div className="h-5 w-5 sm:h-6 sm:w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent"></div>
                </div>
              ) : !recentDocs || recentDocs.length === 0 ? (
                <li className="p-3 sm:p-4 text-center text-sm text-gray-500 dark:text-gray-400">
                  No documents available yet
                </li>
              ) : (
                recentDocs.map((doc) => (
                  <li
                    key={doc.id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    <Link
                      href={`/dashboard/library/${doc.id}`}
                      className="block p-3 sm:p-4"
                    >
                      <div className="flex items-center">
                        <DocumentTextIcon className="mr-2 sm:mr-3 h-4 w-4 sm:h-5 sm:w-5 text-gray-400 dark:text-gray-500 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs sm:text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                            {doc.title}
                          </p>
                          <p className="mt-1 text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 truncate">
                            {doc.description || "No description available"}
                          </p>
                        </div>
                        <div className="ml-2 sm:ml-4 flex items-center text-[10px] sm:text-sm text-gray-500 dark:text-gray-400 shrink-0">
                          <span className="hidden sm:inline">
                            {doc.view_count} views
                          </span>
                          <span className="sm:hidden">{doc.view_count}</span>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      )}

      {/* Admin Only: Pending Submissions */}
      {isAdmin && adminStats && adminStats.pendingSubmissions > 0 && (
        <div
          id="pending-submissions"
          className="mt-6 sm:mt-8 rounded-lg bg-white dark:bg-gray-800 shadow"
        >
          <div className="px-3 py-4 sm:px-4 sm:py-5 md:px-6">
            <h3 className="text-base sm:text-lg font-medium text-gray-900 dark:text-gray-100">
              Pending Solution Submissions
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-gray-500 dark:text-gray-400">
              Review and approve or reject solutions submitted by electricians
            </p>
          </div>

          <ul className="divide-y divide-gray-200 dark:divide-gray-700 border-t border-gray-200 dark:border-gray-700">
            {pendingSubmissions &&
              pendingSubmissions.map((submission) => (
                <li
                  key={submission.id}
                  className="px-3 py-3 sm:px-4 sm:py-4 md:px-6"
                >
                  <div className="flex flex-col space-y-2 sm:space-y-0 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex flex-col space-y-1 sm:flex-row sm:items-center sm:space-y-0 flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-medium text-blue-600 dark:text-blue-400 truncate sm:max-w-xs">
                        <Link href={`/dashboard/library/${submission.id}`}>
                          {submission.title || "Untitled Submission"}
                        </Link>
                      </p>
                      <p className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 sm:ml-2">
                        Submitted{" "}
                        {new Date(submission.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex space-x-2 sm:space-x-3 shrink-0">
                      <button
                        onClick={() => handleApproveSubmission(submission.id)}
                        className="text-xs sm:text-sm text-green-600 dark:text-green-400 hover:text-green-900 dark:hover:text-green-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50"
                        disabled={processingIds.includes(submission.id)}
                      >
                        {processingIds.includes(submission.id) ? (
                          <span className="inline-flex items-center">
                            <ClockIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1 animate-spin" />
                            <span className="hidden sm:inline">Processing</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center">
                            <CheckCircleIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                            Approve
                          </span>
                        )}
                      </button>
                      <button
                        onClick={() => handleRejectSubmission(submission.id)}
                        className="text-xs sm:text-sm text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50"
                        disabled={processingIds.includes(submission.id)}
                      >
                        {processingIds.includes(submission.id) ? (
                          <span className="inline-flex items-center">
                            <ClockIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1 animate-spin" />
                            <span className="hidden sm:inline">Processing</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center">
                            <XCircleIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                            Reject
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                    {submission.description || "No description"}
                  </p>
                  <div className="mt-2 flex items-center text-[10px] sm:text-xs text-gray-500 dark:text-gray-400">
                    <UserIcon className="mr-1 h-3 w-3 shrink-0 text-gray-400 dark:text-gray-500" />
                    <span className="truncate">
                      {submission.profiles?.full_name || "Unknown User"}
                      <span className="hidden sm:inline">
                        ({submission.profiles?.email})
                      </span>
                    </span>
                  </div>
                </li>
              ))}
          </ul>
        </div>
      )}
    </div>
  );
}
