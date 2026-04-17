"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslations } from "next-intl";
import { EyeIcon, EyeSlashIcon, PlusIcon, TrashIcon, ChevronDownIcon, ChevronUpIcon } from "@heroicons/react/24/outline";
import DashboardContainer from "@/app/components/DashboardContainer";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
} from "@heroicons/react/24/outline";

// Equipment entry type
type EquipmentEntry = {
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
};

const clientSchema = z.object({
  // Login credentials
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  // Client info
  client_name: z.string().min(2, "Client name must be at least 2 characters"),
  site_name: z.string().optional(),
  entity: z.string().optional(),
  contact_email: z.string().email("Invalid email").optional().or(z.literal("")),
  contact_phone: z.string().optional(),
  address: z.string().optional(),
});

type ClientFormData = z.infer<typeof clientSchema>;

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
};

export default function NewClientPage() {
  const router = useRouter();
  const { profile } = useAuth();
  const t = useTranslations();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [equipmentList, setEquipmentList] = useState<EquipmentEntry[]>([{ ...emptyEquipment }]);
  const [expandedEquipment, setExpandedEquipment] = useState<number[]>([0]);

  const addEquipment = () => {
    setEquipmentList([...equipmentList, { ...emptyEquipment }]);
    setExpandedEquipment([...expandedEquipment, equipmentList.length]);
  };

  const removeEquipment = (index: number) => {
    if (equipmentList.length > 1) {
      setEquipmentList(equipmentList.filter((_, i) => i !== index));
      setExpandedEquipment(expandedEquipment.filter(i => i !== index).map(i => i > index ? i - 1 : i));
    }
  };

  const updateEquipment = (index: number, field: keyof EquipmentEntry, value: string) => {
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
    formState: { errors },
  } = useForm<ClientFormData>({
    resolver: zodResolver(clientSchema) as any,
  });

  const onSubmit = async (data: ClientFormData) => {
    setIsSubmitting(true);
    setError("");

    try {
      // Validate equipment - at least one with a name
      const validEquipment = equipmentList.filter(eq => eq.name.trim() !== "");
      if (validEquipment.length === 0) {
        throw new Error("At least one equipment with a name is required");
      }

      // Call API to create client with user account and equipment
      const response = await fetch('/api/clients/create-with-user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: data.email,
          password: data.password,
          client_name: data.client_name,
          site_name: data.site_name || null,
          entity: data.entity || null,
          contact_email: data.contact_email || data.email,
          contact_phone: data.contact_phone || null,
          address: data.address || null,
          created_by: profile?.id || null,
          equipment: validEquipment,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to create client');
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/dashboard/admin/clients");
      }, 1500);
    } catch (err: any) {
      console.error("[NewClient] Error creating client:", err);
      setError(err.message || "Failed to create client");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardContainer
      title={t('clients.addClient')}
      description={t('clients.description')}
      adminOnly={true}
    >
      <div className="mb-4">
        <Link
          href="/dashboard/admin/clients"
          className="inline-flex items-center text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
        >
          <ArrowLeftIcon className="mr-1 h-4 w-4" />
          {t('clients.backToClients')}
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
                  {t('clients.clientCreated')} {t('clients.redirecting')}
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Login Credentials */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-4">
                {t('clients.loginCredentials')}
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                {t('clients.loginCredentialsDesc')}
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('clients.loginEmail')} *
                  </label>
                  <input
                    type="email"
                    {...register("email")}
                    className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                    placeholder={t('placeholders.emailExample')}
                  />
                  {errors.email && (
                    <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('clients.password')} *
                  </label>
                  <div className="relative mt-1">
                    <input
                      type={showPassword ? "text" : "password"}
                      {...register("password")}
                      className="block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 pr-10 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                      placeholder={t('placeholders.password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-500"
                    >
                      {showPassword ? (
                        <EyeSlashIcon className="h-5 w-5" />
                      ) : (
                        <EyeIcon className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
                  )}
                </div>
              </div>
            </div>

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
                    placeholder={t('placeholders.companyName')}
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
                    placeholder={t('placeholders.siteLocation')}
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
                    placeholder={t('placeholders.businessEntity')}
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
                    placeholder={t('placeholders.fullAddress')}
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
                    placeholder={t('placeholders.emailExample')}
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
                    placeholder={t('placeholders.phoneExample')}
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
                {equipmentList.map((equipment, index) => (
                  <div key={index} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                    {/* Equipment Header */}
                    <div
                      className="flex items-center justify-between px-4 py-3 bg-gray-50 dark:bg-gray-700 cursor-pointer"
                      onClick={() => toggleEquipmentExpanded(index)}
                    >
                      <div className="flex items-center gap-3">
                        {expandedEquipment.includes(index) ? (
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
                      </div>
                      {equipmentList.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); removeEquipment(index); }}
                          className="text-red-500 hover:text-red-700 p-1"
                        >
                          <TrashIcon className="h-5 w-5" />
                        </button>
                      )}
                    </div>

                    {/* Equipment Details (Collapsible) */}
                    {expandedEquipment.includes(index) && (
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
                              onChange={(e) => updateEquipment(index, 'name', e.target.value)}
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
                              onChange={(e) => updateEquipment(index, 'brands', e.target.value)}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                              placeholder={t('placeholders.equipmentBrands')}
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
                              onChange={(e) => updateEquipment(index, 'equipment_references', e.target.value)}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                              placeholder={t('placeholders.modelNumbers')}
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                              {t('clients.powerRating')}
                            </label>
                            <input
                              type="text"
                              value={equipment.power_rating}
                              onChange={(e) => updateEquipment(index, 'power_rating', e.target.value)}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                              placeholder={t('placeholders.powerExample')}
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
                              onChange={(e) => updateEquipment(index, 'installation_date', e.target.value)}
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
                            onChange={(e) => updateEquipment(index, 'site_condition', e.target.value)}
                            rows={2}
                            className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                            placeholder={t('placeholders.siteConditionDesc')}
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
                              onChange={(e) => updateEquipment(index, 'planned_preventive_maintenance', e.target.value)}
                              rows={2}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                              placeholder={t('placeholders.scheduledMaintenance')}
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                              {t('clients.completedPreventiveMaintenance')}
                            </label>
                            <textarea
                              value={equipment.completed_preventive_maintenance}
                              onChange={(e) => updateEquipment(index, 'completed_preventive_maintenance', e.target.value)}
                              rows={2}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                              placeholder={t('placeholders.completedMaintenance')}
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                              {t('clients.correctiveMaintenance')}
                            </label>
                            <textarea
                              value={equipment.corrective_maintenance}
                              onChange={(e) => updateEquipment(index, 'corrective_maintenance', e.target.value)}
                              rows={2}
                              className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                              placeholder={t('placeholders.repairActions')}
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
                            onChange={(e) => updateEquipment(index, 'spare_parts', e.target.value)}
                            rows={2}
                            className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                            placeholder={t('placeholders.sparePartsList')}
                          />
                        </div>

                        {/* Notes */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                            {t('clients.additionalNotes')}
                          </label>
                          <textarea
                            value={equipment.notes}
                            onChange={(e) => updateEquipment(index, 'notes', e.target.value)}
                            rows={2}
                            className="mt-1 block w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                            placeholder={t('placeholders.additionalNotesDesc')}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
              <Link
                href="/dashboard/admin/clients"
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
                  t('clients.createClient')
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardContainer>
  );
}
