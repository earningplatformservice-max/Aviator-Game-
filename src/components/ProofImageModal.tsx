import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, X } from 'lucide-react';
import { getStoredToken } from '../lib/api';

interface ProofThumbnailProps {
  txId: string;
  label?: string;
  onOpen: (objectUrl: string, title: string) => void;
}

export function useAuthImageUrl(url: string | null) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!url) {
      setBlobUrl(null);
      setFailed(false);
      return;
    }
    let active = true;
    let created: string | null = null;
    const token = getStoredToken();

    fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error('Image unavailable');
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        created = URL.createObjectURL(blob);
        setBlobUrl(created);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [url]);

  return { blobUrl, failed };
}

export function ProofThumbnailButton({ txId, label = 'Screenshot', onOpen }: ProofThumbnailProps) {
  const { blobUrl, failed } = useAuthImageUrl(`/api/media/proof/${txId}`);

  if (failed) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-neutral-500">
        <ImageIcon className="w-3.5 h-3.5" />
        Unavailable
      </span>
    );
  }

  if (!blobUrl) {
    return (
      <span className="inline-flex h-10 w-10 rounded-lg bg-[#111214] border border-white/10 items-center justify-center text-neutral-500">
        <ImageIcon className="w-4 h-4" />
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onOpen(blobUrl, label)}
      title="View full payment screenshot"
      className="group relative inline-flex items-center gap-1.5 rounded-lg overflow-hidden border border-white/15 hover:border-[#4ADE80] transition-colors cursor-pointer bg-[#0E0E13] p-0.5 shrink-0"
    >
      <img
        src={blobUrl}
        alt={label}
        className="w-10 h-10 rounded-md object-cover group-hover:scale-105 transition-transform"
      />
    </button>
  );
}

interface ImageLightboxProps {
  src: string | null;
  title?: string;
  onClose: () => void;
}

export function ImageLightbox({ src, title = 'Image Preview', onClose }: ImageLightboxProps) {
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm p-4 flex items-center justify-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-lg w-full rounded-2xl bg-[#16151C] border border-white/15 p-3 sm:p-4 shadow-2xl space-y-3"
      >
        <div className="flex items-center justify-between gap-2 px-1">
          <h3 className="text-sm font-bold text-white truncate">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="w-8 h-8 rounded-lg bg-[#25242E] hover:bg-[#32303D] flex items-center justify-center text-neutral-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="rounded-xl bg-[#0C0C10] overflow-hidden flex items-center justify-center max-h-[75vh]">
          <img
            src={src}
            alt={title}
            className="max-h-[72vh] w-auto object-contain"
          />
        </div>
      </div>
    </div>
  );
}
