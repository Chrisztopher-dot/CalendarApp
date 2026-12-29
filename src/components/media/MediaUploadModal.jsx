import React, { useState, useEffect } from 'react';
import { X, Upload, Image as ImageIcon, Loader2 } from 'lucide-react';
import { createItem } from '../../services/storage';
import { compressImageFile, createThumbnail } from '../../services/mediaUtils';
import { SECTIONS } from '../calendar/EventModal';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { getLocalTodayStr, getSectionLabel } from '../../utils/formatters.js';

export default function MediaUploadModal({ isOpen, onClose, defaultSection, userEmail }) {
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const [section, setSection] = useState(defaultSection || 'Activities');
  const [date, setDate] = useState(getLocalTodayStr());
  const [previewUrl, setPreviewUrl] = useState(null);
  const [thumbnailUrl, setThumbnailUrl] = useState(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setSection(defaultSection || 'Activities');
      setDate(getLocalTodayStr());
      setPreviewUrl(null);
      setThumbnailUrl(null);
      setIsCompressing(false);
      setError('');
    }
  }, [isOpen, defaultSection]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const processFile = async (file) => {
    if (!file) return;
    setError('');
    setIsCompressing(true);

    try {
      const [compressedDataUrl, thumbUrl] = await Promise.all([
        compressImageFile(file, 900, 900, 0.75),
        createThumbnail(file, 240)
      ]);
      setPreviewUrl(compressedDataUrl);
      setThumbnailUrl(thumbUrl);
      setTitle((prev) => prev || file.name.replace(/\.[^/.]+$/, ''));
    } catch (err) {
      setPreviewUrl(null);
      setThumbnailUrl(null);
      setError(err?.message || t('media.readError'));
    } finally {
      setIsCompressing(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    await processFile(file);
    e.target.value = '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!previewUrl) {
      setError(t('media.selectImageError'));
      return;
    }

    try {
      createItem(userEmail, 'media', {
        title: title.trim() || t('media.defaultTitle'),
        section,
        date,
        dataUrl: previewUrl,
        thumbnailUrl: thumbnailUrl || previewUrl,
        type: 'image'
      });
      onClose();
    } catch {
      setError(t('media.quotaError'));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="min-h-full flex items-center justify-center p-4 py-8">
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 relative"
        >
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
            <div className="flex items-center space-x-2">
              <ImageIcon className="w-5 h-5 text-pink-400" />
              <h3 className="text-base font-bold text-white">{t('media.modalTitle')}</h3>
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

          {error && (
            <div className="mb-4 p-2.5 bg-red-950/60 border border-red-800 text-xs text-red-300 rounded-lg">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* File Picker & Preview Area */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {t('media.chooseImage')}
              </label>
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const dropped = e.dataTransfer?.files?.[0];
                  if (dropped) processFile(dropped);
                }}
                className="relative border-2 border-dashed border-slate-800 hover:border-pink-500/50 rounded-xl p-4 text-center cursor-pointer bg-slate-950/50 transition"
              >
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />

                {isCompressing ? (
                  <div className="py-8 flex flex-col items-center justify-center text-cyan-400 text-xs space-y-2">
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span>{t('media.compressing')}</span>
                  </div>
                ) : previewUrl ? (
                  <div className="space-y-2">
                    <img
                      src={previewUrl}
                      alt={t('media.previewAlt')}
                      className="max-h-44 mx-auto rounded-lg object-contain shadow-md"
                    />
                    <span className="text-[11px] text-cyan-400 block">{t('media.clickToChange')}</span>
                  </div>
                ) : (
                  <div className="py-6 flex flex-col items-center justify-center text-slate-400 space-y-2">
                    <Upload className="w-7 h-7 text-slate-500" />
                    <span className="text-xs font-semibold text-slate-300">
                      {t('media.browseOrDrop')}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {t('media.formatsAllowed')}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {t('media.mediaTitle')}
              </label>
              <input
                type="text"
                required
                placeholder={t('media.mediaTitlePlaceholder')}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-pink-500"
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
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-pink-500"
                >
                  {SECTIONS.map(s => (
                    <option key={s.id} value={s.id}>{getSectionLabel(s.id, t)}</option>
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
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-pink-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                {t('calendar.cancel')}
              </button>
              <button
                type="submit"
                disabled={isCompressing || !previewUrl}
                className="px-5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 disabled:opacity-50 rounded-lg shadow-lg shadow-pink-600/20 transition"
              >
                {t('media.uploadMemory')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
