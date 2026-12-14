import { ketuaData } from "@/lib/config";
import { DEFAULT_SITE_SETTINGS, getAnggotaByDivisi, SiteSettings } from "@/lib/supabase";
import styles from "./KetuaSection.module.css";

export default async function KetuaSection({ settings = DEFAULT_SITE_SETTINGS }: { settings?: SiteSettings }) {
  const pengurusHarian = await getAnggotaByDivisi("pengurus-harian");
  const ketuaRow =
    pengurusHarian.find((a) => a.jabatan?.toLowerCase().includes("ketua umum")) ||
    pengurusHarian.find((a) => a.jabatan?.toLowerCase() === "ketua");
  const photoUrl = ketuaRow?.foto || ketuaData.photo;
  const displayName = ketuaRow?.nama?.trim()
    ? ketuaRow.nama.trim().toUpperCase()
    : ketuaData.name;
  const displayNameFormal = ketuaRow?.nama?.trim()
    ? ketuaRow.nama.trim().toUpperCase()
    : ketuaData.nameFormal;

  return (
    <section className={styles.section}>
      <div className={styles.card}>
        <div className={styles.info}>
          <span className={styles.tag}> Sambutan</span>
          <h2 className={styles.name}>{displayName}</h2>
          <p className={styles.role}>{settings.ketuaRole}</p>
          <p className={styles.desc}>{settings.ketuaDescription}</p>
          <div className={styles.namaFormal}>{displayNameFormal}</div>
        </div>
        <div className={styles.photoWrap}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photoUrl} alt={displayName} className={styles.photo} />
        </div>
      </div>
    </section>
  );
}