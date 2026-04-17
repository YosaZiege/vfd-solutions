"use client";

import { useState, useRef, useEffect, Fragment } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { parseMessage } from "@/lib/messageParser";
import {
  PaperAirplaneIcon,
  PhotoIcon,
  ArrowPathIcon,
  PaperClipIcon,
} from "@heroicons/react/24/outline";
import Image from "next/image";
import Link from "next/link";
import { Disclosure, Transition, Dialog } from "@headlessui/react";
import { ChevronDownIcon } from "@heroicons/react/20/solid";

type MessageType = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  isLoading?: boolean;
};

// API Key Modal Component
const ApiKeyModal = ({
  isOpen,
  setIsOpen,
  apiKey,
  setApiKey,
}: {
  isOpen: boolean;
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  apiKey: string;
  setApiKey: React.Dispatch<React.SetStateAction<string>>;
}) => {
  const [keyInput, setKeyInput] = useState(apiKey);
  const [saveError, setSaveError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim()) {
      setSaveError("Please enter a valid API key");
      return;
    }
    setApiKey(keyInput.trim());
    setIsOpen(false);
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-10" onClose={() => {}}>
        {" "}
        {/* Prevent closing on backdrop click */}
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/25" />
        </Transition.Child>
        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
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
                <Dialog.Title
                  as="h3"
                  className="text-lg font-medium leading-6 text-gray-900 dark:text-gray-100"
                >
                  Hugging Face API Key
                </Dialog.Title>
                <div className="mt-2">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    To use the AI assistant, please enter your Hugging Face API
                    key. This key will be stored locally in your browser and is
                    not sent to our servers.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="mt-4">
                  <div className="mt-2">
                    <input
                      type="password"
                      className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:border-blue-500 focus:ring-blue-500"
                      value={keyInput}
                      onChange={(e) => setKeyInput(e.target.value)}
                      placeholder="Enter Hugging Face API Key"
                    />
                  </div>
                  {saveError && (
                    <div className="mt-2 text-sm text-red-500 dark:text-red-400">
                      {saveError}
                    </div>
                  )}
                  <div className="mt-4">
                    <button
                      type="submit"
                      className="inline-flex justify-center rounded-md border border-transparent bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                    >
                      Save API Key
                    </button>
                  </div>
                </form>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};

