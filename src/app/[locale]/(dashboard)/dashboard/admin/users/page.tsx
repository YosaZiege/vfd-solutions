"use client";

import { useRouter } from "next/navigation";
import { useState, Fragment } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useUsers, updateUserRole, UserProfile } from "@/lib/hooks/useUsers";
import DashboardContainer from "@/app/components/DashboardContainer";
import { Dialog, Listbox, Transition, Menu } from "@headlessui/react";
import { CheckIcon, ChevronUpDownIcon } from "@heroicons/react/20/solid";
import Image from "next/image";
import Link from "next/link";
import {
  UserIcon,
  UserPlusIcon,
  ExclamationCircleIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  FunnelIcon,
  CheckCircleIcon,
  XMarkIcon,
  EnvelopeIcon,
  TrashIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";
import { ProfileType, ProfileUpdate, asUpdatePayload } from "@/types/custom";
import { PencilIcon } from "@heroicons/react/24/outline";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

type ProfileWithEmail = ProfileType & {
  email: string;
  username?: string;
  role: string;
};

// Define user schema for validation
const userSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  full_name: z.string().min(2, "Name must be at least 2 characters"),
  role: z.enum(["admin", "user"]),
});

type UserFormData = z.infer<typeof userSchema>;

// Add User Modal Component
function AddUserModal({
  isOpen,
  onClose,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  // Initialize the form
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UserFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(userSchema) as any,
    defaultValues: {
      role: "user",
    },
  });

  const onSubmit = async (data: UserFormData) => {
    setIsSubmitting(true);
    setError("");

    try {
      // Create new user via API
      const response = await fetch("/api/users/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to create user");
      }

      // Success
      reset();
      setSuccess(true);
      setTimeout(() => {
        onClose();
        onSuccess();
      }, 1500);
    } catch (error: any) {
      console.error("[AdminUsers] Error creating user:", error);
      setError(error.message || "Failed to create user");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      aria-labelledby="modal-title"
      role="dialog"
      aria-modal="true"
    >
      {/* Background overlay */}
      <div
        className="fixed inset-0 transition-opacity"
        style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
        onClick={onClose}
      ></div>

      <div className="flex min-h-full items-center justify-center p-3 sm:p-4 text-center">
        {/* Modal panel */}
        <div className="relative transform overflow-hidden rounded-lg bg-white dark:bg-gray-800 text-left shadow-xl transition-all sm:my-8 w-full sm:max-w-lg mx-3 sm:mx-0">
          <div className="bg-white dark:bg-gray-800 px-3 sm:px-4 pb-3 sm:pb-4 pt-4 sm:pt-5">
            <div className="sm:flex sm:items-start">
              <div className="absolute top-0 right-0 hidden pt-3 pr-3 sm:pt-4 sm:pr-4 sm:block">
                <button
                  type="button"
                  className="rounded-md bg-white dark:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-gray-500 dark:hover:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                  onClick={onClose}
                >
                  <span className="sr-only">Close</span>
                  <XMarkIcon className="h-6 w-6" aria-hidden="true" />
                </button>
              </div>

              <div className="w-full">
                <h3 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-gray-100 mb-3 sm:mb-5">
                  Add New User
                </h3>

                {error && (
                  <div className="mb-3 sm:mb-4 rounded-md bg-red-50 dark:bg-red-900/20 p-2 sm:p-3">
                    <div className="flex">
                      <div className="shrink-0">
                        <ExclamationCircleIcon
                          className="h-4 w-4 sm:h-5 sm:w-5 text-red-400 dark:text-red-300"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="ml-2 sm:ml-3">
                        <p className="text-xs sm:text-sm font-medium text-red-800 dark:text-red-200">
                          {error}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {success && (
                  <div className="mb-3 sm:mb-4 rounded-md bg-green-50 dark:bg-green-900/20 p-2 sm:p-3">
                    <div className="flex">
                      <div className="shrink-0">
                        <CheckCircleIcon
                          className="h-4 w-4 sm:h-5 sm:w-5 text-green-400 dark:text-green-300"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="ml-2 sm:ml-3">
                        <p className="text-xs sm:text-sm font-medium text-green-800 dark:text-green-200">
                          User created successfully!
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <form
                  onSubmit={handleSubmit(onSubmit)}
                  className="space-y-3 sm:space-y-4"
                >
                  <div className="space-y-4">
                    <div>
                      <label
                        htmlFor="email"
                        className="block text-sm font-medium text-gray-700 dark:text-gray-300"
                      >
                        Email Address *
                      </label>
                      <div className="mt-1 relative rounded-md shadow-sm">
                        <input
                          type="email"
                          id="email"
                          {...register("email")}
                          className="block w-full rounded-md border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                          placeholder="user@example.com"
                          disabled={isSubmitting}
                        />
                      </div>
                      {errors.email && (
                        <p className="mt-1 text-sm text-red-600">
                          {errors.email.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="password"
                        className="block text-sm font-medium text-gray-700 dark:text-gray-300"
                      >
                        Password *
                      </label>
                      <input
                        type="password"
                        id="password"
                        {...register("password")}
                        className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                        disabled={isSubmitting}
                      />
                      {errors.password && (
                        <p className="mt-1 text-sm text-red-600">
                          {errors.password.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="full_name"
                        className="block text-sm font-medium text-gray-700 dark:text-gray-300"
                      >
                        Full Name *
                      </label>
                      <input
                        type="text"
                        id="full_name"
                        {...register("full_name")}
                        className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                        placeholder="John Doe"
                        disabled={isSubmitting}
                      />
                      {errors.full_name && (
                        <p className="mt-1 text-sm text-red-600">
                          {errors.full_name.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="role"
                        className="block text-sm font-medium text-gray-700 dark:text-gray-300"
                      >
                        Role *
                      </label>
                      <select
                        id="role"
                        {...register("role")}
                        className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 py-2 px-3 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                        disabled={isSubmitting}
                      >
                        <option value="user">User</option>
                        <option value="admin">Administrator</option>
                      </select>
                      {errors.role && (
                        <p className="mt-1 text-sm text-red-600">
                          {errors.role.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-8 flex justify-end space-x-3">
                    <button
                      type="button"
                      onClick={onClose}
                      className="rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                      disabled={isSubmitting}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? (
                        <>
                          <ArrowPathIcon className="-ml-1 mr-2 h-4 w-4 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        "Create User"
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function UserManagement() {
  const router = useRouter();
  const { user, profile, isAdmin } = useAuth();
  const { users, isLoading, isError, errorMessage, mutate } = useUsers(isAdmin);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [showEditModal, setShowEditModal] = useState(false);
  const [userToEdit, setUserToEdit] = useState<UserProfile | null>(null);
  const [processingIds, setProcessingIds] = useState<string[]>([]);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState<UserProfile | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [selectedRole, setSelectedRole] = useState("");
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addUserSuccess, setAddUserSuccess] = useState(false);
  const [addUserError, setAddUserError] = useState("");

  // DashboardContainer handles admin-only access control

  // Filter users based on search term and role filter
  const filteredUsers = (users || []).filter((user) => {
    // Search term filter
    const matchesSearch =
      searchTerm === "" ||
      user.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase());

    // Role filter
    const matchesRole = roleFilter === "" || user.role === roleFilter;

    return matchesSearch && matchesRole;
  });

  const handleEditClick = (user: UserProfile) => {
    setUserToEdit(user);
    setSelectedRole(user.role || "");
    setShowEditModal(true);
    setUpdateSuccess(false);
  };

  const handleDeleteClick = (user: UserProfile) => {
    setUserToDelete(user);
    setShowDeleteModal(true);
    setDeleteError("");
  };

  const handleUpdateRole = async () => {
    if (!userToEdit) return;

    try {
      // Add to processing list
      setProcessingIds((prev) => [...prev, userToEdit.id]);

      // Update user role using our hook function
      await updateUserRole(userToEdit.id, selectedRole as "admin" | "user");

      // Optimistically update the SWR cache
      mutate(
        (currentUsers) => {
          if (!currentUsers) return currentUsers;
          return currentUsers.map((u) =>
            u.id === userToEdit.id
              ? ({ ...u, role: selectedRole } as UserProfile)
              : u
          );
        },
        false // Don't revalidate immediately
      );

      setUpdateSuccess(true);
    } catch (error: unknown) {
      console.error("[AdminUsers] Error updating user role:", error);
      // We don't need to manually set error message since SWR will handle it
    } finally {
      if (userToEdit) {
        setProcessingIds((prev) => prev.filter((id) => id !== userToEdit.id));
      }
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;

    try {
      // Add to processing list
      setProcessingIds((prev) => [...prev, userToDelete.id]);
      setDeleteError("");

      // Call the delete API
      const response = await fetch(
        `/api/users/delete?userId=${userToDelete.id}`,
        {
          method: "DELETE",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to delete user");
      }

      // Optimistically update the SWR cache
      mutate(
        (currentUsers) => {
          if (!currentUsers) return currentUsers;
          return currentUsers.filter((u) => u.id !== userToDelete.id);
        },
        false // Don't revalidate immediately
      );

      // Close modal
      setShowDeleteModal(false);
      setUserToDelete(null);
    } catch (error: unknown) {
      console.error("[AdminUsers] Error deleting user:", error);
      setDeleteError(
        error instanceof Error ? error.message : "Failed to delete user"
      );
    } finally {
      if (userToDelete) {
        setProcessingIds((prev) => prev.filter((id) => id !== userToDelete.id));
      }
    }
  };

  const resetFilters = () => {
    setSearchTerm("");
    setRoleFilter("");
  };

  return (
    <DashboardContainer
      title="User Management"
      description="Manage users and roles in the platform"
      adminOnly={false}
    >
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
                <p>{errorMessage || "Failed to load users"}</p>
              </div>
              <div className="mt-2">
                <button
                  onClick={() => mutate()}
                  className="rounded-md bg-red-50 dark:bg-red-900/30 px-2 py-1.5 text-sm font-medium text-red-800 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-900/50 focus:outline-none focus:ring-2 focus:ring-red-600 focus:ring-offset-2"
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
        <div className="flex flex-col gap-3">
          <form className="flex-1">
            <div className="relative rounded-md shadow-sm">
              <div
                className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3"
                style={{ pointerEvents: "none" }}
              >
                <MagnifyingGlassIcon
                  className="h-4 w-4 text-gray-400 dark:text-gray-500"
                  aria-hidden="true"
                />
              </div>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="block w-full rounded-md border border-gray-300 dark:text-gray-100 dark:border-gray-600 pl-10 py-2 focus:border-blue-500 focus:outline-none focus:ring-0 text-gray-900 dark:bg-gray-700 text-sm placeholder:text-gray-400 dark:placeholder:text-gray-500"
                placeholder="Search users by name or email..."
              />
            </div>
          </form>

          <div className="flex flex-wrap gap-2">
            <select
              id="roleFilter"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="block rounded-md border border-gray-300 dark:border-gray-600 py-2 pl-3 pr-10 text-gray-900 dark:text-gray-100 dark:bg-gray-700 focus:border-blue-500 focus:outline-none focus:ring-0 text-sm shadow-sm min-h-10"
            >
              <option value="">All Roles</option>
              <option value="admin">Administrator</option>
              <option value="user">User</option>
            </select>

            <button
              onClick={resetFilters}
              className="inline-flex items-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 sm:px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 min-h-10"
            >
              <FunnelIcon className="mr-1.5 sm:mr-2 h-4 w-4 text-gray-400 shrink-0" />
              <span>Reset</span>
            </button>

            <button
              onClick={() => {
                setShowAddModal(true);
                setAddUserSuccess(false);
                setAddUserError("");
              }}
              className="inline-flex items-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-3 sm:px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 min-h-10"
            >
              <UserPlusIcon
                className="mr-1.5 sm:mr-2 h-4 w-4 sm:h-5 sm:w-5 shrink-0"
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">Add User</span>
            </button>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-lg bg-white dark:bg-gray-800 shadow">
        <div className="px-4 py-5 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-medium text-gray-900 dark:text-gray-100">
                Users
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Total: {filteredUsers.length} users
              </p>
            </div>
            <p className="mt-2 text-xs text-gray-500 italic sm:mt-0">
              Scroll horizontally to view all data on mobile
            </p>
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="border-t border-gray-200 px-4 py-5 text-center sm:px-6">
            <UserIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-gray-100">
              No users found
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {searchTerm || roleFilter
                ? "Try adjusting your filters"
                : "No users in the system yet"}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th
                    scope="col"
                    className="px-3 sm:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400"
                  >
                    Name
                  </th>
                  <th
                    scope="col"
                    className="px-3 sm:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400 hidden md:table-cell"
                  >
                    Email
                  </th>
                  <th
                    scope="col"
                    className="px-3 sm:px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400"
                  >
                    Role
                  </th>
                  <th
                    scope="col"
                    className="px-3 sm:px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 hidden lg:table-cell"
                  >
                    Last Activity
                  </th>
                  <th
                    scope="col"
                    className="px-3 sm:px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800">
                {filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td className="px-3 sm:px-6 py-3 sm:py-4">
                      <div className="flex items-center">
                        <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-700">
                          {user.avatar_url ? (
                            <img
                              src={user.avatar_url}
                              alt={user.full_name || "User"}
                              className="h-9 w-9 sm:h-10 sm:w-10 rounded-full object-cover"
                            />
                          ) : (
                            <UserIcon className="h-5 w-5 sm:h-6 sm:w-6 text-gray-500 dark:text-gray-400" />
                          )}
                        </div>
                        <div className="ml-3">
                          <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate max-w-[120px] sm:max-w-[200px] md:max-w-full">
                            {user.full_name || "Unnamed User"}
                          </div>
                          <div className="text-xs text-gray-500 truncate max-w-[120px] sm:max-w-[200px] md:max-w-full">
                            {user.username ? `@${user.username}` : ""}
                          </div>
                          <div className="mt-0.5 text-xs text-gray-500 md:hidden truncate max-w-[120px] sm:max-w-[200px]">
                            {user.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 sm:px-6 py-3 sm:py-4 text-sm text-gray-500 hidden md:table-cell">
                      {user.email}
                    </td>
                    <td className="whitespace-nowrap px-3 sm:px-6 py-3 sm:py-4">
                      <span
                        className={`inline-flex rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-xs font-semibold leading-none ${
                          user.role === "admin"
                            ? "bg-purple-100 text-purple-800"
                            : user.role === "user"
                            ? "bg-green-100 text-green-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {user.role === "admin"
                          ? "Admin"
                          : user.role === "user"
                          ? "User"
                          : user.role || "No Role"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm text-gray-500 hidden lg:table-cell">
                      {user.updated_at
                        ? new Date(user.updated_at).toLocaleDateString()
                        : "Never"}
                    </td>
                    <td className="whitespace-nowrap px-3 sm:px-6 py-3 sm:py-4 text-right text-sm font-medium">
                      <div className="flex justify-end gap-1.5 sm:gap-2">
                        <button
                          onClick={() => handleEditClick(user)}
                          disabled={processingIds.includes(user.id)}
                          className="p-1.5 sm:p-2 text-blue-600 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-md transition-colors disabled:opacity-50 min-h-9 min-w-9 flex items-center justify-center"
                          title="Edit user role"
                        >
                          {processingIds.includes(user.id) ? (
                            <ArrowPathIcon className="h-4 w-4 sm:h-5 sm:w-5 animate-spin" />
                          ) : (
                            <PencilIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                          )}
                        </button>

                        <button
                          onClick={() => handleDeleteClick(user)}
                          disabled={
                            processingIds.includes(user.id) ||
                            user.id === profile?.id
                          }
                          className="p-1.5 sm:p-2 text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-colors disabled:opacity-50 min-h-9 min-w-9 flex items-center justify-center"
                          title={
                            user.id === profile?.id
                              ? "Cannot delete your own account"
                              : "Delete user"
                          }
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

      {/* Add User Modal */}
      <AddUserModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={() => {
          setAddUserSuccess(true);
          // Refresh user list using SWR mutate
          mutate();
        }}
      />

      {/* Delete User Confirmation Modal */}
      {showDeleteModal && userToDelete && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto"
          aria-labelledby="modal-title"
          role="dialog"
          aria-modal="true"
        >
          {/* Background overlay */}
          <div
            className="fixed inset-0 transition-opacity"
            style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
            onClick={() => {
              setShowDeleteModal(false);
              setUserToDelete(null);
            }}
          ></div>

          <div className="flex min-h-full items-center justify-center p-4 text-center sm:p-0">
            {/* Modal panel */}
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
                    <h3
                      className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-100"
                      id="modal-title"
                    >
                      Delete User
                    </h3>
                    <div className="mt-2">
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        Are you sure you want to delete the user{" "}
                        <span className="font-semibold text-gray-700 dark:text-gray-300">
                          {userToDelete.full_name || userToDelete.email}
                        </span>
                        ? This action cannot be undone, and the user will
                        permanently lose access to the platform.
                      </p>
                    </div>

                    {deleteError && (
                      <div className="mt-4 rounded-md bg-red-50 dark:bg-red-900/20 p-3">
                        <div className="flex">
                          <div className="shrink-0">
                            <ExclamationCircleIcon
                              className="h-5 w-5 text-red-400 dark:text-red-300"
                              aria-hidden="true"
                            />
                          </div>
                          <div className="ml-3">
                            <p className="text-sm font-medium text-red-800 dark:text-red-200">
                              {deleteError}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                <button
                  type="button"
                  className="inline-flex w-full justify-center rounded-md border border-transparent bg-red-600 dark:bg-red-700 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-red-700 dark:hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                  onClick={handleDeleteUser}
                  disabled={processingIds.includes(userToDelete.id)}
                >
                  {processingIds.includes(userToDelete.id) ? (
                    <>
                      <ArrowPathIcon className="-ml-1 mr-2 h-4 w-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    "Delete"
                  )}
                </button>
                <button
                  type="button"
                  className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2 text-base font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:mt-0 sm:w-auto sm:text-sm"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setUserToDelete(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {showEditModal && userToEdit && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto"
          aria-labelledby="modal-title"
          role="dialog"
          aria-modal="true"
        >
          {/* Background overlay */}
          <div
            className="fixed inset-0 transition-opacity"
            style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
            onClick={() => {
              setShowEditModal(false);
              setUserToEdit(null);
            }}
          ></div>

          <div className="flex min-h-full items-center justify-center p-4 text-center sm:p-0">
            {/* Modal panel */}
            <div className="relative transform overflow-hidden rounded-lg bg-white dark:bg-gray-800 text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg">
              <div className="bg-white dark:bg-gray-800 px-4 pb-4 pt-5 sm:p-6 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <div className="absolute top-0 right-0 hidden pt-4 pr-4 sm:block">
                    <button
                      type="button"
                      className="rounded-md bg-white dark:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-gray-500 dark:hover:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                      onClick={() => {
                        setShowEditModal(false);
                        setUserToEdit(null);
                      }}
                    >
                      <span className="sr-only">Close</span>
                      <XMarkIcon className="h-6 w-6" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="w-full">
                    <div className="flex items-center mb-4">
                      <div className="mr-4 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/20">
                        <UserIcon
                          className="h-6 w-6 text-blue-600 dark:text-blue-400"
                          aria-hidden="true"
                        />
                      </div>
                      <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                        Edit User Role
                      </h3>
                    </div>

                    <div>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                        You are changing the role for{" "}
                        <strong className="font-medium text-gray-900 dark:text-gray-100">
                          {userToEdit.full_name || userToEdit.email}
                        </strong>
                        . This will affect what actions they can perform in the
                        system.
                      </p>

                      {updateSuccess && (
                        <div className="mb-4 rounded-md bg-green-50 dark:bg-green-900/20 p-3">
                          <div className="flex">
                            <div className="shrink-0">
                              <CheckCircleIcon
                                className="h-5 w-5 text-green-400 dark:text-green-300"
                                aria-hidden="true"
                              />
                            </div>
                            <div className="ml-3">
                              <p className="text-sm font-medium text-green-800 dark:text-green-200">
                                User role updated successfully
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="mt-4">
                        <label
                          htmlFor="role"
                          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                        >
                          Role
                        </label>
                        <select
                          id="role"
                          className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm text-gray-900 dark:text-gray-100 dark:bg-gray-900"
                          style={{ height: "38px" }}
                          value={selectedRole}
                          onChange={(e) => setSelectedRole(e.target.value)}
                        >
                          <option value="">No Role</option>
                          <option value="admin">Administrator</option>
                          <option value="user">User</option>
                        </select>
                      </div>

                      <div className="mt-4 bg-gray-50 dark:bg-gray-800 rounded-md p-3">
                        <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                          <strong className="text-gray-700 dark:text-gray-300">
                            Administrator:
                          </strong>{" "}
                          Full access to all features including user management.
                          <br />
                          <strong className="text-gray-700 dark:text-gray-300">
                            User:
                          </strong>{" "}
                          Read-only access to documentation.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6">
                <button
                  type="button"
                  className="inline-flex justify-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:ml-3"
                  onClick={handleUpdateRole}
                  disabled={
                    processingIds.includes(userToEdit.id) ||
                    selectedRole === userToEdit.role
                  }
                >
                  {processingIds.includes(userToEdit.id) ? (
                    <>
                      <ArrowPathIcon className="-ml-1 mr-2 h-4 w-4 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    "Update Role"
                  )}
                </button>
                <button
                  type="button"
                  className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-2 text-base font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:mt-0 sm:w-auto sm:text-sm"
                  onClick={() => {
                    setShowEditModal(false);
                    setUserToEdit(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardContainer>
  );
}
