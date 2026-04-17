"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { 
  useClient, 
  updateClient, 
  ClientUpdate,
  useClientEquipment,
  ClientEquipment,
  createClientEquipment,
  updateClientEquipment,
  deleteClientEquipment,
} from "@/lib/hooks/useClients";
import DashboardContainer from "@/app/components/DashboardContainer";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  PlusIcon,
  TrashIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from "@heroicons/react/24/outline";

// Equipment entry type for local state
type EquipmentEntry = {
  id?: string; // undefined for new entries
  name: string;
  brands: string;
  equipment_references: string;
  installation_date: string;
  power_rating: string;
  site_condition: string;
  planned_preventive_maintenance: string;
  completed_preventive_maintenance: string;
  corrective_maintenance: string;
  spare_parts: string;
  notes: string;
  _isNew?: boolean;
  _isDeleted?: boolean;
};

const emptyEquipment: EquipmentEntry = {
  name: "",
  brands: "",
  equipment_references: "",
  installation_date: "",
  power_rating: "",
  site_condition: "",
  planned_preventive_maintenance: "",
  completed_preventive_maintenance: "",
  corrective_maintenance: "",
  spare_parts: "",
  notes: "",
  _isNew: true,
};

const clientSchema = z.object({
  client_name: z.string().min(2, "Client name must be at least 2 characters"),
  site_name: z.string().optional(),
  entity: z.string().optional(),
  contact_email: z.string().email("Invalid email").optional().or(z.literal("")),
  contact_phone: z.string().optional(),
  address: z.string().optional(),
});

type ClientFormData = z.infer<typeof clientSchema>;

