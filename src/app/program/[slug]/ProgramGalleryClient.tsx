"use client";

import { useEffect, useState } from "react";
import styles from "./page.module.css";

interface ProgramGalleryClientProps {
  photos: string[];
  title: string;
}

export default function ProgramGalleryClient({ photos, title }: ProgramGalleryClientProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      else if (e.key === "ArrowRight") setActiveIndex((prev) => (prev === null ? 0 : (prev + 1) % photos.length));
      else if (e.key === "ArrowLeft") setActiveIndex((prev) => (prev === null ? 0 : (prev - 1 + photos.length) % photos.length));
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeIndex, photos.length]);

  if (!photos || photos.length === 0) return null;

  return (
    <div className={styles.gallerySection}>
      <h3 className={styles.subTitle}>📸 Dokumentasi Event ({photos.length})</h3>
      <div className={styles.galleryGrid}>
        {photos.map((fotoUrl, idx) => (
          <button
            key={`${fotoUrl}-${idx}`}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className={styles.galleryItem}
            title={`Perbesar dokumentasi ${idx + 1}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fotoUrl}
              alt={`Dokumentasi ${title} #${idx + 1}`}
              className={styles.galleryImg}
              loading="lazy"
            />
            <span className={styles.galleryZoomHint}>🔍 Perbesar</span>
          </button>
        ))}
      </div>

      {activeIndex !== null && (
        <div
          className={styles.lightboxOverlay}
          onClick={() => setActiveIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Dokumentasi ${title}`}
        >
          <div className={styles.lightboxContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.lightboxHeader}>
              <span className={styles.lightboxCounter}>
                {title} — Foto {activeIndex + 1} / {photos.length}
              </span>
              <div className={styles.lightboxHeaderActions}>
                <a
                  href={photos[activeIndex]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.lightboxOriginalBtn}
                >
                  Resolusi Asli ↗
                </a>
                <button
                  type="button"
                  onClick={() => setActiveIndex(null)}
                  className={styles.lightboxCloseBtn}
                  aria-label="Tutup pratinjau"
                >
                  ×
                </button>
              </div>
            </div>

            <div className={styles.lightboxStage}>
              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setActiveIndex((activeIndex - 1 + photos.length) % photos.length)}
                  className={`${styles.lightboxNavBtn} ${styles.lightboxPrev}`}
                  aria-label="Foto sebelumnya"
                >
                  ‹
                </button>
              )}

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photos[activeIndex]}
                alt={`Dokumentasi ${title} #${activeIndex + 1}`}
                className={styles.lightboxImg}
              />

              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setActiveIndex((activeIndex + 1) % photos.length)}
                  className={`${styles.lightboxNavBtn} ${styles.lightboxNext}`}
                  aria-label="Foto berikutnya"
                >
                  ›
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
