import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Trash2,
  Archive,
  BookOpen,
  Eye,
  Pencil,
  Bold,
  Italic,
  Strikethrough,
  Code,
  Heading2,
  List,
  ListChecks,
  Quote,
  Link2,
  Minus
} from 'lucide-react';
import { createItem, updateItem, deleteItem } from '../../services/storage';
import { SECTIONS } from '../calendar/EventModal';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import MarkdownContent from '../common/MarkdownContent.jsx';
import { getLocalTodayStr, getSectionLabel } from '../../utils/formatters.js';

export default function NoteModal({ isOpen, onClose, existingNote, defaultSection, userEmail }) {
  const { t } = useLanguage();
  const { confirm, toast } = useFeedback();
  const textareaRef = useRef(null);

  const [title, setTitle] = useState('');
  const [section, setSection] = useState(defaultSection || 'Work');
  const [date, setDate] = useState(getLocalTodayStr());
  const [content, setContent] = useState('');
  const [editorMode, setEditorMode] = useState('write'); // 'write' | 'preview'

  useEffect(() => {
    setEditorMode('write');
    if (existingNote) {
      setTitle(existingNote.title || '');
      setSection(existingNote.section || 'Work');
      setDate(existingNote.date || getLocalTodayStr());
      setContent(existingNote.content || '');
    } else {
      setTitle('');
      setSection(defaultSection || 'Work');
      setDate(getLocalTodayStr());
      setContent('');
    }
  }, [existingNote, defaultSection, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const insertFormatting = (prefix, suffix = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${prefix}${placeholder}${suffix}`);
      return;
    }

    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + prefix + selected + suffix + content.slice(end);
    setContent(next);
    setEditorMode('write');

    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      const cursorEnd = cursorStart + selected.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    });
  };

  const insertLinePrefix = (linePrefix, placeholder) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => (prev ? `${prev}\n${linePrefix}${placeholder}` : `${linePrefix}${placeholder}`));
      return;
    }

    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const lineStart = content.lastIndexOf('\n', start - 1) + 1;
    const hasSelection = end > start;

    if (hasSelection) {
      const selected = content.slice(start, end);
      const prefixed = selected
        .split('\n')
        .map((line) => `${linePrefix}${line}`)
        .join('\n');
      setContent(content.slice(0, start) + prefixed + content.slice(end));
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start, start + prefixed.length);
      });
      return;
    }

    const needsNewline = start > 0 && start !== lineStart && content[start - 1] !== '\n';
    const insertion = `${needsNewline ? '\n' : ''}${linePrefix}${placeholder}`;
    setContent(content.slice(0, start) + insertion + content.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      const textStart = start + insertion.length - placeholder.length;
      el.setSelectionRange(textStart, textStart + placeholder.length);
    });
  };

  const toolbarActions = [
    { icon: Heading2, label: 'H2', onClick: () => insertLinePrefix('## ', 'Heading') },
    { icon: Bold, label: 'Bold', onClick: () => insertFormatting('**', '**', 'bold') },
    { icon: Italic, label: 'Italic', onClick: () => insertFormatting('*', '*', 'italic') },
    { icon: Strikethrough, label: 'Strike', onClick: () => insertFormatting('~~', '~~', 'text') },
    { icon: Code, label: 'Code', onClick: () => insertFormatting('`', '`', 'code') },
    { icon: ListChecks, label: 'Checklist', onClick: () => insertLinePrefix('- [ ] ', 'Task') },
    { icon: List, label: 'List', onClick: () => insertLinePrefix('- ', 'Item') },
    { icon: Quote, label: 'Quote', onClick: () => insertLinePrefix('> ', 'Quote') },
    { icon: Link2, label: 'Link', onClick: () => insertFormatting('[', '](https://example.com)', 'link') },
    { icon: Minus, label: 'Divider', onClick: () => insertLinePrefix('---\n', '') },
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const payload = {
      title: title.trim(),
      section,
      date,
      content: content.trim(),
    };

    if (existingNote?.id) {
      updateItem(userEmail, 'notes', existingNote.id, payload);
    } else {
      createItem(userEmail, 'notes', payload);
    }

    onClose();
  };

  const handleArchive = () => {
    if (!existingNote?.id) return;
    const nextArchived = !existingNote.archived;
    updateItem(userEmail, 'notes', existingNote.id, { archived: nextArchived });
    toast(nextArchived ? t('ia.noteArchived') : t('ia.noteUnarchived'), 'info', 6000, {
      label: t('common.undo'),
      onClick: () => updateItem(userEmail, 'notes', existingNote.id, { archived: !nextArchived }),
    });
    onClose();
  };

  const handleDelete = async () => {
    if (!existingNote?.id) return;
    const confirmed = await confirm({
      message: t('notes.deleteNoteConfirm'),
      confirmLabel: t('notes.deleteNote'),
    });
    if (confirmed) {
      const snapshot = { ...existingNote };
      deleteItem(userEmail, 'notes', existingNote.id);
      toast(t('ia.noteDeleted'), 'info', 6000, {
        label: t('common.undo'),
        onClick: () => createItem(userEmail, 'notes', snapshot),
      });
      onClose();
    }
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] overflow-y-auto bg-slate-950/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4 py-8">
        <div
          onClick={(e) => e.stopPropagation()}
          className="loom-glass w-full max-w-2xl rounded-xl p-6 relative animate-fade-in"
        >
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
            <div className="flex items-center space-x-2">
              <BookOpen className="w-5 h-5 text-blue-400" />
              <h3 className="text-base font-bold text-white">
                {existingNote ? t('notes.modalEdit') : t('notes.modalNew')}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('calendar.cancel')}
              className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {t('notes.titleLabel')}
              </label>
              <input
                type="text"
                required
                placeholder={t('notes.titlePlaceholder')}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('calendar.sectionLabel')}
                </label>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                >
                  {SECTIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getSectionLabel(s.id, t)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('calendar.date')}
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            {/* Markdown Editor with Toolbar & Write/Preview Tabs */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-medium text-slate-300">
                  {t('notes.contentLabel')}
                </label>
                <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setEditorMode('write')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                      editorMode === 'write'
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Pencil className="w-3 h-3" />
                    <span>{t('noteEditor.write')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('preview')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                      editorMode === 'preview'
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>{t('noteEditor.preview')}</span>
                  </button>
                </div>
              </div>

              {/* Formatting Toolbar */}
              {editorMode === 'write' && (
                <div className="flex flex-wrap items-center gap-1 p-1.5 rounded-lg bg-slate-950 border border-slate-800">
                  {toolbarActions.map((action) => {
                    const Icon = action.icon;
                    return (
                      <button
                        key={action.label}
                        type="button"
                        onClick={action.onClick}
                        title={action.label}
                        aria-label={action.label}
                        className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition"
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>
              )}

              {editorMode === 'write' ? (
                <textarea
                  ref={textareaRef}
                  rows={9}
                  required
                  placeholder={t('notes.contentPlaceholder')}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault();
                      handleSubmit(e);
                    }
                  }}
                  className="w-full px-3 py-2.5 text-xs font-mono bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500 leading-relaxed resize-y"
                />
              ) : (
                <div className="min-h-[190px] max-h-[320px] overflow-y-auto px-3.5 py-3 text-xs bg-slate-950 border border-slate-800 rounded-lg text-slate-300 leading-relaxed">
                  {content.trim() ? (
                    <MarkdownContent content={content} />
                  ) : (
                    <p className="text-slate-500 italic">
                      {t('noteEditor.nothingToPreview')}
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between text-[10px] text-slate-500">
                <span>Markdown • Cmd/Ctrl + Enter</span>
                <span>
                  {wordCount} {t('noteEditor.words')}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              {existingNote ? (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleArchive}
                    className="text-xs font-medium text-amber-300 hover:underline flex items-center space-x-1"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>{existingNote.archived ? t('ia.unarchiveBtn') : t('ia.archiveBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="text-xs font-medium text-red-400 hover:underline flex items-center space-x-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('notes.deleteNote')}</span>
                  </button>
                </div>
              ) : (
                <div />
              )}

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  {t('calendar.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-lg shadow-blue-600/20 transition"
                >
                  {existingNote ? t('notes.saveChanges') : t('notes.saveNote')}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
