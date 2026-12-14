import Link from "next/link";
import { DEFAULT_SITE_SETTINGS, SiteSettings } from "@/lib/supabase";
import styles from "./HeroSection.module.css";

export default function HeroSection({ settings = DEFAULT_SITE_SETTINGS }: { settings?: SiteSettings }) {
  return (
    <section className={styles.hero}>
      {/* Background */}
      <div className={styles.bg}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={styles.bgImg}
          src={settings.heroImage}
          alt=""
        />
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
    </section>
  );
}
