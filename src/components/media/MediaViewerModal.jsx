import React, { useEffect } from 'react';
import { X, Trash2, Download } from 'lucide-react';
import { deleteItem, isSafeImageDataUrl } from '../../services/storage';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { useFeedback } from '../common/FeedbackContext.jsx';
import { getExtensionFromDataUrl, getSectionLabel } from '../../utils/formatters.js';

export default function MediaViewerModal({ mediaItem, onClose, userEmail }) {
  const { t } = useLanguage();
  const { confirm } = useFeedback();

  useEffect(() => {
    if (!mediaItem) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mediaItem, onClose]);

  if (!mediaItem) return null;

  const handleDelete = async () => {
    const confirmed = await confirm({
      message: t('media.deleteMediaConfirm'),
      confirmLabel: t('media.delete')
    });
    if (confirmed) {
      deleteItem(userEmail, 'media', mediaItem.id);
      onClose();
    }
  };

  const handleDownload = () => {
    if (!isSafeImageDataUrl(mediaItem.dataUrl)) return;
    const ext = getExtensionFromDataUrl(mediaItem.dataUrl);
    const safeTitle = (mediaItem.title || 'memory').replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'memory';
    const safeDate = (mediaItem.date || 'photo').replace(/[^0-9-]+/g, '') || 'photo';
    const a = document.createElement('a');
    a.href = mediaItem.dataUrl;
    a.download = `${safeTitle}_${safeDate}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-4xl w-full bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="p-4 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white truncate">{mediaItem.title}</h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400 mt-0.5">
              <span>{mediaItem.date}</span>
              <span>•</span>
              <span className="text-cyan-400 font-medium">{getSectionLabel(mediaItem.section, t)}</span>
            </div>
          </div>

          <div className="flex items-center space-x-2 flex-shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              title={t('media.downloadImage')}
              aria-label={t('media.downloadImage')}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleDelete}
              title={t('media.delete')}
              aria-label={t('media.delete')}
              className="p-1.5 text-slate-400 hover:text-red-400 rounded-lg hover:bg-slate-800 transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title={t('backup.close')}
              aria-label={t('backup.close')}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Full Image */}
        <div className="p-4 bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-hidden">
          <img
            src={mediaItem.dataUrl}
            alt={mediaItem.title}
            className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain shadow-2xl"
          />
        </div>
      </div>
    </div>
  );
}
