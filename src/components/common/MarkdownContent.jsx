import React from 'react';
import { isSafeHttpUrl } from '../../services/storage.js';

const INLINE_TOKEN_RE = /(!?\[[^\]]*\]\([^)]+\)|\*\*[^*]+\*\*|~~[^~]+~~|`[^`]+`|\*[^*\s][^*]*\*)/g;

/**
 * Strictly validate Markdown link URLs (http/https only, no credentials, no control chars).
 */
export function sanitizeMarkdownUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const cleaned = rawUrl.replace(/[\u0000-\u001F\u007F]+/g, '').trim();
  if (!cleaned || !isSafeHttpUrl(cleaned)) return null;
  try {
    const parsed = new URL(cleaned);
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function renderInline(text) {
  if (!text) return null;
  const parts = text.split(INLINE_TOKEN_RE);

  return parts.map((part, idx) => {
    if (!part) return null;

    // Disallow remote/data/javascript images inside Markdown to prevent tracking pixels & XSS vectors
    if (part.startsWith('![') && part.includes('](') && part.endsWith(')')) {
      const splitIdx = part.indexOf('](');
      const alt = part.slice(2, splitIdx);
      return <React.Fragment key={idx}>{alt || '[image]'}</React.Fragment>;
    }

    // Safe links: [label](https://example.com)
    if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
      const splitIdx = part.indexOf('](');
      const label = part.slice(1, splitIdx);
      const rawUrl = part.slice(splitIdx + 2, -1).trim();
      const safeUrl = sanitizeMarkdownUrl(rawUrl);
      if (safeUrl) {
        return (
          <a
            key={idx}
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            onClick={(e) => e.stopPropagation()}
            className="text-cyan-400 hover:text-cyan-300 underline decoration-cyan-500/40 underline-offset-2 transition-colors"
          >
            {label}
          </a>
        );
      }
      return <React.Fragment key={idx}>{label}</React.Fragment>;
    }

    // **bold**
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }

    // ~~strikethrough~~
    if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
      return (
        <del key={idx} className="line-through text-slate-500">
          {part.slice(2, -2)}
        </del>
      );
    }

    // `inline code`
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-800/90 text-cyan-300 font-mono text-[0.9em] border border-slate-700/50"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    // *italic*
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-200">
          {part.slice(1, -1)}
        </em>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function MarkdownContent({ content = '', className = '' }) {
  if (!content) return null;
  const lines = content.split('\n');

  return (
    <div className={`space-y-1.5 ${className}`}>
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" />;
        }

        // Horizontal rule
        if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
          return <hr key={idx} className="border-slate-800 my-2" />;
        }

        // Headings (# .. ####)
        const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
        if (headingMatch) {
          const level = headingMatch[1].length;
          const sizeClass =
            level === 1
              ? 'text-base font-bold text-white'
              : level === 2
              ? 'text-sm font-bold text-slate-100'
              : 'font-semibold text-slate-200';
          return (
            <div key={idx} className={sizeClass}>
              {renderInline(headingMatch[2])}
            </div>
          );
        }

        // Blockquote (> text)
        const quoteMatch = line.match(/^>\s?(.*)$/);
        if (quoteMatch) {
          return (
            <blockquote
              key={idx}
              className="pl-3 border-l-2 border-cyan-500/60 text-slate-300 italic bg-slate-800/30 py-0.5 pr-2 rounded-r"
            >
              {renderInline(quoteMatch[1])}
            </blockquote>
          );
        }

        // Task checklist (- [ ] / - [x])
        const taskMatch = line.match(/^[-*+]\s+\[([ xX])\]\s+(.*)$/);
        if (taskMatch) {
          const checked = taskMatch[1].toLowerCase() === 'x';
          return (
            <div key={idx} className="flex items-start space-x-2">
              <span
                aria-hidden="true"
                className={`mt-0.5 inline-flex w-3.5 h-3.5 items-center justify-center rounded border text-[9px] font-bold flex-shrink-0 ${
                  checked
                    ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-400'
                    : 'border-slate-600 text-transparent'
                }`}
              >
                ✓
              </span>
              <span className={`flex-1 ${checked ? 'line-through text-slate-500' : ''}`}>
                {renderInline(taskMatch[2])}
              </span>
            </div>
          );
        }

        // Unordered list
        const ulMatch = line.match(/^[-*+]\s+(.*)$/);
        if (ulMatch) {
          return (
            <div key={idx} className="flex items-start space-x-1.5">
              <span className="text-cyan-400 select-none">•</span>
              <span className="flex-1">{renderInline(ulMatch[1])}</span>
            </div>
          );
        }

        // Ordered list
        const olMatch = line.match(/^(\d+\.)\s+(.*)$/);
        if (olMatch) {
          return (
            <div key={idx} className="flex items-start space-x-1.5">
              <span className="text-cyan-400 font-medium select-none">{olMatch[1]}</span>
              <span className="flex-1">{renderInline(olMatch[2])}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}
