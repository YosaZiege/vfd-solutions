"use client";

import { useState, Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { KeyIcon } from "@heroicons/react/24/outline";

interface ApiKeyModalProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  apiKey: string;
  setApiKey: (apiKey: string) => void;
}

export default function ApiKeyModal({
  isOpen,
  setIsOpen,
  apiKey,
  setApiKey,
}: ApiKeyModalProps) {
  const [inputApiKey, setInputApiKey] = useState(apiKey);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!inputApiKey.trim()) {
      setError("API key is required");
      return;
    }

    // Basic validation - OpenAI API keys typically start with sk-
    if (!inputApiKey.startsWith("sk-")) {
      setError("This doesn't look like a valid OpenAI API key");
      return;
    }

    // Save the API key
    setApiKey(inputApiKey);

    // Store in localStorage for persistence
    try {
      localStorage.setItem("openaiApiKey", inputApiKey);
      setSuccess("API key saved successfully!");

      // Clear success message after 3 seconds
      setTimeout(() => {
        setSuccess("");
        setIsOpen(false);
      }, 2000);
    } catch (error) {
      console.error(
        "[ApiKeyModal] Failed to store API key in localStorage:",
        error
      );
      setError("Failed to save API key");
    }
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog
        as="div"
        className="relative z-50"
        onClose={() => {}} // Prevent closing by clicking outside
      >
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/25 dark:bg-black/50" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-3 sm:p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 p-6 text-left align-middle shadow-xl transition-all">
                <div className="flex items-center justify-center mb-4">
                  <div className="h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                    <KeyIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>

                <Dialog.Title
                  as="h3"
                  className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-100 text-center"
                >
                  OpenAI API Key
                </Dialog.Title>

                <div className="mt-2">
                  <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                    Enter your OpenAI API key to connect to the GPT-4o-mini
                    model. Your key is stored locally in your browser and never
                    sent to our servers.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="mt-3 sm:mt-4">
                  <div>
                    <label
                      htmlFor="apiKey"
                      className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
                    >
                      API Key
                    </label>
                    <div className="mt-1">
                      <input
                        type="password"
                        name="apiKey"
                        id="apiKey"
                        className="block w-full rounded-md border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                        value={inputApiKey}
                        onChange={(e) => {
                          setInputApiKey(e.target.value);
                          setError("");
                          setSuccess("");
                        }}
                        placeholder="sk-..."
                        required
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="mt-2 rounded-md bg-red-50 dark:bg-red-900/20 p-3">
                      <div className="flex">
                        <div className="shrink-0">
                          <svg
                            className="h-5 w-5 text-red-400 dark:text-red-300"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                        <div className="ml-3">
                          <p className="text-sm font-medium text-red-800 dark:text-red-200">
                            {error}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {success && (
                    <div className="mt-2 rounded-md bg-green-50 dark:bg-green-900/20 p-3">
                      <div className="flex">
                        <div className="shrink-0">
                          <svg
                            className="h-5 w-5 text-green-400 dark:text-green-300"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                        <div className="ml-3">
                          <p className="text-sm font-medium text-green-800 dark:text-green-200">
                            {success}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex flex-col-reverse sm:flex-row justify-between gap-2 sm:gap-0">
                    <button
                      type="button"
                      className="inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                      onClick={() => setIsOpen(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex justify-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                    >
                      Save API Key
                    </button>
                  </div>
                </form>

                <div className="mt-2">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Need an API key?{" "}
                    <a
                      href="https://platform.openai.com/api-keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300"
                    >
                      Get one from OpenAI
                    </a>
                  </p>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
