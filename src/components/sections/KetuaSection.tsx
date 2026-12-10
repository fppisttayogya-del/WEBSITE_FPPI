import { ketuaData } from "@/lib/config";
import { getAnggotaByDivisi } from "@/lib/supabase";
import styles from "./KetuaSection.module.css";

export default async function KetuaSection() {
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
          <p className={styles.role}>{ketuaData.role}</p>
          <p className={styles.desc}>{ketuaData.description}</p>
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