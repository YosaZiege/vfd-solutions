"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslations } from "next-intl";
import { useClients, useClientStats, deleteClient, Client } from "@/lib/hooks/useClients";
import DashboardContainer from "@/app/components/DashboardContainer";
import {
  BuildingOffice2Icon,
  PlusIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  FunnelIcon,
  PencilIcon,
  TrashIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  XMarkIcon,
  EyeIcon,
  DocumentArrowDownIcon,
} from "@heroicons/react/24/outline";

export default function ClientsManagement() {
  const router = useRouter();
  const { profile, isAdmin } = useAuth();
  const t = useTranslations();
  const { clients, isLoading, isError, errorMessage, mutate } = useClients();
  const { stats, isLoading: isStatsLoading } = useClientStats();
  
  const [searchTerm, setSearchTerm] = useState("");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [processingIds, setProcessingIds] = useState<string[]>([]);

  // Filter clients based on search term
  const filteredClients = clients.filter((client) => {
    const matchesSearch =
      searchTerm === "" ||
      client.client_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.site_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.entity?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.contact_email?.toLowerCase().includes(searchTerm.toLowerCase());

    return matchesSearch;
  });

  const handleDeleteClick = (client: Client) => {
    setClientToDelete(client);
    setShowDeleteModal(true);
    setDeleteError("");
  };

  const handleDeleteClient = async () => {
    if (!clientToDelete) return;

    try {
      setProcessingIds((prev) => [...prev, clientToDelete.id]);
      setDeleteError("");

      await deleteClient(clientToDelete.id);

      // Update SWR cache
      mutate(
        (currentClients) => {
          if (!currentClients) return currentClients;
          return currentClients.filter((c) => c.id !== clientToDelete.id);
        },
        false
      );

      setShowDeleteModal(false);
      setClientToDelete(null);
    } catch (error: any) {
      console.error("[Clients] Error deleting client:", error);
      setDeleteError(error.message || "Failed to delete client");
    } finally {
      if (clientToDelete) {
        setProcessingIds((prev) => prev.filter((id) => id !== clientToDelete.id));
      }
    }
  };

  const resetFilters = () => {
    setSearchTerm("");
  };

  return (
    <DashboardContainer
      title={t('clients.title')}
      description={t('clients.description')}
      adminOnly={true}
    >
      {/* KPI Stats Cards */}
      {!isStatsLoading && stats && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 px-3 py-4 sm:px-4 sm:py-5 shadow">
            <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
              {t('clients.totalClients')}
            </dt>
            <dd className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
              {stats.totalClients}
            </dd>
          </div>
          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 px-3 py-4 sm:px-4 sm:py-5 shadow">
            <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
              {t('clients.activeClients')}
            </dt>
            <dd className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-green-600 dark:text-green-400">
              {stats.activeClients}
            </dd>
          </div>
          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 px-3 py-4 sm:px-4 sm:py-5 shadow">
            <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
              {t('clients.maintenanceDueWeek')}
            </dt>
            <dd className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-amber-600 dark:text-amber-400">
              {stats.maintenanceDueThisWeek}
            </dd>
          </div>
          <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 px-3 py-4 sm:px-4 sm:py-5 shadow">
            <dt className="truncate text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
              {t('clients.overdueMaintenanceCount')}
            </dt>
            <dd className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-red-600 dark:text-red-400">
              {stats.overdueMaintenanceCount}
            </dd>
          </div>
        </div>
      )}

      {isError && (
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
                <p>{errorMessage || "Failed to load clients"}</p>
              </div>
              <div className="mt-2">
                <button
                  onClick={() => mutate()}
                  className="rounded-md bg-red-50 dark:bg-red-900/30 px-2 py-1.5 text-sm font-medium text-red-800 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-900/50"
                >
                  <span className="flex items-center">
                    <ArrowPathIcon className="mr-1 h-4 w-4" />
                    Try again
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="mb-6 rounded-lg bg-white dark:bg-gray-800 p-3 sm:p-4 shadow">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <form className="flex-1 min-w-0">
            <div className="relative rounded-md shadow-sm">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <MagnifyingGlassIcon
                  className="h-4 w-4 text-gray-400 dark:text-gray-500"
                  aria-hidden="true"
                />
              </div>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="block w-full rounded-md border border-gray-300 dark:border-gray-600 dark:text-gray-100 pl-10 py-2 focus:border-blue-500 focus:outline-none focus:ring-0 text-gray-900 dark:bg-gray-700 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-500"
                placeholder={t('clients.searchPlaceholder')}
              />
            </div>
          </form>

          <div className="flex gap-2 shrink-0">
            <button
              onClick={resetFilters}
              className="inline-flex items-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600"
            >
              <FunnelIcon className="h-4 w-4 text-gray-400 sm:mr-1.5" />
              <span className="hidden sm:inline">{t('common.reset')}</span>
            </button>

            <Link
              href="/dashboard/admin/clients/new"
              className="inline-flex items-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600"
            >
              <PlusIcon className="h-4 w-4 sm:mr-1.5" />
              <span className="hidden sm:inline whitespace-nowrap">{t('clients.addClient')}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Clients Table */}
      <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
        <div className="px-4 py-5 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-medium text-gray-900 dark:text-gray-100">
                Clients
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Total: {filteredClients.length} clients
              </p>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center p-6">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent"></div>
          </div>
        ) : filteredClients.length === 0 ? (
          <div className="border-t border-gray-200 dark:border-gray-700 px-4 py-5 text-center sm:px-6">
            <BuildingOffice2Icon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-gray-100">
              {t('clients.noClients')}
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {searchTerm
                ? t('common.noResults')
                : t('clients.noClientsDescription')}
            </p>
            {!searchTerm && (
              <div className="mt-4">
                <Link
                  href="/dashboard/admin/clients/new"
                  className="inline-flex items-center rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-500"
                >
                  <PlusIcon className="-ml-0.5 mr-1.5 h-5 w-5" />
                  {t('clients.addClient')}
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    {t('clients.clientName')}
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400 hidden md:table-cell">
                    {t('clients.siteName')} / {t('clients.entity')}
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400 hidden lg:table-cell">
                    {t('clients.equipmentInfo')}
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400 hidden xl:table-cell">
                    {t('clients.installationDate')}
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    {t('common.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800">
                {filteredClients.map((client) => (
                  <tr key={client.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-3 sm:px-6 py-3 sm:py-4">
                      <div className="flex items-center">
                        <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30">
                          <BuildingOffice2Icon className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div className="ml-3">
                          <div className="text-sm font-medium text-gray-900 dark:text-gray-100">
                            {client.client_name}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 md:hidden">
                            {client.site_name || client.entity || "—"}
                          </div>
                          {client.contact_email && (
                            <div className="text-xs text-gray-500 dark:text-gray-400">
                              {client.contact_email}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 sm:px-6 py-3 sm:py-4 hidden md:table-cell">
                      <div className="text-sm text-gray-900 dark:text-gray-100">
                        {client.site_name || "—"}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {client.entity || "—"}
                      </div>
                    </td>
                    <td className="px-3 sm:px-6 py-3 sm:py-4 hidden lg:table-cell">
                      <div className="text-sm text-gray-900 dark:text-gray-100">
                        {client.brands || "—"}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {client.power_rating ? `${client.power_rating}` : "—"}
                      </div>
                    </td>
                    <td className="px-3 sm:px-6 py-3 sm:py-4 text-sm text-gray-500 dark:text-gray-400 hidden xl:table-cell">
                      {client.installation_date
                        ? new Date(client.installation_date).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="px-3 sm:px-6 py-3 sm:py-4 text-right">
                      <div className="flex justify-end gap-1.5 sm:gap-2">
                        <Link
                          href={`/dashboard/admin/clients/${client.id}`}
                          className="p-1.5 sm:p-2 text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-md transition-colors"
                          title="View details"
                        >
                          <EyeIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                        </Link>
                        <Link
                          href={`/dashboard/admin/clients/${client.id}/edit`}
                          className="p-1.5 sm:p-2 text-blue-600 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-md transition-colors"
                          title="Edit client"
                        >
                          <PencilIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                        </Link>
                        <button
                          onClick={() => handleDeleteClick(client)}
                          disabled={processingIds.includes(client.id)}
                          className="p-1.5 sm:p-2 text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-colors disabled:opacity-50"
                          title="Delete client"
                        >
                          <TrashIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && clientToDelete && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto"
          aria-labelledby="modal-title"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 transition-opacity"
            style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
            onClick={() => {
              setShowDeleteModal(false);
              setClientToDelete(null);
            }}
          ></div>

          <div className="flex min-h-full items-center justify-center p-4 text-center sm:p-0">
            <div className="relative transform overflow-hidden rounded-lg bg-white dark:bg-gray-800 text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg">
              <div className="bg-white dark:bg-gray-800 px-4 pb-4 pt-5 sm:p-6 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <div className="mx-auto flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/20 sm:mx-0 sm:h-10 sm:w-10">
                    <ExclamationTriangleIcon
                      className="h-6 w-6 text-red-600 dark:text-red-400"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-3 text-center sm:ml-4 sm:mt-0 sm:text-left">
                    <h3 className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-100">
                      {t('clients.deleteClient')}
                    </h3>
                    <div className="mt-2">
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {t('clients.confirmDelete')}{" "}
                        <span className="font-semibold text-gray-700 dark:text-gray-300">
                          {clientToDelete.client_name}
                        </span>
                        ? {t('clients.deleteWarning')}
                      </p>
                    </div>

                    {deleteError && (
                      <div className="mt-4 rounded-md bg-red-50 dark:bg-red-900/20 p-3">
                        <p className="text-sm font-medium text-red-800 dark:text-red-200">
                          {deleteError}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                <button
                  type="button"
                  onClick={handleDeleteClient}
                  disabled={processingIds.includes(clientToDelete.id)}
                  className="inline-flex w-full justify-center rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-500 sm:ml-3 sm:w-auto disabled:opacity-50"
                >
                  {processingIds.includes(clientToDelete.id) ? (
                    <>
                      <ArrowPathIcon className="mr-2 h-4 w-4 animate-spin" />
                      {t('common.loading')}
                    </>
                  ) : (
                    t('common.delete')
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setClientToDelete(null);
                  }}
                  className="mt-3 inline-flex w-full justify-center rounded-md bg-white dark:bg-gray-600 px-3 py-2 text-sm font-semibold text-gray-900 dark:text-gray-100 shadow-sm ring-1 ring-inset ring-gray-300 dark:ring-gray-500 hover:bg-gray-50 dark:hover:bg-gray-500 sm:mt-0 sm:w-auto"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardContainer>
  );
}
