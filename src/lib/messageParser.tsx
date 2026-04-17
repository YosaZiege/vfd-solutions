import React from 'react';

/**
 * Parses markdown-like text and returns formatted React elements
 * Handles: bold (**text**), headers (#, ##, ###), lists, code blocks, URLs, and line breaks
 * Enhanced for Agentic RAG with web search support
 */
export function parseMessage(text: string): React.ReactNode {
  if (!text) return null;

  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip empty lines
    if (!line.trim()) {
      elements.push(<br key={`br-${i}`} />);
      i++;
      continue;
    }

    // Headers (###, ##, #)
    if (line.startsWith('### ')) {
      elements.push(
        <h3 key={`h3-${i}`} className="text-lg font-semibold mt-3 mb-2">
          {parseInlineFormatting(line.substring(4))}
        </h3>
      );
      i++;
      continue;
    }
    if (line.startsWith('## ')) {
      elements.push(
        <h2 key={`h2-${i}`} className="text-xl font-semibold mt-4 mb-2">
          {parseInlineFormatting(line.substring(3))}
        </h2>
      );
      i++;
      continue;
    }
    if (line.startsWith('# ')) {
      elements.push(
        <h1 key={`h1-${i}`} className="text-2xl font-bold mt-4 mb-3">
          {parseInlineFormatting(line.substring(2))}
        </h1>
      );
      i++;
      continue;
    }

    // Unordered lists (-, *, or numbered lists)
    if (line.match(/^(\s*)([-*]|\d+\.)\s+/)) {
      const listItems: React.ReactNode[] = [];
      const isOrdered = /^\d+\./.test(line.trim());
      
      while (i < lines.length && lines[i].match(/^(\s*)([-*]|\d+\.)\s+/)) {
        const match = lines[i].match(/^(\s*)([-*]|\d+\.)\s+(.+)$/);
        if (match) {
          listItems.push(
            <li key={`li-${i}`} className="ml-4">
              {parseInlineFormatting(match[3])}
            </li>
          );
        }
        i++;
      }
      
      if (isOrdered) {
        elements.push(
          <ol key={`ol-${i}`} className="list-decimal list-inside my-2 space-y-1">
            {listItems}
          </ol>
        );
      } else {
        elements.push(
          <ul key={`ul-${i}`} className="list-disc list-inside my-2 space-y-1">
            {listItems}
          </ul>
        );
      }
      continue;
    }

    // Code blocks (```)
    if (line.trim().startsWith('```')) {
      const codeLines: string[] = [];
      i++; // Skip opening ```
      
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      
      elements.push(
        <pre key={`code-${i}`} className="bg-gray-100 rounded p-3 my-2 overflow-x-auto">
          <code className="text-sm font-mono">{codeLines.join('\n')}</code>
        </pre>
      );
      i++; // Skip closing ```
      continue;
    }

    // Regular paragraph
    elements.push(
      <p key={`p-${i}`} className="my-1">
        {parseInlineFormatting(line)}
      </p>
    );
    i++;
  }

  return <div className="space-y-1">{elements}</div>;
}

/**
 * Parses inline formatting like **bold**, `code`, and URLs
 * Enhanced to detect and create clickable links for web sources
 */
function parseInlineFormatting(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let currentIndex = 0;
  let key = 0;

  // Enhanced regex to match **bold**, `code`, URLs, or regular text
  const regex = /(\*\*(.+?)\*\*)|(`(.+?)`)|((https?:\/\/[^\s<>"{}|\\^`\[\]]+))/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    // Add text before the match
    if (match.index > currentIndex) {
      parts.push(text.substring(currentIndex, match.index));
    }

    // Add the formatted element
    if (match[1]) {
      // Bold text **...**
      parts.push(
        <strong key={`bold-${key++}`} className="font-semibold">
          {match[2]}
        </strong>
      );
    } else if (match[3]) {
      // Inline code `...`
      parts.push(
        <code key={`code-${key++}`} className="bg-gray-100 px-1 rounded text-sm font-mono">
          {match[4]}
        </code>
      );
    } else if (match[5]) {
      // URL link
      const url = match[6];
      parts.push(
        <a
          key={`link-${key++}`}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:text-blue-800 hover:underline inline-flex items-center gap-1"
        >
          {url}
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      );
    }

    currentIndex = match.index + match[0].length;
  }

  // Add remaining text
  if (currentIndex < text.length) {
    parts.push(text.substring(currentIndex));
  }

  return parts.length > 0 ? parts : text;
}

/**
 * Cleans up common markdown artifacts from AI responses
 * Enhanced for agentic RAG to preserve URLs and citations
 */
export function cleanMarkdownArtifacts(text: string): string {
  let cleaned = text;

  // Remove excessive asterisks or markdown that might not render properly
  // Keep single ** for bold but remove stray ones
  cleaned = cleaned.replace(/\*\*\s*\*\*/g, ''); // Remove empty bold markers
  
  // Remove hashtags that might appear at the end (like #codebase)
  cleaned = cleaned.replace(/\s*#\w+\s*$/gm, '');
  cleaned = cleaned.replace(/\s*#\w+\s*$/g, '');
  
  // Remove tool call artifacts if any leaked through
  cleaned = cleaned.replace(/\[Function Call:\s*\w+\]/gi, '');
  cleaned = cleaned.replace(/\{"query":\s*"[^"]*"\}/g, '');
  
  // Clean up excessive newlines but preserve intentional spacing
  cleaned = cleaned.replace(/\n{4,}/g, '\n\n\n');

  return cleaned.trim();
}

/**
 * Extracts URLs from text for citation purposes
 */
export function extractUrls(text: string): string[] {
  const urlRegex = /https?:\/\/[^\s<>"{}|\\^`\[\]]+/g;
  const matches = text.match(urlRegex);
  return matches ? [...new Set(matches)] : []; // Remove duplicates
}

/**
 * Formats a URL for display (shortens long URLs)
 */
export function formatUrlForDisplay(url: string, maxLength: number = 60): string {
  if (url.length <= maxLength) return url;
  
  try {
    const urlObj = new URL(url);
    const domain = urlObj.hostname.replace('www.', '');
    const path = urlObj.pathname + urlObj.search;
    
    if (path.length > maxLength - domain.length - 3) {
      return `${domain}${path.substring(0, maxLength - domain.length - 6)}...`;
    }
    return `${domain}${path}`;
  } catch {
    return url.substring(0, maxLength - 3) + '...';
  }
}
