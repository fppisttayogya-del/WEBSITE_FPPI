"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DEFAULT_SITE_SETTINGS, SiteSettings } from "@/lib/supabase";
import styles from "./HeroSection.module.css";

export default function HeroSection({ settings = DEFAULT_SITE_SETTINGS }: { settings?: SiteSettings }) {
  const slides =
    settings.heroImages && settings.heroImages.length > 0
      ? settings.heroImages
      : [settings.heroImage];
  const intervalMs = Math.max(2, settings.heroSlideIntervalSec || 5) * 1000;
  const [currentIdx, setCurrentIdx] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIdx((prev) => (prev + 1) % slides.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [slides.length, intervalMs]);

  const safeIdx = currentIdx >= slides.length ? 0 : currentIdx;

  return (
    <section className={styles.hero}>
      {/* Background Slideshow */}
      <div className={styles.bg}>
        <div
          className={styles.slidesTrack}
          style={{ transform: `translateX(-${safeIdx * 100}%)` }}
        >
          {slides.map((src, i) => (
            <div key={`${src}-${i}`} className={styles.slide}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={styles.bgImg} src={src} alt="" />
            </div>
          ))}
        </div>
        <div className={styles.overlay} />
      </div>

      {/* Badge */}
      <div className={styles.badge}>
        <span className={styles.badgeDot} />
        {settings.heroBadge}
      </div>

      {/* Title */}
      <h1 className={styles.title}>
        {settings.heroTitleLine1}
        <br />
        <span>{settings.heroTitleLine2}</span>
      </h1>

      {/* Subtitle */}
      <p className={styles.sub}>{settings.heroTagline}</p>

      {/* CTA Buttons */}
      <div className={styles.btns}>
        <Link href="/daftar" className="btn-primary">
          Daftar Sekarang
        </Link>
        <Link href="/program" className="btn-outline">
          Lihat Program
        </Link>
      </div>

      {/* Stats */}
      <div className={styles.stats}>
        {settings.stats.map((stat, idx) => (
          <div key={`${stat.label}-${idx}`} className={styles.statItem}>
            <div className={styles.statNum}>{stat.number}</div>
            <div className={styles.statLabel}>{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Slide Indicators */}
      {slides.length > 1 && (
        <div className={styles.dots} aria-label="Navigasi slide dokumentasi">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setCurrentIdx(i)}
              className={`${styles.dot} ${i === safeIdx ? styles.dotActive : ""}`}
              aria-label={`Slide ${i + 1}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
