import React from 'react';

function renderInline(text) {
  if (!text) return null;
  // Split inline tokens for **bold** and `code`
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-slate-800/90 text-cyan-300 font-mono text-[0.92em]"
        >
          {part.slice(1, -1)}
        </code>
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

        const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
        if (headingMatch) {
          return (
            <div key={idx} className="font-semibold text-slate-200">
              {renderInline(headingMatch[2])}
            </div>
          );
        }

        const ulMatch = line.match(/^[-*+]\s+(.*)$/);
        if (ulMatch) {
          return (
            <div key={idx} className="flex items-start space-x-1.5">
              <span className="text-cyan-400 select-none">•</span>
              <span className="flex-1">{renderInline(ulMatch[1])}</span>
            </div>
          );
        }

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
