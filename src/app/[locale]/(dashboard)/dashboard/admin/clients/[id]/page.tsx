"use client";

import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useClient, useClientEquipment, ClientEquipment } from "@/lib/hooks/useClients";
import DashboardContainer from "@/app/components/DashboardContainer";
import {
  ArrowLeftIcon,
  PencilIcon,
  DocumentArrowDownIcon,
  BuildingOffice2Icon,
  EnvelopeIcon,
  PhoneIcon,
  MapPinIcon,
  CalendarIcon,
  BoltIcon,
  WrenchScrewdriverIcon,
  CubeIcon,
  ClipboardDocumentListIcon,
} from "@heroicons/react/24/outline";
import { generateClientPDF } from "@/lib/generateClientPDF";

export default function ClientDetailPage() {
  const params = useParams();
  const router = useRouter();
  const t = useTranslations();
  const clientId = params.id as string;
  const { client, isLoading, isError, errorMessage } = useClient(clientId);
  const { equipment, isLoading: equipmentLoading } = useClientEquipment(clientId);
  const [expandedEquipment, setExpandedEquipment] = useState<string | null>(null);

  const handleGenerateReport = async () => {
    if (!client) return;
    await generateClientPDF(client);
  };

  if (isLoading) {
    return (
      <DashboardContainer title={t('common.loading')} adminOnly={true}>
        <div className="flex justify-center p-12">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent"></div>
        </div>
      </DashboardContainer>
    );
  }

  if (isError || !client) {
    return (
      <DashboardContainer title={t('common.error')} adminOnly={true}>
        <div className="text-center py-12">
          <p className="text-red-600 dark:text-red-400">
            {errorMessage || t('clients.noClients')}
          </p>
          <Link
            href="/dashboard/admin/clients"
            className="mt-4 inline-flex items-center text-blue-600 hover:text-blue-500"
          >
            <ArrowLeftIcon className="mr-1 h-4 w-4" />
            {t('clients.backToClients')}
          </Link>
        </div>
      </DashboardContainer>
    );
  }

  return (
    <DashboardContainer
      title={client.client_name}
      description={t('clients.clientDetails')}
      adminOnly={true}
    >
      {/* Header Actions */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Link
          href="/dashboard/admin/clients"
          className="inline-flex items-center text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
        >
          <ArrowLeftIcon className="mr-1 h-4 w-4" />
          {t('clients.backToClients')}
        </Link>
        <div className="flex gap-2">
          <button
            onClick={handleGenerateReport}
            className="inline-flex items-center rounded-md bg-green-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-green-700"
          >
            <DocumentArrowDownIcon className="mr-1.5 h-4 w-4" />
            {t('clients.weeklyReport')}
          </button>
          <Link
            href={`/dashboard/admin/clients/${clientId}/edit`}
            className="inline-flex items-center rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
          >
            <PencilIcon className="mr-1.5 h-4 w-4" />
            {t('common.edit')}
          </Link>
        </div>
      </div>

      <div className="space-y-6">
        {/* Basic Information Card */}
        <div className="rounded-lg bg-white dark:bg-gray-800 shadow overflow-hidden">
          <div className="px-4 py-5 sm:px-6 bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
            <div className="flex items-center">
              <BuildingOffice2Icon className="h-6 w-6 text-blue-600 dark:text-blue-400 mr-2" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100">
                {t('clients.basicInfo')}
              </h3>
            </div>
          </div>
          <div className="px-4 py-5 sm:p-6">
            <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('clients.clientName')}</dt>
                <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">{client.client_name}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('clients.siteName')}</dt>
                <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">{client.site_name || "—"}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('clients.entity')}</dt>
                <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">{client.entity || "—"}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Contact Information Card */}
        <div className="rounded-lg bg-white dark:bg-gray-800 shadow overflow-hidden">
          <div className="px-4 py-5 sm:px-6 bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
            <div className="flex items-center">
              <EnvelopeIcon className="h-6 w-6 text-blue-600 dark:text-blue-400 mr-2" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100">
                {t('clients.contactInfo')}
              </h3>
            </div>
          </div>
          <div className="px-4 py-5 sm:p-6">
            <dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex items-start">
                <EnvelopeIcon className="h-5 w-5 text-gray-400 mr-2 mt-0.5" />
                <div>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('clients.contactEmail')}</dt>
                  <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">
                    {client.contact_email ? (
                      <a href={`mailto:${client.contact_email}`} className="text-blue-600 hover:text-blue-500">
                        {client.contact_email}
                      </a>
                    ) : "—"}
                  </dd>
                </div>
              </div>
              <div className="flex items-start">
                <PhoneIcon className="h-5 w-5 text-gray-400 mr-2 mt-0.5" />
                <div>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('clients.contactPhone')}</dt>
                  <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">
                    {client.contact_phone ? (
                      <a href={`tel:${client.contact_phone}`} className="text-blue-600 hover:text-blue-500">
                        {client.contact_phone}
                      </a>
                    ) : "—"}
                  </dd>
                </div>
              </div>
              <div className="flex items-start">
                <MapPinIcon className="h-5 w-5 text-gray-400 mr-2 mt-0.5" />
                <div>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('clients.address')}</dt>
                  <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">{client.address || "—"}</dd>
                </div>
              </div>
            </dl>
          </div>
        </div>

        {/* Equipment List Card */}
        <div className="rounded-lg bg-white dark:bg-gray-800 shadow overflow-hidden">
          <div className="px-4 py-5 sm:px-6 bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <BoltIcon className="h-6 w-6 text-blue-600 dark:text-blue-400 mr-2" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100">
                  {t('clients.equipmentList')} ({equipment.length})
                </h3>
              </div>
            </div>
          </div>
          <div className="px-4 py-5 sm:p-6">
            {equipmentLoading ? (
              <div className="flex justify-center py-8">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent"></div>
              </div>
            ) : equipment.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">
                {t('clients.noEquipment')}
              </p>
            ) : (
              <div className="space-y-4">
                {equipment.map((eq: ClientEquipment) => (
                  <div key={eq.id} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                    {/* Equipment Header - Clickable */}
                    <div
                      className="flex items-center justify-between px-4 py-3 bg-gray-50 dark:bg-gray-700 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600"
                      onClick={() => setExpandedEquipment(expandedEquipment === eq.id ? null : eq.id)}
                    >
                      <div className="flex items-center gap-3">
                        <BoltIcon className="h-5 w-5 text-blue-500" />
                        <span className="font-medium text-gray-900 dark:text-gray-100">{eq.name}</span>
                        {eq.brands && (
                          <span className="text-sm text-gray-500 dark:text-gray-400">({eq.brands})</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {eq.power_rating && (
                          <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded">
                            {eq.power_rating}
                          </span>
                        )}
                        <svg className={`h-5 w-5 text-gray-400 transition-transform ${expandedEquipment === eq.id ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>

                    {/* Equipment Details - Expandable */}
                    {expandedEquipment === eq.id && (
                      <div className="p-4 space-y-4 bg-white dark:bg-gray-800">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          <div>
                            <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('clients.brands')}</dt>
                            <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">{eq.brands || "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('clients.equipmentReferences')}</dt>
                            <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">{eq.equipment_references || "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('clients.installationDate')}</dt>
                            <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">
                              {eq.installation_date ? new Date(eq.installation_date).toLocaleDateString() : "—"}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('clients.powerRating')}</dt>
                            <dd className="mt-1 text-sm text-gray-900 dark:text-gray-100">{eq.power_rating || "—"}</dd>
                          </div>
                        </div>

                        {eq.site_condition && (
                          <div>
                            <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">{t('clients.siteCondition')}</dt>
                            <dd className="text-sm text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-700 rounded-md p-3 whitespace-pre-wrap">
                              {eq.site_condition}
                            </dd>
                          </div>
                        )}

                        {(eq.planned_preventive_maintenance || eq.completed_preventive_maintenance || eq.corrective_maintenance) && (
                          <div className="space-y-3">
                            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('clients.maintenanceInfo')}</h4>
                            {eq.planned_preventive_maintenance && (
                              <div>
                                <dt className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t('clients.plannedPreventiveMaintenance')}</dt>
                                <dd className="text-sm text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-700 rounded-md p-2 whitespace-pre-wrap">
                                  {eq.planned_preventive_maintenance}
                                </dd>
                              </div>
                            )}
                            {eq.completed_preventive_maintenance && (
                              <div>
                                <dt className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t('clients.completedPreventiveMaintenance')}</dt>
                                <dd className="text-sm text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-700 rounded-md p-2 whitespace-pre-wrap">
                                  {eq.completed_preventive_maintenance}
                                </dd>
                              </div>
                            )}
                            {eq.corrective_maintenance && (
                              <div>
                                <dt className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t('clients.correctiveMaintenance')}</dt>
                                <dd className="text-sm text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-700 rounded-md p-2 whitespace-pre-wrap">
                                  {eq.corrective_maintenance}
                                </dd>
                              </div>
                            )}
                          </div>
                        )}

                        {eq.spare_parts && (
                          <div>
                            <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">{t('clients.spareParts')}</dt>
                            <dd className="text-sm text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-700 rounded-md p-3 whitespace-pre-wrap">
                              {eq.spare_parts}
                            </dd>
                          </div>
                        )}

                        {eq.notes && (
                          <div>
                            <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">{t('clients.additionalNotes')}</dt>
                            <dd className="text-sm text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-700 rounded-md p-3 whitespace-pre-wrap">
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

        {/* Metadata */}
        <div className="text-xs text-gray-500 dark:text-gray-400 text-right">
          <p>{t('clients.created')}: {new Date(client.created_at).toLocaleString()}</p>
          <p>{t('clients.lastUpdated')}: {new Date(client.updated_at).toLocaleString()}</p>
        </div>
      </div>
    </DashboardContainer>
  );
}