export default function AIAssistant() {
  const { user, profile } = useAuth();
  const t = useTranslations();
  const [messages, setMessages] = useState<MessageType[]>([
    {
      id: "0",
      role: "assistant",
      content:
        "Hello! I'm your electrical troubleshooting assistant. Ask me anything about electrical systems, equipment manuals, or error codes. You can also upload an image of an error display, and I'll help identify the problem.",
      timestamp: new Date(),
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showSourceDetails, setShowSourceDetails] = useState(false);
  const [currentSources, setCurrentSources] = useState<
    Array<{ title: string; id: string; url?: string }>
  >([]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!inputValue.trim() && !imageFile) || isProcessing) return;

    // Generate a unique ID for the new message
    const messageId = Date.now().toString();

    // Add user message to the chat
    const userMessage: MessageType = {
      id: messageId,
      role: "user",
      content: inputValue.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");

    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    // Add a loading message from assistant
    const loadingMessage: MessageType = {
      id: `assistant-${messageId}`,
      role: "assistant",
      content: "Searching electrical documentation and analyzing your query... This may take up to 60 seconds for complex questions.",
      timestamp: new Date(),
      isLoading: true,
    };
    setMessages((prev) => [...prev, loadingMessage]);
    setIsProcessing(true);

    try {
      // Process image if there is one (placeholder for future implementation)
      if (imageFile) {
        // In a real implementation, we would upload the image and process it
        // For now, we'll just clear the image preview
        setImageFile(null);
        setImagePreview(null);
      }

      // Get response from API route
      let response;
      let confidence = 0;
      let sources: Array<{ title: string; id: string; url?: string }> = [];

      // Create a timeout promise for the API call (60s to match server timeout)
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error("Request timed out")), 60000); // 60 second timeout
      });

      // Make API call to server-side chat endpoint
      const apiCall = fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message: inputValue.trim() }),
      });

      // Race between the API call and timeout
      const apiResponse = await Promise.race([apiCall, timeoutPromise]);

      if (!apiResponse.ok) {
        const errorData = await apiResponse.json();
        throw new Error(errorData.error || "Failed to get response");
      }

      const assistantResponse = await apiResponse.json();
      response = assistantResponse.answer;
      confidence = assistantResponse.confidence || 0;
      sources = assistantResponse.sources || [];

      // Save sources for later display
      if (sources.length > 0) {
        setCurrentSources(sources);
      }

      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === `assistant-${messageId}`
            ? {
                ...msg,
                content: response,
                isLoading: false,
              }
            : msg
        )
      );

      // Store interaction in database (don't await to avoid blocking)
      if (user) {
        // Use type assertion to work around Supabase typing limitations
        supabase
          .from("ai_interactions")
          .insert([
            {
              user_id: user.id,
              query: inputValue.trim(),
              response: response,
              confidence_score: confidence,
              sources: sources.length ? JSON.stringify(sources) : null,
            },
          ] as any)
          .then(
            () => {
              // Successfully stored
            },
            (err: any) => {
              console.error("[Assistant] Failed to store interaction:", err);
            }
          );
      }
    } catch (error: any) {
      console.error("[Assistant] Error processing query:", error);

      // Determine error message based on error type
      let errorMessage =
        "I'm sorry, I encountered an error processing your request.";

      if (error.message === "Request timed out") {
        errorMessage =
          "The query is taking longer than expected (60s). This can happen with complex electrical queries. Try:\n• Breaking your question into smaller parts\n• Being more specific about equipment models or codes\n• Checking your internet connection";
      } else if (
        error.message?.includes("fetch") ||
        error.message?.includes("network")
      ) {
        errorMessage =
          "Network error. Please check your internet connection and try again.";
      } else if (error.message?.includes("API key")) {
        errorMessage = "API key error. Please check your API key settings.";
      }

      // Show error message
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === `assistant-${messageId}`
            ? {
                ...msg,
                content: errorMessage,
                isLoading: false,
              }
            : msg
        )
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const getSimulatedResponse = (query: string): string => {
    // This is a placeholder function that returns simulated responses
    // In the actual implementation, this would call the RAG system

    const lowerQuery = query.toLowerCase();

    if (lowerQuery.includes("hello") || lowerQuery.includes("hi")) {
      return "Hello! How can I assist you with electrical troubleshooting today?";
    } else if (
      lowerQuery.includes("error code") ||
      lowerQuery.includes("error")
    ) {
      return "I see you're asking about an error code. To help you properly, I'd need the specific error code and the equipment model. This would typically be displayed on the unit or in the manual. For common error codes, check that power connections are secure and that circuit breakers haven't tripped. If you can provide more details, I can offer more specific troubleshooting steps.";
    } else if (
      lowerQuery.includes("circuit breaker") ||
      lowerQuery.includes("trip")
    ) {
      return "Circuit breaker trips are commonly caused by overloaded circuits, short circuits, or ground fault surges. To troubleshoot:\n\n1. Unplug all devices on the circuit\n2. Reset the breaker\n3. Gradually reconnect devices to identify which one causes the trip\n\nIf the breaker trips with no load, you may have a short circuit requiring professional inspection. Always ensure the electrical load doesn't exceed 80% of the circuit's capacity.";
    } else if (lowerQuery.includes("voltage") || lowerQuery.includes("volt")) {
      return "Standard voltage readings should be:\n- Residential outlets: 110-120V (North America) or 220-240V (Europe/Asia)\n- Three-phase commercial: 208V or 480V\n\nIf you're measuring inconsistent voltage, check for:\n1. Loose connections\n2. Corroded terminals\n3. Upstream distribution issues\n\nAlways use proper safety equipment when measuring voltage and ensure the meter is set to the correct range.";
    } else if (imageFile) {
      return "I see you've uploaded an image. In the full implementation, I would analyze this image to identify error codes, equipment models, or electrical diagrams. For now, I can tell you that image analysis can help with:\n\n- Reading error codes from displays\n- Identifying wire connections\n- Recognizing component layouts\n\nPlease also describe what I'm looking at to help me provide better assistance.";
    } else {
      return "Thank you for your question. In the full implementation, I would search through our documentation database to find the most relevant information. For now, I recommend checking the documentation library for specific equipment manuals and troubleshooting guides. If you have an error code or specific model number, including that in your question will help me provide more accurate assistance.";
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Only allow image files
    if (!file.type.startsWith("image/")) {
      alert("Please upload an image file");
      return;
    }

    setImageFile(file);

    // Create a preview URL
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Source display component for showing references (internal docs and web sources)
  const SourceDisplay = ({
    sources,
  }: {
    sources: Array<{ title: string; id: string; url?: string }>;
  }) => {
    if (!sources || sources.length === 0) return null;

    // Separate internal and web sources
    const internalSources = sources.filter((s) => !s.url);
    const webSources = sources.filter((s) => s.url);

    return (
      <div className="mt-2 text-sm">
        <Disclosure>
          {({ open }) => (
            <div className="w-full">
              <Disclosure.Button className="flex items-center text-blue-600 hover:text-blue-700">
                <span>View Sources ({sources.length})</span>
                <ChevronDownIcon
                  className={`${
                    open ? "transform rotate-180" : ""
                  } w-4 h-4 ml-1`}
                />
              </Disclosure.Button>
              <Disclosure.Panel className="pt-2 pb-1 space-y-3">
                {internalSources.length > 0 && (
                  <div>
                    <p className="font-semibold text-gray-700 mb-1">
                      📚 Internal Documentation ({internalSources.length})
                    </p>
                    <ul className="pl-5 list-disc space-y-1">
                      {internalSources.map((source, index) => (
                        <li key={`internal-${index}`}>
                          <Link
                            href={`/dashboard/library/${source.id}`}
                            className="text-blue-600 hover:underline"
                          >
                            {source.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {webSources.length > 0 && (
                  <div>
                    <p className="font-semibold text-gray-700 mb-1">
                      🌐 Web Sources ({webSources.length})
                    </p>
                    <ul className="pl-5 list-disc space-y-1">
                      {webSources.map((source, index) => (
                        <li key={`web-${index}`}>
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline inline-flex items-center gap-1"
                          >
                            {source.title}
                            <svg
                              className="w-3 h-3"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                              />
                            </svg>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Disclosure.Panel>
            </div>
          )}
        </Disclosure>
      </div>
    );
  };

  return (
    <div className="h-[calc(100vh-7rem)] sm:h-[calc(100vh-6rem)] lg:h-[calc(100vh-3rem)] flex flex-col rounded-lg bg-white dark:bg-gray-800 shadow overflow-hidden">
      {/* Header */}
      <div className="border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-3 sm:px-4 sm:py-4 md:px-6">
        <div className="flex items-center">
          <div className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-blue-100">
            <Image
              src="/globe.svg"
              alt="AI Assistant"
              width={20}
              height={20}
              className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600"
            />
          </div>
          <div className="ml-2 sm:ml-3 flex-1 min-w-0">
            <h2 className="text-base sm:text-lg font-medium text-gray-900 dark:text-gray-100 truncate">
              {t('assistant.title')}
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 truncate">
              {t('assistant.description')}
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-gray-900 p-3 sm:p-4 md:p-4 shadow-inner h-[calc(100vh-20rem)] sm:h-[calc(100vh-18rem)] lg:h-[calc(100vh-15rem)]">
        <div className="mx-auto max-w-3xl">
          {messages.map((message, index) => (
            <div
              key={message.id}
              className={`flex ${
                message.role === "user" ? "justify-end" : "justify-start"
              } mb-3 sm:mb-4`}
            >
              <div
                className={`max-w-[85%] sm:max-w-[80%] rounded-lg p-3 sm:p-4 ${
                  message.role === "user"
                    ? "bg-blue-600 dark:bg-blue-700 text-white"
                    : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200"
                }`}
              >
                {message.isLoading ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="dot-flashing"></div>
                      <span className="text-sm text-gray-600 dark:text-gray-400">Processing...</span>
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-500">
                      {message.content}
                    </div>
                  </div>
                ) : (
                  <>
                    {message.role === "assistant" ? (
                      <div>{parseMessage(message.content)}</div>
                    ) : (
                      <div className="whitespace-pre-wrap">
                        {message.content}
                      </div>
                    )}
                    {message.role === "assistant" &&
                      index === messages.length - 1 &&
                      currentSources.length > 0 && (
                        <SourceDisplay sources={currentSources} />
                      )}
                  </>
                )}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef}></div>
        </div>
      </div>

      <div className="p-3 sm:p-4 md:p-4 border-t dark:border-gray-700 bg-white dark:bg-gray-800">
        <div className="mx-auto max-w-3xl">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            {imagePreview && (
              <div className="relative h-20 w-20 sm:h-24 sm:w-24 rounded-md overflow-hidden border border-gray-300 dark:border-gray-600">
                <Image
                  src={imagePreview}
                  fill={true}
                  alt="Preview"
                  style={{ objectFit: "cover" }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setImageFile(null);
                    setImagePreview(null);
                  }}
                  className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs"
                >
                  ×
                </button>
              </div>
            )}
            <div className="flex-1 relative">
              <textarea
                ref={textareaRef}
                value={inputValue}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  // Auto-resize textarea
                  e.target.style.height = "auto";
                  e.target.style.height = e.target.scrollHeight + "px";
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(e);
                  }
                }}
                placeholder="Ask a question..."
                className="w-full rounded-md border border-gray-300 dark:border-gray-600 shadow-sm py-2 sm:py-3 px-3 sm:px-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm sm:text-base text-gray-800 dark:text-gray-100 dark:bg-gray-700 resize-none overflow-hidden min-h-11 sm:min-h-12 max-h-[120px] sm:max-h-[200px]"
                disabled={isProcessing}
                rows={1}
              />
            </div>
            <button
              type="submit"
              disabled={(!inputValue.trim() && !imageFile) || isProcessing}
              className="rounded-full bg-blue-600 dark:bg-blue-700 p-2.5 sm:p-3 text-white shadow-sm hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:bg-gray-300 dark:disabled:bg-gray-600 disabled:cursor-not-allowed shrink-0 h-11 w-11 sm:h-12 sm:w-12 flex items-center justify-center"
            >
              {isProcessing ? (
                <ArrowPathIcon className="h-5 w-5 sm:h-6 sm:w-6 animate-spin" />
              ) : (
                <PaperAirplaneIcon className="h-5 w-5 sm:h-6 sm:w-6" />
              )}
            </button>
          </form>

          <div className="flex justify-center items-center mt-2">
            <div className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 text-center">
              Questions are processed using AI. For precise information, refer
              to official documentation.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
