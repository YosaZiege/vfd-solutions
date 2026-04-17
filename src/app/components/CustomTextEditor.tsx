"use client";

import React, { useState, useEffect, useRef } from "react";
import { Controller } from "react-hook-form";

type CustomTextEditorProps = {
  name: string;
  control: any;
  defaultValue?: string;
  placeholder?: string;
  error?: string;
};

// Simple rich text editor that doesn't use ReactQuill
export default function CustomTextEditor({
  name,
  control,
  defaultValue = "",
  placeholder = "Start typing...",
  error,
}: CustomTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Format text with basic styling
  const formatText = (command: string, value: string = "") => {
    document.execCommand(command, false, value);
    if (editorRef.current) {
      editorRef.current.focus();
    }
  };

  if (!mounted) {
    return (
      <div className="border rounded-md p-3 min-h-[200px] bg-gray-50">
        <div className="animate-pulse flex space-x-4">
          <div className="flex-1 space-y-4 py-1">
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="space-y-2">
              <div className="h-4 bg-gray-200 rounded"></div>
              <div className="h-4 bg-gray-200 rounded w-5/6"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-8 relative">
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <>
            {/* Toolbar */}
            <div className="flex flex-wrap gap-1 p-1 bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-t-md">
              <button
                type="button"
                onClick={() => formatText("bold")}
                className="p-1 hover:bg-gray-200 rounded"
              >
                <span className="font-bold">B</span>
              </button>
              <button
                type="button"
                onClick={() => formatText("italic")}
                className="p-1 hover:bg-gray-200 rounded"
              >
                <span className="italic">I</span>
              </button>
              <button
                type="button"
                onClick={() => formatText("underline")}
                className="p-1 hover:bg-gray-200 rounded"
              >
                <span className="underline">U</span>
              </button>
              <span className="mx-1 text-gray-300">|</span>
              <button
                type="button"
                onClick={() => formatText("formatBlock", "h1")}
                className="p-1 hover:bg-gray-200 rounded"
              >
                <span className="text-sm">H1</span>
              </button>
              <button
                type="button"
                onClick={() => formatText("formatBlock", "h2")}
                className="p-1 hover:bg-gray-200 rounded"
              >
                <span className="text-sm">H2</span>
              </button>
              <span className="mx-1 text-gray-300">|</span>
              <button
                type="button"
                onClick={() => formatText("insertUnorderedList")}
                className="p-1 hover:bg-gray-200 rounded"
              >
                <span>•</span>
              </button>
              <button
                type="button"
                onClick={() => formatText("insertOrderedList")}
                className="p-1 hover:bg-gray-200 rounded"
              >
                <span>1.</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const url = prompt("Enter URL");
                  if (url) formatText("createLink", url);
                }}
                className="p-1 hover:bg-gray-200 rounded"
              >
                <span>Link</span>
              </button>
            </div>

            {/* Editor area */}
            <div
              ref={editorRef}
              className={`border border-gray-300 border-t-0 rounded-b-md p-3 min-h-[200px] focus:outline-none ${
                error
                  ? "border-red-500"
                  : isFocused
                  ? "ring-2 ring-blue-500"
                  : ""
              }`}
              contentEditable
              dangerouslySetInnerHTML={{ __html: field.value || "" }}
              onInput={(e) => field.onChange(e.currentTarget.innerHTML)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
            />

            {/* Placeholder */}
            {!field.value && (
              <div
                className="absolute text-gray-400 pointer-events-none"
                style={{ top: "70px", left: "16px" }}
              >
                {placeholder}
              </div>
            )}
          </>
        )}
      />

      {/* Error message */}
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