export default function EditClientPage() {
  const params = useParams();
  const router = useRouter();
  const t = useTranslations();
  const clientId = params.id as string;
  const { client, isLoading: isClientLoading, isError, errorMessage, mutate } = useClient(clientId);
  const { equipment: existingEquipment, isLoading: equipmentLoading, mutate: mutateEquipment } = useClientEquipment(clientId);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [equipmentList, setEquipmentList] = useState<EquipmentEntry[]>([]);
  const [expandedEquipment, setExpandedEquipment] = useState<number[]>([]);
  const [equipmentInitialized, setEquipmentInitialized] = useState(false);

  // Initialize equipment list from fetched data
  useEffect(() => {
    if (existingEquipment && existingEquipment.length > 0 && !equipmentInitialized) {
      const mapped = existingEquipment.map((eq: ClientEquipment) => ({
        id: eq.id,
        name: eq.name,
        brands: eq.brands || "",
        equipment_references: eq.equipment_references || "",
        installation_date: eq.installation_date || "",
        power_rating: eq.power_rating || "",
        site_condition: eq.site_condition || "",
        planned_preventive_maintenance: eq.planned_preventive_maintenance || "",
        completed_preventive_maintenance: eq.completed_preventive_maintenance || "",
        corrective_maintenance: eq.corrective_maintenance || "",
        spare_parts: eq.spare_parts || "",
        notes: eq.notes || "",
        _isNew: false,
        _isDeleted: false,
      }));
      setEquipmentList(mapped);
      setExpandedEquipment([0]);
      setEquipmentInitialized(true);
    } else if (existingEquipment && existingEquipment.length === 0 && !equipmentInitialized) {
      setEquipmentList([{ ...emptyEquipment }]);
      setExpandedEquipment([0]);
      setEquipmentInitialized(true);
    }
  }, [existingEquipment, equipmentInitialized]);

  const addEquipment = () => {
    setEquipmentList([...equipmentList, { ...emptyEquipment }]);
    setExpandedEquipment([...expandedEquipment, equipmentList.length]);
  };

  const removeEquipment = (index: number) => {
    const eq = equipmentList[index];
    if (eq.id) {
      // Mark existing equipment as deleted
      const updated = [...equipmentList];
      updated[index] = { ...updated[index], _isDeleted: true };
      setEquipmentList(updated);
    } else {
      // Remove new equipment from list
      setEquipmentList(equipmentList.filter((_, i) => i !== index));
    }
    setExpandedEquipment(expandedEquipment.filter(i => i !== index).map(i => i > index ? i - 1 : i));
  };

  const updateEquipmentField = (index: number, field: keyof EquipmentEntry, value: string) => {
    const updated = [...equipmentList];
    updated[index] = { ...updated[index], [field]: value };
    setEquipmentList(updated);
  };

  const toggleEquipmentExpanded = (index: number) => {
    if (expandedEquipment.includes(index)) {
      setExpandedEquipment(expandedEquipment.filter(i => i !== index));
    } else {
      setExpandedEquipment([...expandedEquipment, index]);
    }
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ClientFormData>({
    resolver: zodResolver(clientSchema) as any,
  });

  // Populate form when client data loads
  useEffect(() => {
    if (client) {
      reset({
        client_name: client.client_name,
        site_name: client.site_name || "",
        entity: client.entity || "",
        contact_email: client.contact_email || "",
        contact_phone: client.contact_phone || "",
        address: client.address || "",
      });
    }
  }, [client, reset]);

  const onSubmit = async (data: ClientFormData) => {
    setIsSubmitting(true);
    setError("");

    try {
      // Validate equipment - at least one non-deleted with a name
      const activeEquipment = equipmentList.filter(eq => !eq._isDeleted && eq.name.trim() !== "");
      if (activeEquipment.length === 0) {
        throw new Error("At least one equipment with a name is required");
      }

      // Update client basic info
      const updates: ClientUpdate = {
        ...data,
        contact_email: data.contact_email || null,
      };
      await updateClient(clientId, updates);

      // Handle equipment changes
      for (const eq of equipmentList) {
        if (eq._isDeleted && eq.id) {
          // Delete existing equipment
          await deleteClientEquipment(eq.id);
        } else if (eq._isNew && !eq._isDeleted && eq.name.trim()) {
          // Create new equipment
          await createClientEquipment({
            client_id: clientId,
            name: eq.name,
            brands: eq.brands || null,
            equipment_references: eq.equipment_references || null,
            installation_date: eq.installation_date || null,
            power_rating: eq.power_rating || null,
            site_condition: eq.site_condition || null,
            planned_preventive_maintenance: eq.planned_preventive_maintenance || null,
            completed_preventive_maintenance: eq.completed_preventive_maintenance || null,
            corrective_maintenance: eq.corrective_maintenance || null,
            spare_parts: eq.spare_parts || null,
            notes: eq.notes || null,
          });
        } else if (eq.id && !eq._isDeleted) {
          // Update existing equipment
          await updateClientEquipment(eq.id, {
            name: eq.name,
            brands: eq.brands || null,
            equipment_references: eq.equipment_references || null,
            installation_date: eq.installation_date || null,
            power_rating: eq.power_rating || null,
            site_condition: eq.site_condition || null,
            planned_preventive_maintenance: eq.planned_preventive_maintenance || null,
            completed_preventive_maintenance: eq.completed_preventive_maintenance || null,
            corrective_maintenance: eq.corrective_maintenance || null,
            spare_parts: eq.spare_parts || null,
            notes: eq.notes || null,
          });
        }
      }

      await mutate();
      await mutateEquipment();

      setSuccess(true);
      setTimeout(() => {
        router.push(`/dashboard/admin/clients/${clientId}`);
      }, 1500);
    } catch (err: any) {
      console.error("[EditClient] Error updating client:", err);
      setError(err.message || "Failed to update client");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isClientLoading || equipmentLoading) {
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
      title={`${t('clients.editClient')}: ${client.client_name}`}
      description={t('clients.description')}
      adminOnly={true}
    >
      <div className="mb-4">
        <Link
          href={`/dashboard/admin/clients/${clientId}`}
          className="inline-flex items-center text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
        >
          <ArrowLeftIcon className="mr-1 h-4 w-4" />
          {t('clients.backToDetails')}
        </Link>
      </div>

      <div className="rounded-lg bg-white dark:bg-gray-800 shadow">
        <div className="px-4 py-5 sm:p-6">
          {error && (
            <div className="mb-4 rounded-md bg-red-50 dark:bg-red-900/20 p-3">
              <div className="flex">
                <ExclamationCircleIcon className="h-5 w-5 text-red-400" />
                <p className="ml-3 text-sm font-medium text-red-800 dark:text-red-200">
                  {error}
                </p>
              </div>
            </div>
          )}

          {success && (
            <div className="mb-4 rounded-md bg-green-50 dark:bg-green-900/20 p-3">
              <div className="flex">
                <CheckCircleIcon className="h-5 w-5 text-green-400" />
                <p className="ml-3 text-sm font-medium text-green-800 dark:text-green-200">
                  {t('clients.clientUpdated')} {t('clients.redirecting')}
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Basic Information */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-4">
                {t('clients.basicInfo')}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('clients.clientName')} *
                  </label>
                  <input
                    type="text"
                    {...register("client_name")}
                    className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  />
                  {errors.client_name && (
                    <p className="mt-1 text-sm text-red-600">{errors.client_name.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('clients.siteName')}
                  </label>
                  <input
                    type="text"
                    {...register("site_name")}
                    className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('clients.entity')}
                  </label>
                  <input
                    type="text"
                    {...register("entity")}
                    className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('clients.address')}
                  </label>
                  <input
                    type="text"
                    {...register("address")}
                    className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Contact Information */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-4">
                {t('clients.contactInfo')}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('clients.contactEmail')}
                  </label>
                  <input
                    type="email"
                    {...register("contact_email")}
                    className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  />
                  {errors.contact_email && (
                    <p className="mt-1 text-sm text-red-600">{errors.contact_email.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('clients.contactPhone')}
                  </label>
                  <input
                    type="tel"
                    {...register("contact_phone")}
                    className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Equipment List */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100">
                  {t('clients.equipmentList')} *
                </h3>
                <button
                  type="button"
                  onClick={addEquipment}
                  className="inline-flex items-center rounded-md bg-green-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-green-700"
                >
                  <PlusIcon className="mr-1 h-4 w-4" />
                  {t('clients.addEquipment')}
                </button>
              </div>

              <div className="space-y-4">
                {equipmentList.filter(eq => !eq._isDeleted).map((equipment, index) => {
                  const actualIndex = equipmentList.findIndex(eq => eq === equipment);
                  return (
                  <div key={actualIndex} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                    {/* Equipment Header */}
                    <div
                      className="flex items-center justify-between px-4 py-3 bg-gray-50 dark:bg-gray-700 cursor-pointer"
                      onClick={() => toggleEquipmentExpanded(actualIndex)}
                    >
                      <div className="flex items-center gap-3">
                        {expandedEquipment.includes(actualIndex) ? (
                          <ChevronUpIcon className="h-5 w-5 text-gray-500" />
                        ) : (
                          <ChevronDownIcon className="h-5 w-5 text-gray-500" />
                        )}
                        <span className="font-medium text-gray-900 dark:text-gray-100">
                          {equipment.name || `${t('clients.variateur')} ${index + 1}`}
                        </span>
                        {equipment.brands && (
                          <span className="text-sm text-gray-500 dark:text-gray-400">
                            ({equipment.brands})
                          </span>
                        )}
                        {equipment._isNew && (
                          <span className="text-xs bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 px-2 py-0.5 rounded">
                            {t('common.new') || 'New'}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); removeEquipment(actualIndex); }}
                        className="text-red-500 hover:text-red-700 p-1"
                      >
                        <TrashIcon className="h-5 w-5" />
                      </button>
                    </div>

                    {/* Equipment Details (Collapsible) */}
                    {expandedEquipment.includes(actualIndex) && (
                      <div className="p-4 space-y-4">
                        {/* Equipment Name & Brand */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                              {t('clients.equipmentName')} *
                            </label>
                            <input
                              type="text"
                              value={equipment.name}
                              onChange={(e) => updateEquipmentField(actualIndex, 'name', e.target.value)}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                              placeholder={`${t('clients.variateur')} 1`}
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                              {t('clients.brands')}
                            </label>
                            <input
                              type="text"
                              value={equipment.brands}
                              onChange={(e) => updateEquipmentField(actualIndex, 'brands', e.target.value)}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                            />
                          </div>
                        </div>

                        {/* References & Power */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                              {t('clients.equipmentReferences')}
                            </label>
                            <input
                              type="text"
                              value={equipment.equipment_references}
                              onChange={(e) => updateEquipmentField(actualIndex, 'equipment_references', e.target.value)}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                              {t('clients.powerRating')}
                            </label>
                            <input
                              type="text"
                              value={equipment.power_rating}
                              onChange={(e) => updateEquipmentField(actualIndex, 'power_rating', e.target.value)}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                            />
                          </div>
                        </div>

                        {/* Installation Date */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                              {t('clients.installationDate')}
                            </label>
                            <input
                              type="date"
                              value={equipment.installation_date}
                              onChange={(e) => updateEquipmentField(actualIndex, 'installation_date', e.target.value)}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                            />
                          </div>
                        </div>

                        {/* Site Condition */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                            {t('clients.siteCondition')}
                          </label>
                          <textarea
                            value={equipment.site_condition}
                            onChange={(e) => updateEquipmentField(actualIndex, 'site_condition', e.target.value)}
                            rows={2}
                            className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                          />
                        </div>

                        {/* Maintenance */}
                        <div className="space-y-3">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                              {t('clients.plannedPreventiveMaintenance')}
                            </label>
                            <textarea
                              value={equipment.planned_preventive_maintenance}
                              onChange={(e) => updateEquipmentField(actualIndex, 'planned_preventive_maintenance', e.target.value)}
                              rows={2}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                              {t('clients.completedPreventiveMaintenance')}
                            </label>
                            <textarea
                              value={equipment.completed_preventive_maintenance}
                              onChange={(e) => updateEquipmentField(actualIndex, 'completed_preventive_maintenance', e.target.value)}
                              rows={2}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                              {t('clients.correctiveMaintenance')}
                            </label>
                            <textarea
                              value={equipment.corrective_maintenance}
                              onChange={(e) => updateEquipmentField(actualIndex, 'corrective_maintenance', e.target.value)}
                              rows={2}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                            />
                          </div>
                        </div>

                        {/* Spare Parts */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                            {t('clients.sparePartsInventory')}
                          </label>
                          <textarea
                            value={equipment.spare_parts}
                            onChange={(e) => updateEquipmentField(actualIndex, 'spare_parts', e.target.value)}
                            rows={2}
                            className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                          />
                        </div>

                        {/* Notes */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                            {t('clients.additionalNotes')}
                          </label>
                          <textarea
                            value={equipment.notes}
                            onChange={(e) => updateEquipmentField(actualIndex, 'notes', e.target.value)}
                            rows={2}
                            className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );})}
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
              <Link
                href={`/dashboard/admin/clients/${clientId}`}
                className="rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600"
              >
                {t('common.cancel')}
              </Link>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <ArrowPathIcon className="-ml-1 mr-2 h-4 w-4 animate-spin" />
                    {t('common.loading')}
                  </>
                ) : (
                  t('clients.saveChanges')
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardContainer>
  );
}
