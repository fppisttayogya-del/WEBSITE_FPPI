"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { divisiData, beritaData } from "@/lib/config";
import {
  getAllAnggota,
  createAnggota,
  updateAnggota,
  deleteAnggota,
  AnggotaItem,
  getBeritaList,
  createBerita,
  updateBerita,
  deleteBerita,
  seedBeritaLocalData,
  BeritaItem,
  getProgramList,
  createProgram,
  updateProgram,
  deleteProgram,
  seedProgramLocalData,
  ProgramItem,
  getSiteSettings,
  saveSiteSettings,
  DEFAULT_SITE_SETTINGS,
  SiteSettings,
  uploadFileToSupabase,
  supabase,
} from "@/lib/supabase";
import { isValidHttpOrRelativeUrl as isValidUrl, sanitizeInput as sanitizeText } from "@/lib/validation";
import styles from "./page.module.css";

// Format tanggal saat ini ke bahasa Indonesia
function getFormattedCurrentDate(): string {
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const now = new Date();
  return `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
}

// Generate URL slug dari judul
function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Validasi MIME type file gambar
const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
];
const MAX_IMAGE_SIZE_MB = 5;
const MAX_DOC_SIZE_MB = 35;

export default function AdminDashboardPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [pinInput, setPinInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Tab Utama Admin: 'anggota' vs 'berita' vs 'program' vs 'beranda'
  const [activeSection, setActiveSection] = useState<"anggota" | "berita" | "program" | "beranda">("berita");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // ==========================================
  // STATE MANAJEMEN ANGGOTA
  // ==========================================
  const [anggotaList, setAnggotaList] = useState<AnggotaItem[]>([]);
  const [loadingAnggota, setLoadingAnggota] = useState(false);
  const [selectedDivisi, setSelectedDivisi] = useState("semua");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AnggotaItem | null>(null);
  const [formData, setFormData] = useState({
    nama: "",
    jabatan: "Anggota",
    divisi_id: "pengurus-harian",
    foto: "",
  });
  const [submittingAnggota, setSubmittingAnggota] = useState(false);
  const [formError, setFormError] = useState("");
  const [seedingAnggota, setSeedingAnggota] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  // ==========================================
  // STATE MANAJEMEN BERITA & DOKUMEN JURNAL
  // ==========================================
  const [beritaList, setBeritaList] = useState<BeritaItem[]>([]);
  const [loadingBerita, setLoadingBerita] = useState(false);
  const [beritaCategoryFilter, setBeritaCategoryFilter] = useState("semua");
  const [beritaSearch, setBeritaSearch] = useState("");
  const [isBeritaModalOpen, setIsBeritaModalOpen] = useState(false);
  const [editingBerita, setEditingBerita] = useState<BeritaItem | null>(null);
  const [beritaFormData, setBeritaFormData] = useState({
    title: "",
    category: "Jurnal Ilmiah",
    date: "",
    image: "",
    slug: "",
    pdf_url: "",
  });
  const [customCategory, setCustomCategory] = useState("");
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadingBeritaImage, setUploadingBeritaImage] = useState(false);
  const [beritaSubmitting, setBeritaSubmitting] = useState(false);
  const [beritaFormError, setBeritaFormError] = useState("");
  const [seedingBerita, setSeedingBerita] = useState(false);

  // ==========================================
  // STATE MANAJEMEN PROGRAM & DOKUMENTASI EVENT
  // ==========================================
  const [programList, setProgramList] = useState<ProgramItem[]>([]);
  const [loadingProgram, setLoadingProgram] = useState(false);
  const [programStatusFilter, setProgramStatusFilter] = useState("semua");
  const [programSearch, setProgramSearch] = useState("");
  const [isProgramModalOpen, setIsProgramModalOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<ProgramItem | null>(null);
  const [programFormData, setProgramFormData] = useState({
    judul: "",
    kategori: "Kompetisi",
    status: "Selesai",
    tanggal: "",
    slug: "",
    deskripsi: "",
    image: "",
    galeri: [] as string[],
    timText: "",
  });
  const [manualGaleriUrl, setManualGaleriUrl] = useState("");
  const [uploadingProgramCover, setUploadingProgramCover] = useState(false);
  const [uploadingProgramGaleri, setUploadingProgramGaleri] = useState(false);
  const [programSubmitting, setProgramSubmitting] = useState(false);
  const [programFormError, setProgramFormError] = useState("");
  const [seedingProgram, setSeedingProgram] = useState(false);

  // ==========================================
  // STATE PENGATURAN TAMPILAN BERANDA
  // ==========================================
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingHeroImg, setUploadingHeroImg] = useState(false);
  const [manualHeroSlideUrl, setManualHeroSlideUrl] = useState("");
  const [uploadingAboutLogo, setUploadingAboutLogo] = useState(false);
  const [settingsError, setSettingsError] = useState("");

  // Check stored server-side HttpOnly session
  useEffect(() => {
    // Hapus sisa token lama di localStorage jika ada
    localStorage.removeItem("fppi_admin_auth");
    localStorage.removeItem("fppi_admin_auth_ts");

    fetch("/api/admin/auth")
      .then((res) => res.json())
      .then((data) => {
        if (data?.authenticated) {
          setIsAuthenticated(true);
        }
      })
      .catch(() => {
        setIsAuthenticated(false);
      })
      .finally(() => {
        setCheckingAuth(false);
      });
  }, []);

  // Fetch data
  const loadDataAnggota = async () => {
    setLoadingAnggota(true);
    try {
      const res = await getAllAnggota();
      setAnggotaList(res);
    } catch (err) {
      console.error("Gagal mengambil data anggota:", err);
    } finally {
      setLoadingAnggota(false);
    }
  };

  const loadDataBerita = async () => {
    setLoadingBerita(true);
    try {
      const res = await getBeritaList();
      setBeritaList(res as BeritaItem[]);
    } catch (err) {
      console.error("Gagal mengambil data berita/dokumen:", err);
    } finally {
      setLoadingBerita(false);
    }
  };

  const loadDataProgram = async () => {
    setLoadingProgram(true);
    try {
      const res = await getProgramList();
      setProgramList(res);
    } catch (err) {
      console.error("Gagal mengambil data program:", err);
    } finally {
      setLoadingProgram(false);
    }
  };

  const loadSiteSettings = async () => {
    setLoadingSettings(true);
    try {
      const res = await getSiteSettings();
      setSiteSettings(res);
    } catch (err) {
      console.error("Gagal mengambil pengaturan beranda:", err);
    } finally {
      setLoadingSettings(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadDataAnggota();
      loadDataBerita();
      loadDataProgram();
      loadSiteSettings();
    }
  }, [isAuthenticated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setAuthError("");

    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinInput }),
      });
      const data = await res.json();

      if (res.ok && data?.authenticated) {
        setIsAuthenticated(true);
        setPinInput("");
        setAuthError("");
      } else {
        setAuthError(data?.error || "PIN yang Anda masukkan salah!");
      }
    } catch {
      setAuthError("Gagal terhubung ke server autentikasi.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/auth", { method: "DELETE" });
    } finally {
      setIsAuthenticated(false);
      setPinInput("");
    }
  };

  // ==========================================
  // HANDLERS ANGGOTA
  // ==========================================
  const openAddModal = () => {
    setEditingItem(null);
    setFormData({
      nama: "",
      jabatan: "Anggota",
      divisi_id: selectedDivisi !== "semua" ? selectedDivisi : "pengurus-harian",
      foto: "",
    });
    setFormError("");
    setIsModalOpen(true);
  };

  const openEditModal = (item: AnggotaItem) => {
    setEditingItem(item);
    setFormData({
      nama: item.nama || "",
      jabatan: item.jabatan || "",
      divisi_id: item.divisi_id || "pengurus-harian",
      foto: item.foto || "",
    });
    setFormError("");
    setIsModalOpen(true);
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setFormError(`Tipe file tidak diizinkan: ${file.type || "unknown"}. Gunakan JPEG, PNG, WebP, atau GIF.`);
      e.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
      setFormError(`Ukuran file terlalu besar. Maksimal ${MAX_IMAGE_SIZE_MB}MB.`);
      e.target.value = "";
      return;
    }

    setUploadingImage(true);
    setFormError("");
    try {
      const publicUrl = await uploadFileToSupabase(file, "images");
      setFormData((prev) => ({ ...prev, foto: publicUrl }));
      setFormError("");
    } catch (err: any) {
      console.warn("Gagal upload ke Supabase Storage, fallback preview lokal:", err);
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData((prev) => ({ ...prev, foto: reader.result as string }));
      };
      reader.readAsDataURL(file);
      setFormError("Catatan: File disimpan sebagai preview lokal. Pastikan Bucket 'images' (Public) aktif di Supabase.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeName = sanitizeText(formData.nama);
    const safeJabatan = sanitizeText(formData.jabatan);
    const safeDivisi = formData.divisi_id;
    const safeFoto = formData.foto.trim();

    if (!safeName || !safeJabatan || !safeFoto) {
      setFormError("Mohon lengkapi seluruh field!");
      return;
    }
    if (safeName.length < 2) {
      setFormError("Nama terlalu pendek (minimal 2 karakter).");
      return;
    }
    if (!isValidUrl(safeFoto)) {
      setFormError("URL foto tidak valid. Gunakan URL https:// atau path relatif yang valid.");
      return;
    }

    setSubmittingAnggota(true);
    setFormError("");

    try {
      if (editingItem && editingItem.id && !String(editingItem.id).startsWith("local-")) {
        await updateAnggota(editingItem.id, {
          nama: safeName,
          jabatan: safeJabatan,
          divisi_id: safeDivisi,
          foto: safeFoto,
        });
      } else {
        await createAnggota({
          nama: safeName,
          jabatan: safeJabatan,
          divisi_id: safeDivisi,
          foto: safeFoto,
        });
      }

      setIsModalOpen(false);
      await loadDataAnggota();
      showToast(editingItem ? "Data anggota berhasil diperbarui!" : "Anggota baru berhasil ditambahkan!");
    } catch (err: any) {
      setFormError("Gagal menyimpan ke Supabase: " + (err.message || String(err)));
    } finally {
      setSubmittingAnggota(false);
    }
  };

  const handleDelete = async (item: AnggotaItem) => {
    if (!confirm(`Yakin ingin menghapus anggota ${item.nama}?`)) return;

    if (String(item.id).startsWith("local-")) {
      alert("Item data lokal tidak dapat dihapus permanen dari Supabase. Silakan gunakan tombol 'Impor Data Bawaan' terlebih dahulu.");
      return;
    }

    try {
      await deleteAnggota(item.id!);
      await loadDataAnggota();
      showToast(`Anggota ${item.nama} berhasil dihapus.`);
    } catch (err: any) {
      alert("Gagal menghapus: " + (err.message || String(err)));
    }
  };

  const handleSeedLocalData = async () => {
    if (!supabase) {
      alert("Supabase client belum terhubung. Pastikan env terkonfigurasi!");
      return;
    }

    if (!confirm("Apakah Anda yakin ingin mengimpor seluruh data anggota bawaan (config.ts) ke database Supabase?")) {
      return;
    }

    setSeedingAnggota(true);
    try {
      const itemsToInsert: Omit<AnggotaItem, "id">[] = [];
      divisiData.forEach((div) => {
        div.anggota.forEach((a) => {
          itemsToInsert.push({
            divisi_id: div.id,
            nama: a.nama,
            jabatan: a.jabatan,
            foto: a.foto,
          });
        });
      });

      const { error } = await supabase.from("anggota").insert(itemsToInsert);
      if (error) throw error;

      showToast("Berhasil mengimpor seluruh data anggota ke Supabase!");
      await loadDataAnggota();
    } catch (err: any) {
      alert("Gagal mengimpor data: " + (err.message || String(err)));
    } finally {
      setSeedingAnggota(false);
    }
  };

  // ==========================================
  // HANDLERS BERITA & DOKUMEN JURNAL
  // ==========================================
  const openAddBeritaModal = () => {
    setEditingBerita(null);
    setBeritaFormData({
      title: "",
      category: "Jurnal Ilmiah",
      date: getFormattedCurrentDate(),
      image: "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&q=70",
      slug: "",
      pdf_url: "",
    });
    setIsCustomCategory(false);
    setCustomCategory("");
    setBeritaFormError("");
    setIsBeritaModalOpen(true);
  };

  const openEditBeritaModal = (item: BeritaItem) => {
    setEditingBerita(item);
    const standardCategories = ["Jurnal Ilmiah", "Karya Tulis Ilmiah", "Proposal PKM", "Kompetisi", "Kegiatan", "Prestasi", "Pengumuman"];
    const isCustom = !standardCategories.includes(item.category);

    setBeritaFormData({
      title: item.title || "",
      category: isCustom ? "Lainnya" : item.category,
      date: item.date || getFormattedCurrentDate(),
      image: item.image || "",
      slug: item.slug || "",
      pdf_url: item.pdf_url || item.pdfUrl || "",
    });
    setIsCustomCategory(isCustom);
    setCustomCategory(isCustom ? item.category : "");
    setBeritaFormError("");
    setIsBeritaModalOpen(true);
  };

  // Upload file dokumen (PDF/DOC) ke bucket 'dokumen'
  const handleDocFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileExt = "." + (file.name.split(".").pop()?.toLowerCase() || "");
    const allowedDocExts = [".pdf", ".doc", ".docx"];

    if (!allowedDocExts.includes(fileExt) && file.type !== "application/pdf") {
      setBeritaFormError(`Format file ${fileExt} tidak didukung. Harap upload dokumen PDF (.pdf) atau Word (.doc, .docx).`);
      e.target.value = "";
      return;
    }

    if (file.size > MAX_DOC_SIZE_MB * 1024 * 1024) {
      setBeritaFormError(`Ukuran dokumen terlalu besar. Maksimal ${MAX_DOC_SIZE_MB}MB.`);
      e.target.value = "";
      return;
    }

    setUploadingDoc(true);
    setBeritaFormError("");

    try {
      const publicUrl = await uploadFileToSupabase(file, "dokumen");
      setBeritaFormData((prev) => {
        const autoTitle = prev.title.trim() === ""
          ? file.name.substring(0, file.name.lastIndexOf(".")).replace(/[_-]/g, " ")
          : prev.title;
        return {
          ...prev,
          pdf_url: publicUrl,
          title: autoTitle,
          slug: prev.slug || generateSlug(autoTitle),
        };
      });
      setBeritaFormError("");
    } catch (err: any) {
      console.warn("Upload dokumen ke Supabase gagal:", err);
      setBeritaFormError("Gagal upload ke Supabase Storage Bucket 'dokumen'. Pastikan Bucket 'dokumen' (Public) sudah dibuat di Supabase Dashboard Storage.");
    } finally {
      setUploadingDoc(false);
    }
  };

  // Upload gambar thumbnail/cover untuk berita/jurnal ke bucket 'images'
  const handleBeritaImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setBeritaFormError("Format gambar tidak didukung. Gunakan JPG, PNG, atau WebP.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
      setBeritaFormError(`Ukuran foto maksimal ${MAX_IMAGE_SIZE_MB}MB.`);
      e.target.value = "";
      return;
    }

    setUploadingBeritaImage(true);
    setBeritaFormError("");

    try {
      const publicUrl = await uploadFileToSupabase(file, "images");
      setBeritaFormData((prev) => ({ ...prev, image: publicUrl }));
    } catch (err: any) {
      console.warn("Upload foto cover gagal:", err);
      const reader = new FileReader();
      reader.onloadend = () => {
        setBeritaFormData((prev) => ({ ...prev, image: reader.result as string }));
      };
      reader.readAsDataURL(file);
      setBeritaFormError("Catatan: Foto disimpan secara preview lokal.");
    } finally {
      setUploadingBeritaImage(false);
    }
  };

  const handleBeritaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const safeTitle = sanitizeText(beritaFormData.title);
    const finalCategory = isCustomCategory ? sanitizeText(customCategory) : beritaFormData.category;
    const safeDate = sanitizeText(beritaFormData.date) || getFormattedCurrentDate();
    const safeImage = beritaFormData.image.trim() || "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&q=70";
    const safeSlug = generateSlug(beritaFormData.slug.trim() || safeTitle);
    const safePdfUrl = beritaFormData.pdf_url.trim();

    if (!safeTitle) {
      setBeritaFormError("Judul dokumen atau berita wajib diisi!");
      return;
    }
    if (!finalCategory) {
      setBeritaFormError("Kategori wajib dipilih atau diisi!");
      return;
    }
    if (!isValidUrl(safeImage)) {
      setBeritaFormError("URL cover/gambar tidak valid. Gunakan URL https:// atau path relatif.");
      return;
    }
    if (safePdfUrl && !isValidUrl(safePdfUrl)) {
      setBeritaFormError("URL dokumen PDF tidak valid. Gunakan URL https:// atau path relatif.");
      return;
    }

    setBeritaSubmitting(true);
    setBeritaFormError("");

    try {
      if (editingBerita && editingBerita.id && !String(editingBerita.id).startsWith("local-")) {
        await updateBerita(editingBerita.id, {
          title: safeTitle,
          category: finalCategory,
          date: safeDate,
          image: safeImage,
          slug: safeSlug,
          pdf_url: safePdfUrl || undefined,
        });
      } else {
        await createBerita({
          title: safeTitle,
          category: finalCategory,
          date: safeDate,
          image: safeImage,
          slug: safeSlug,
          pdf_url: safePdfUrl || undefined,
        });
      }

      setIsBeritaModalOpen(false);
      await loadDataBerita();
      showToast(editingBerita ? "Dokumen/berita berhasil diperbarui!" : "Dokumen jurnal/berita baru berhasil dipublikasikan!");
    } catch (err: any) {
      setBeritaFormError("Gagal menyimpan ke Supabase: " + (err.message || String(err)));
    } finally {
      setBeritaSubmitting(false);
    }
  };

  const handleDeleteBerita = async (item: BeritaItem) => {
    if (!confirm(`Yakin ingin menghapus dokumen/berita "${item.title}"?`)) return;

    // Deteksi apakah ini data lokal: ID integer (bukan UUID) atau prefix "local-"
    const idStr = String(item.id ?? "");
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idStr);
    const isLocalData = idStr.startsWith("local-") || /^\d+$/.test(idStr) || !isUuid;

    if (isLocalData) {
      alert(
        `Data "${item.title}" adalah data bawaan lokal dan tidak dapat dihapus langsung.\n\n` +
        `Silakan impor data ke Supabase terlebih dahulu menggunakan tombol "⚡ Impor Berita Bawaan ke Supabase", ` +
        `kemudian hapus dari sana.`
      );
      return;
    }

    try {
      await deleteBerita(item.id!);
      await loadDataBerita();
      showToast("Dokumen/berita berhasil dihapus.");
    } catch (err: any) {
      alert("Gagal menghapus: " + (err.message || String(err)));
    }
  };

  const handleSeedBerita = async () => {
    if (!supabase) {
      alert("Supabase client belum terhubung. Pastikan env terkonfigurasi!");
      return;
    }

    if (!confirm("Apakah Anda yakin ingin mengimpor seluruh data berita & dokumen bawaan ke database Supabase?")) {
      return;
    }

    setSeedingBerita(true);
    try {
      await seedBeritaLocalData();
      showToast("Berhasil mengimpor daftar berita dan proposal bawaan ke Supabase!");
      await loadDataBerita();
    } catch (err: any) {
      alert("Gagal mengimpor data berita: " + (err.message || String(err)));
    } finally {
      setSeedingBerita(false);
    }
  };

  // ==========================================
  // HANDLERS PROGRAM & DOKUMENTASI EVENT
  // ==========================================
  const openAddProgramModal = () => {
    setEditingProgram(null);
    setProgramFormData({
      judul: "",
      kategori: "Kegiatan",
      status: "Selesai",
      tanggal: getFormattedCurrentDate(),
      slug: "",
      deskripsi: "",
      image: "https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?w=800&q=70",
      galeri: [],
      timText: "",
    });
    setManualGaleriUrl("");
    setProgramFormError("");
    setIsProgramModalOpen(true);
  };

  const openEditProgramModal = (item: ProgramItem) => {
    setEditingProgram(item);
    setProgramFormData({
      judul: item.judul || "",
      kategori: item.kategori || "Kegiatan",
      status: item.status || "Selesai",
      tanggal: item.tanggal || getFormattedCurrentDate(),
      slug: item.slug || "",
      deskripsi: item.deskripsi || "",
      image: item.image || "",
      galeri: item.galeri || [],
      timText: (item.timPelaksana || []).map((t) => `${t.nama} | ${t.peran}`).join("\n"),
    });
    setManualGaleriUrl("");
    setProgramFormError("");
    setIsProgramModalOpen(true);
  };

  const handleProgramCoverChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setProgramFormError("Format gambar tidak didukung. Gunakan JPG, PNG, WebP, atau GIF.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
      setProgramFormError(`Ukuran foto cover maksimal ${MAX_IMAGE_SIZE_MB}MB.`);
      e.target.value = "";
      return;
    }

    setUploadingProgramCover(true);
    setProgramFormError("");
    try {
      const publicUrl = await uploadFileToSupabase(file, "images");
      setProgramFormData((prev) => ({ ...prev, image: publicUrl }));
    } catch (err: any) {
      setProgramFormError("Gagal upload foto cover: " + (err.message || String(err)));
    } finally {
      setUploadingProgramCover(false);
    }
  };

  const handleProgramGaleriUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setProgramFormError(`File "${file.name}" bukan format gambar yang didukung (JPG/PNG/WebP/GIF).`);
        e.target.value = "";
        return;
      }
      if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
        setProgramFormError(`Ukuran "${file.name}" melebihi ${MAX_IMAGE_SIZE_MB}MB.`);
        e.target.value = "";
        return;
      }
    }

    setUploadingProgramGaleri(true);
    setProgramFormError("");
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const url = await uploadFileToSupabase(file, "images");
        uploadedUrls.push(url);
      }
      setProgramFormData((prev) => ({
        ...prev,
        galeri: [...prev.galeri, ...uploadedUrls],
      }));
    } catch (err: any) {
      setProgramFormError("Gagal upload foto dokumentasi: " + (err.message || String(err)));
    } finally {
      setUploadingProgramGaleri(false);
      e.target.value = "";
    }
  };

  const handleProgramSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeJudul = sanitizeText(programFormData.judul);
    const safeKategori = sanitizeText(programFormData.kategori) || "Kegiatan";
    const safeStatus = sanitizeText(programFormData.status) || "Selesai";
    const safeTanggal = sanitizeText(programFormData.tanggal) || getFormattedCurrentDate();
    const safeSlug = generateSlug(programFormData.slug.trim() || safeJudul);
    const safeDeskripsi = sanitizeText(programFormData.deskripsi);
    const safeImage =
      programFormData.image.trim() ||
      programFormData.galeri[0] ||
      "https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?w=800&q=70";

    if (!safeJudul) {
      setProgramFormError("Judul program / event wajib diisi!");
      return;
    }
    if (!isValidUrl(safeImage)) {
      setProgramFormError("URL cover program tidak valid.");
      return;
    }

    const timPelaksana = programFormData.timText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [namaRaw, peranRaw] = line.split("|");
        return {
          nama: sanitizeText(namaRaw || ""),
          peran: sanitizeText(peranRaw || "Panitia"),
        };
      })
      .filter((t) => t.nama.length > 0);

    setProgramSubmitting(true);
    setProgramFormError("");

    try {
      const isLocal = !editingProgram?.id || String(editingProgram.id).startsWith("local-");
      if (editingProgram && !isLocal) {
        await updateProgram(editingProgram.id!, {
          judul: safeJudul,
          kategori: safeKategori,
          status: safeStatus,
          tanggal: safeTanggal,
          slug: safeSlug,
          deskripsi: safeDeskripsi,
          image: safeImage,
          galeri: programFormData.galeri,
          timPelaksana,
        });
      } else {
        await createProgram({
          judul: safeJudul,
          kategori: safeKategori,
          status: safeStatus,
          tanggal: safeTanggal,
          slug: safeSlug,
          deskripsi: safeDeskripsi,
          image: safeImage,
          galeri: programFormData.galeri,
          timPelaksana,
        });
      }

      setIsProgramModalOpen(false);
      await loadDataProgram();
      showToast(editingProgram ? "Program & dokumentasi berhasil diperbarui!" : "Program & dokumentasi baru berhasil ditambahkan!");
    } catch (err: any) {
      setProgramFormError("Gagal menyimpan ke Supabase: " + (err.message || String(err)));
    } finally {
      setProgramSubmitting(false);
    }
  };

  const handleDeleteProgram = async (item: ProgramItem) => {
    if (!confirm(`Yakin ingin menghapus program "${item.judul}"?`)) return;

    const idStr = String(item.id ?? "");
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idStr);
    if (idStr.startsWith("local-") || !isUuid) {
      alert(
        `Data "${item.judul}" masih berasal dari bawaan lokal.\n\n` +
        `Klik tombol "⚡ Impor Program Bawaan ke Supabase" terlebih dahulu agar tersimpan di database sebelum dihapus.`
      );
      return;
    }

    try {
      await deleteProgram(item.id!);
      await loadDataProgram();
      showToast("Program berhasil dihapus.");
    } catch (err: any) {
      alert("Gagal menghapus program: " + (err.message || String(err)));
    }
  };

  const handleSeedProgram = async () => {
    if (!supabase) {
      alert("Supabase client belum terhubung. Pastikan env terkonfigurasi!");
      return;
    }
    if (!confirm("Impor seluruh data program bawaan (config.ts) ke tabel 'program' Supabase?")) {
      return;
    }

    setSeedingProgram(true);
    try {
      await seedProgramLocalData();
      showToast("Berhasil mengimpor data program bawaan ke Supabase!");
      await loadDataProgram();
    } catch (err: any) {
      alert("Gagal mengimpor data program: " + (err.message || String(err)));
    } finally {
      setSeedingProgram(false);
    }
  };

  // ==========================================
  // HANDLERS PENGATURAN TAMPILAN BERANDA
  // ==========================================
  const handleSiteImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: "heroImage" | "aboutLogo" | "contactLogo"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setSettingsError("Format gambar tidak didukung. Gunakan JPG, PNG, WebP, atau GIF.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
      setSettingsError(`Ukuran gambar maksimal ${MAX_IMAGE_SIZE_MB}MB.`);
      e.target.value = "";
      return;
    }

    const setUploading = field === "heroImage" ? setUploadingHeroImg : setUploadingAboutLogo;
    setUploading(true);
    setSettingsError("");
    try {
      const publicUrl = await uploadFileToSupabase(file, "images");
      setSiteSettings((prev) => ({ ...prev, [field]: publicUrl }));
    } catch (err: any) {
      setSettingsError("Gagal upload gambar: " + (err.message || String(err)));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleHeroSlidesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setSettingsError(`File "${file.name}" bukan gambar (JPG/PNG/WebP/GIF).`);
        e.target.value = "";
        return;
      }
      if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
        setSettingsError(`Ukuran "${file.name}" melebihi ${MAX_IMAGE_SIZE_MB}MB.`);
        e.target.value = "";
        return;
      }
    }

    setUploadingHeroImg(true);
    setSettingsError("");
    try {
      const urls: string[] = [];
      for (const file of files) {
        const publicUrl = await uploadFileToSupabase(file, "images");
        urls.push(publicUrl);
      }
      setSiteSettings((prev) => {
        const nextSlides = [...(prev.heroImages || []), ...urls];
        return {
          ...prev,
          heroImages: nextSlides,
          heroImage: nextSlides[0] || prev.heroImage,
        };
      });
    } catch (err: any) {
      setSettingsError("Gagal upload foto slideshow Hero: " + (err.message || String(err)));
    } finally {
      setUploadingHeroImg(false);
      e.target.value = "";
    }
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError("");

    const validSlides = (siteSettings.heroImages || [])
      .map((u) => u.trim())
      .filter(Boolean);
    const primaryHeroImage = validSlides[0] || siteSettings.heroImage.trim();

    if (!isValidUrl(primaryHeroImage)) {
      setSettingsError("URL gambar background Hero tidak valid.");
      return;
    }
    if (!isValidUrl(siteSettings.aboutLogo.trim())) {
      setSettingsError("URL logo About tidak valid.");
      return;
    }

    setSavingSettings(true);
    try {
      await saveSiteSettings({
        ...siteSettings,
        heroBadge: sanitizeText(siteSettings.heroBadge),
        heroTitleLine1: sanitizeText(siteSettings.heroTitleLine1),
        heroTitleLine2: sanitizeText(siteSettings.heroTitleLine2),
        heroTagline: sanitizeText(siteSettings.heroTagline),
        heroImage: primaryHeroImage,
        heroImages: validSlides.length > 0 ? validSlides : [primaryHeroImage],
        heroSlideIntervalSec: Math.max(2, Number(siteSettings.heroSlideIntervalSec) || 5),
        aboutLogo: siteSettings.aboutLogo.trim(),
        foundedYear: sanitizeText(siteSettings.foundedYear),
        ketuaRole: sanitizeText(siteSettings.ketuaRole),
        ketuaDescription: sanitizeText(siteSettings.ketuaDescription),
        contactEmail: sanitizeText(siteSettings.contactEmail),
        contactInstagram: sanitizeText(siteSettings.contactInstagram),
        contactInstagramUrl: siteSettings.contactInstagramUrl.trim(),
      });
      showToast("Tampilan Beranda berhasil diperbarui!");
    } catch (err: any) {
      setSettingsError("Gagal menyimpan ke Supabase: " + (err.message || String(err)));
    } finally {
      setSavingSettings(false);
    }
  };

  // Filter List Anggota
  const filteredAnggotaList =
    selectedDivisi === "semua"
      ? anggotaList
      : anggotaList.filter((item) => item.divisi_id === selectedDivisi);

  // Filter List Berita & Dokumen
  const filteredBeritaList = beritaList.filter((item) => {
    const matchSearch = item.title.toLowerCase().includes(beritaSearch.toLowerCase()) ||
      item.category.toLowerCase().includes(beritaSearch.toLowerCase());

    if (!matchSearch) return false;

    if (beritaCategoryFilter === "semua") return true;
    if (beritaCategoryFilter === "jurnal") {
      return item.category.toLowerCase().includes("jurnal") || item.category.toLowerCase().includes("karya");
    }
    if (beritaCategoryFilter === "proposal") {
      return item.category.toLowerCase().includes("proposal") || item.category.toLowerCase().includes("pkm");
    }
    if (beritaCategoryFilter === "kegiatan") {
      return item.category.toLowerCase().includes("kegiatan") || item.category.toLowerCase().includes("diskusi");
    }
    if (beritaCategoryFilter === "prestasi") {
      return item.category.toLowerCase().includes("prestasi") || item.category.toLowerCase().includes("pengumuman");
    }
    return true;
  });

  // Hitung statistik ringkas untuk berita/dokumen
  const totalBerita = beritaList.length;
  const totalDokumenPdf = beritaList.filter((b) => Boolean(b.pdf_url || b.pdfUrl)).length;
  const totalJurnal = beritaList.filter((b) => (b.category || "").toLowerCase().includes("jurnal")).length;

  // Filter & statistik program/dokumentasi
  const filteredProgramList = programList.filter((item) => {
    const matchSearch =
      item.judul.toLowerCase().includes(programSearch.toLowerCase()) ||
      item.kategori.toLowerCase().includes(programSearch.toLowerCase());
    if (!matchSearch) return false;
    if (programStatusFilter === "semua") return true;
    return item.status.toLowerCase() === programStatusFilter.toLowerCase();
  });
  const totalProgramSelesai = programList.filter((p) => p.status === "Selesai").length;
  const totalFotoDokumentasi = programList.reduce((acc, p) => acc + (p.galeri?.length || 0), 0);

  if (checkingAuth) {
    return (
      <div className={styles.authWrap}>
        <div className={styles.authCard}>
          <p style={{ color: "#94a3b8", fontSize: "0.95rem" }}>Memverifikasi sesi admin...</p>
        </div>
      </div>
    );
  }

  // Jika Belum Auth
  if (!isAuthenticated) {
    return (
      <div className={styles.authWrap}>
        <div className={styles.authCard}>
          <h1 className={styles.authTitle}>Admin FPPI</h1>
          <p className={styles.authSub}>Masukkan PIN Admin untuk mengakses Panel Manajemen</p>
          <form onSubmit={handleLogin}>
            <div className={styles.inputGroup}>
              <label className={styles.label}>PIN Akses Admin</label>
              <input
                type="password"
                className={styles.input}
                placeholder="Masukkan PIN masuk"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                autoFocus
              />
            </div>
            {authError && <p style={{ color: "#f87171", fontSize: "0.85rem", marginBottom: 16 }}>{authError}</p>}
            <button type="submit" disabled={loggingIn} className={styles.primaryBtn}>
              {loggingIn ? "Memverifikasi..." : "Masuk Dashboard"}
            </button>
          </form>
          <div style={{ marginTop: 24 }}>
            <Link href="/" style={{ color: "#94a3b8", fontSize: "0.85rem" }}>
              ← Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* HEADER */}
      <header className={styles.header}>
        <div className={styles.headerTitle}>
          Dashboard Admin
          <span className={styles.badge}>FPPI Management</span>
        </div>
        <div className={styles.headerActions}>
          <Link href="/" className={styles.outlineBtn} title="Buka Beranda Website">
            🏠 Beranda
          </Link>
          <Link href="/berita" className={styles.outlineBtn} title="Buka Halaman Berita & Jurnal">
            📰 Berita &amp; Jurnal
          </Link>
          <button onClick={handleLogout} className={styles.logoutBtn}>
            Keluar
          </button>
        </div>
      </header>

      {/* MAIN */}
      <main className={styles.main}>
        {/* NAVIGASI UTAMA DASHBOARD (TAB ANGGOTA vs BERITA & DOKUMEN) */}
        <div className={styles.sectionNav}>
          <button
            className={`${styles.sectionNavBtn} ${activeSection === "berita" ? styles.sectionNavBtnActive : ""}`}
            onClick={() => setActiveSection("berita")}
          >
            📚 Berita &amp; Dokumen Jurnal ({beritaList.length})
          </button>
          <button
            className={`${styles.sectionNavBtn} ${activeSection === "program" ? styles.sectionNavBtnActive : ""}`}
            onClick={() => setActiveSection("program")}
          >
            📸 Program &amp; Dokumentasi ({programList.length})
          </button>
          <button
            className={`${styles.sectionNavBtn} ${activeSection === "anggota" ? styles.sectionNavBtnActive : ""}`}
            onClick={() => setActiveSection("anggota")}
          >
            👥 Kelola Anggota ({anggotaList.length})
          </button>
          <button
            className={`${styles.sectionNavBtn} ${activeSection === "beranda" ? styles.sectionNavBtnActive : ""}`}
            onClick={() => setActiveSection("beranda")}
          >
            🏠 Tampilan Beranda
          </button>
        </div>

        {/* ======================================================== */}
        {/* SECTION 1: KELOLA BERITA & DOKUMEN JURNAL (FITUR BARU) */}
        {/* ======================================================== */}
        {activeSection === "berita" && (
          <div>
            {/* STATS OVERVIEW */}
            <div className={styles.statGrid}>
              <div className={styles.statCard}>
                <span className={styles.statNum}>{totalBerita}</span>
                <span className={styles.statLabel}>Total Berita &amp; Artikel</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statNum} style={{ color: "#10b981" }}>{totalDokumenPdf}</span>
                <span className={styles.statLabel}>Dokumen / PDF Terlampir</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statNum} style={{ color: "#818cf8" }}>{totalJurnal}</span>
                <span className={styles.statLabel}>Jurnal &amp; Karya Ilmiah</span>
              </div>
            </div>

            {/* TOP CONTROLS */}
            <div className={styles.topControls}>
              <div>
                <h2 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: 4 }}>
                  Kelola Berita, Dokumen &amp; Jurnal Ilmiah
                </h2>
                <p style={{ color: "#94a3b8", fontSize: "0.9rem" }}>
                  Upload dokumen PDF (jurnal riset, karya ilmiah, proposal PKM) dan publikasikan ke website FPPI.
                </p>
              </div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                <button
                  onClick={handleSeedBerita}
                  disabled={seedingBerita}
                  className={styles.outlineBtn}
                  title="Salin data berita bawaan lokal ke database Supabase"
                >
                  {seedingBerita ? "Mengimpor..." : "⚡ Impor Berita Bawaan ke Supabase"}
                </button>
                <button onClick={openAddBeritaModal} className={styles.primaryBtn} style={{ width: "auto" }}>
                  + Tambah Dokumen / Berita
                </button>
              </div>
            </div>

            {/* SEARCH & FILTER BAR */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
              <div className={styles.tabs}>
                <button
                  className={`${styles.tab} ${beritaCategoryFilter === "semua" ? styles.tabActive : ""}`}
                  onClick={() => setBeritaCategoryFilter("semua")}
                >
                  Semua ({beritaList.length})
                </button>
                <button
                  className={`${styles.tab} ${beritaCategoryFilter === "jurnal" ? styles.tabActive : ""}`}
                  onClick={() => setBeritaCategoryFilter("jurnal")}
                >
                  📚 Jurnal &amp; Karya Ilmiah
                </button>
                <button
                  className={`${styles.tab} ${beritaCategoryFilter === "proposal" ? styles.tabActive : ""}`}
                  onClick={() => setBeritaCategoryFilter("proposal")}
                >
                  💡 Proposal PKM
                </button>
                <button
                  className={`${styles.tab} ${beritaCategoryFilter === "kegiatan" ? styles.tabActive : ""}`}
                  onClick={() => setBeritaCategoryFilter("kegiatan")}
                >
                  📢 Kegiatan &amp; Berita
                </button>
                <button
                  className={`${styles.tab} ${beritaCategoryFilter === "prestasi" ? styles.tabActive : ""}`}
                  onClick={() => setBeritaCategoryFilter("prestasi")}
                >
                  🏆 Prestasi &amp; Info
                </button>
              </div>

              <div className={styles.searchBox}>
                <span>🔍</span>
                <input
                  type="text"
                  placeholder="Cari judul berita/jurnal..."
                  value={beritaSearch}
                  onChange={(e) => setBeritaSearch(e.target.value)}
                />
              </div>
            </div>

            {/* GRID DOKUMEN & BERITA */}
            {loadingBerita ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "#94a3b8" }}>
                Memuat data berita &amp; dokumen...
              </div>
            ) : filteredBeritaList.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "#94a3b8" }}>
                Tidak ada dokumen atau berita yang ditemukan.
              </div>
            ) : (
              <div className={styles.grid}>
                {filteredBeritaList.map((item, idx) => {
                  const hasPdf = Boolean(item.pdf_url || item.pdfUrl);
                  const pdfLink = (item.pdf_url || item.pdfUrl) as string;
                  const isJurnal = item.category.toLowerCase().includes("jurnal");

                  return (
                    <div key={item.id || idx} className={styles.card}>
                      <div className={styles.cardMedia}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.image}
                          alt={item.title}
                          className={styles.cardImg}
                          onError={(e) => {
                            (e.target as HTMLElement).setAttribute(
                              "src",
                              "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&q=70"
                            );
                          }}
                        />
                        <span className={styles.cardDivisiBadge}>
                          {item.category}
                        </span>
                        {hasPdf && (
                          <span className={styles.docBadge}>
                            {isJurnal ? "📚 JURNAL PDF" : "📄 PDF DOKUMEN"}
                          </span>
                        )}
                      </div>
                      <div className={styles.cardBody}>
                        <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: 6 }}>
                          📅 {item.date}
                        </div>
                        <div className={styles.cardName} style={{ fontSize: "0.98rem", lineHeight: 1.4 }}>
                          {item.title}
                        </div>

                        {hasPdf && (
                          <div style={{ marginTop: 10, marginBottom: 8 }}>
                            <a
                              href={pdfLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                color: "#38bdf8",
                                fontSize: "0.8rem",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                textDecoration: "underline",
                              }}
                            >
                              🔍 Pratinjau Dokumen PDF ↗
                            </a>
                          </div>
                        )}

                        <div className={styles.cardFooter}>
                          <button onClick={() => openEditBeritaModal(item)} className={styles.editBtn}>
                            ✏️ Edit Dokumen
                          </button>
                          <button onClick={() => handleDeleteBerita(item)} className={styles.delBtn}>
                            🗑️ Hapus
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 2: KELOLA PROGRAM & DOKUMENTASI EVENT */}
        {/* ======================================================== */}
        {activeSection === "program" && (
          <div>
            <div className={styles.statGrid}>
              <div className={styles.statCard}>
                <span className={styles.statNum}>{programList.length}</span>
                <span className={styles.statLabel}>Total Program / Event</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statNum} style={{ color: "#10b981" }}>{totalProgramSelesai}</span>
                <span className={styles.statLabel}>Event Terlaksana</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statNum} style={{ color: "#38bdf8" }}>{totalFotoDokumentasi}</span>
                <span className={styles.statLabel}>Foto Dokumentasi Galeri</span>
              </div>
            </div>

            <div className={styles.topControls}>
              <div>
                <h2 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: 4 }}>
                  Kelola Program &amp; Dokumentasi Event
                </h2>
                <p style={{ color: "#94a3b8", fontSize: "0.9rem" }}>
                  Tambah event FPPI dan unggah foto-foto dokumentasi kegiatan untuk ditampilkan di halaman Program.
                </p>
              </div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                <button
                  onClick={handleSeedProgram}
                  disabled={seedingProgram}
                  className={styles.outlineBtn}
                  title="Salin data program bawaan lokal ke database Supabase"
                >
                  {seedingProgram ? "Mengimpor..." : "⚡ Impor Program Bawaan ke Supabase"}
                </button>
                <button onClick={openAddProgramModal} className={styles.primaryBtn} style={{ width: "auto" }}>
                  + Tambah Program / Dokumentasi
                </button>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
              <div className={styles.tabs}>
                {["semua", "Selesai", "Berjalan", "Rencana"].map((st) => (
                  <button
                    key={st}
                    className={`${styles.tab} ${programStatusFilter === st ? styles.tabActive : ""}`}
                    onClick={() => setProgramStatusFilter(st)}
                  >
                    {st === "semua" ? `Semua (${programList.length})` : st}
                  </button>
                ))}
              </div>

              <div className={styles.searchBox}>
                <span>🔍</span>
                <input
                  type="text"
                  placeholder="Cari nama program / event..."
                  value={programSearch}
                  onChange={(e) => setProgramSearch(e.target.value)}
                />
              </div>
            </div>

            {loadingProgram ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "#94a3b8" }}>
                Memuat data program &amp; dokumentasi...
              </div>
            ) : filteredProgramList.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "#94a3b8" }}>
                Belum ada program atau dokumentasi yang ditemukan.
              </div>
            ) : (
              <div className={styles.grid}>
                {filteredProgramList.map((item, idx) => (
                  <div key={item.id || idx} className={styles.card}>
                    <div className={styles.cardMedia}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image}
                        alt={item.judul}
                        className={styles.cardImg}
                        onError={(e) => {
                          (e.target as HTMLElement).setAttribute(
                            "src",
                            "https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?w=800&q=70"
                          );
                        }}
                      />
                      <span className={styles.cardDivisiBadge}>{item.kategori}</span>
                      <span className={styles.docBadge}>
                        📸 {item.galeri?.length || 0} Foto • {item.status}
                      </span>
                    </div>
                    <div className={styles.cardBody}>
                      <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: 6 }}>
                        📅 {item.tanggal}
                      </div>
                      <div className={styles.cardName} style={{ fontSize: "0.98rem", lineHeight: 1.4 }}>
                        {item.judul}
                      </div>
                      <p style={{ fontSize: "0.82rem", color: "#94a3b8", marginTop: 6, marginBottom: 12, lineHeight: 1.5 }}>
                        {item.deskripsi}
                      </p>
                      <div className={styles.cardFooter}>
                        <button onClick={() => openEditProgramModal(item)} className={styles.editBtn}>
                          ✏️ Edit &amp; Galeri
                        </button>
                        <button onClick={() => handleDeleteProgram(item)} className={styles.delBtn}>
                          🗑️ Hapus
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 3: KELOLA ANGGOTA & PENGURUS */}
        {/* ======================================================== */}
        {activeSection === "anggota" && (
          <div>
            <div className={styles.topControls}>
              <div>
                <h2 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: 4 }}>
                  Kelola Foto &amp; Data Anggota
                </h2>
                <p style={{ color: "#94a3b8", fontSize: "0.9rem" }}>
                  Tambah, edit foto, atau ubah jabatan anggota divisi FPPI secara langsung.
                </p>
              </div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <button
                  onClick={handleSeedLocalData}
                  disabled={seedingAnggota}
                  className={styles.outlineBtn}
                  title="Salin data bawaan lokal ke database Supabase"
                >
                  {seedingAnggota ? "Mengimpor..." : "⚡ Impor Data Bawaan ke Supabase"}
                </button>
                <button onClick={openAddModal} className={styles.primaryBtn} style={{ width: "auto" }}>
                  + Tambah Anggota
                </button>
              </div>
            </div>

            {/* TABS DIVISI */}
            <div className={styles.tabs} style={{ marginBottom: 20 }}>
              <button
                className={`${styles.tab} ${selectedDivisi === "semua" ? styles.tabActive : ""}`}
                onClick={() => setSelectedDivisi("semua")}
              >
                Semua Divisi ({anggotaList.length})
              </button>
              {divisiData.map((div) => {
                const count = anggotaList.filter((a) => a.divisi_id === div.id).length;
                return (
                  <button
                    key={div.id}
                    className={`${styles.tab} ${selectedDivisi === div.id ? styles.tabActive : ""}`}
                    onClick={() => setSelectedDivisi(div.id)}
                  >
                    {div.nama} ({count})
                  </button>
                );
              })}
            </div>

            {/* GRID ANGGOTA */}
            {loadingAnggota ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "#94a3b8" }}>
                Memuat data anggota dari database...
              </div>
            ) : filteredAnggotaList.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "#94a3b8" }}>
                Belum ada data anggota pada kategori ini.
              </div>
            ) : (
              <div className={styles.grid}>
                {filteredAnggotaList.map((item, idx) => {
                  const divObj = divisiData.find((d) => d.id === item.divisi_id);
                  const isLocalOnly = String(item.id).startsWith("local-");
                  return (
                    <div key={item.id || idx} className={styles.card}>
                      <div className={styles.cardMedia}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.foto}
                          alt={item.nama}
                          className={styles.cardImg}
                          onError={(e) => {
                            (e.target as HTMLElement).setAttribute(
                              "src",
                              "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=70"
                            );
                          }}
                        />
                        <span className={styles.cardDivisiBadge}>
                          {divObj ? divObj.nama : item.divisi_id}
                        </span>
                      </div>
                      <div className={styles.cardBody}>
                        <div className={styles.cardName}>{item.nama}</div>
                        <div className={styles.cardJabatan}>{item.jabatan}</div>
                        {isLocalOnly && (
                          <span
                            style={{
                              fontSize: "0.7rem",
                              color: "#f59e0b",
                              background: "rgba(245, 158, 11, 0.1)",
                              padding: "2px 6px",
                              borderRadius: 4,
                              marginBottom: 8,
                              display: "inline-block",
                            }}
                          >
                            📌 Data Bawaan (Belum disinkron ke Supabase)
                          </span>
                        )}
                        <div className={styles.cardFooter}>
                          <button onClick={() => openEditModal(item)} className={styles.editBtn}>
                            ✏️ Edit Foto / Data
                          </button>
                          <button onClick={() => handleDelete(item)} className={styles.delBtn}>
                            🗑️ Hapus
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {/* ======================================================== */}
        {/* SECTION 4: PENGATURAN TAMPILAN BERANDA */}
        {/* ======================================================== */}
        {activeSection === "beranda" && (
          <div>
            <div className={styles.topControls}>
              <div>
                <h2 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: 4 }}>
                  Pengaturan Tampilan Depan (Beranda)
                </h2>
                <p style={{ color: "#94a3b8", fontSize: "0.9rem" }}>
                  Ubah foto background Hero, judul utama, angka statistik, logo About, sambutan ketua, dan kontak di halaman utama.
                </p>
              </div>
              <button
                type="button"
                className={styles.outlineBtn}
                onClick={() => {
                  if (confirm("Kembalikan isi form ke pengaturan default?")) {
                    setSiteSettings(DEFAULT_SITE_SETTINGS);
                  }
                }}
              >
                ↺ Reset Form Default
              </button>
            </div>

            {loadingSettings ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "#94a3b8" }}>
                Memuat pengaturan beranda...
              </div>
            ) : (
              <form
                onSubmit={handleSaveSiteSettings}
                style={{
                  display: "grid",
                  gap: 24,
                  maxWidth: 920,
                }}
              >
                {/* CARD 1: HERO SECTION */}
                <div
                  style={{
                    background: "rgba(15, 23, 42, 0.75)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 16,
                    padding: 24,
                  }}
                >
                  <h3 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: 16 }}>
                    ✨ Bagian Hero (Banner Utama)
                  </h3>

                  <div className={styles.inputGroup}>
                    <label className={styles.label}>Badge Atas</label>
                    <input
                      type="text"
                      className={styles.input}
                      value={siteSettings.heroBadge}
                      onChange={(e) => setSiteSettings({ ...siteSettings, heroBadge: e.target.value })}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div className={styles.inputGroup}>
                      <label className={styles.label}>Judul Utama Baris 1 (Putih)</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={siteSettings.heroTitleLine1}
                        onChange={(e) => setSiteSettings({ ...siteSettings, heroTitleLine1: e.target.value })}
                      />
                    </div>
                    <div className={styles.inputGroup}>
                      <label className={styles.label}>Judul Utama Baris 2 (Biru)</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={siteSettings.heroTitleLine2}
                        onChange={(e) => setSiteSettings({ ...siteSettings, heroTitleLine2: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className={styles.inputGroup}>
                    <label className={styles.label}>Subjudul / Tagline Hero</label>
                    <textarea
                      className={styles.input}
                      rows={2}
                      value={siteSettings.heroTagline}
                      onChange={(e) => setSiteSettings({ ...siteSettings, heroTagline: e.target.value })}
                    />
                  </div>

                  <div
                    className={styles.inputGroup}
                    style={{
                      background: "rgba(56, 189, 248, 0.05)",
                      padding: 14,
                      borderRadius: 12,
                      border: "1px solid rgba(56, 189, 248, 0.2)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 10 }}>
                      <label className={styles.label} style={{ color: "#38bdf8", marginBottom: 0 }}>
                        🎞️ Slideshow Background Dokumentasi Hero ({siteSettings.heroImages?.length || 0} Foto)
                      </label>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: "0.8rem", color: "#94a3b8" }}>Geser tiap (detik):</span>
                        <input
                          type="number"
                          min={2}
                          max={30}
                          className={styles.input}
                          style={{ width: 72, padding: "6px 10px" }}
                          value={siteSettings.heroSlideIntervalSec ?? 5}
                          onChange={(e) =>
                            setSiteSettings({
                              ...siteSettings,
                              heroSlideIntervalSec: Math.max(2, Number(e.target.value) || 5),
                            })
                          }
                        />
                      </div>
                    </div>

                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className={styles.input}
                      onChange={handleHeroSlidesUpload}
                    />
                    {uploadingHeroImg && (
                      <p style={{ color: "#38bdf8", fontSize: "0.85rem", marginTop: 6 }}>
                        ⏳ Mengunggah foto slideshow Hero ke bucket &apos;images&apos;...
                      </p>
                    )}

                    <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                      <input
                        type="text"
                        className={styles.input}
                        placeholder="Atau tempel URL foto dokumentasi..."
                        value={manualHeroSlideUrl}
                        onChange={(e) => setManualHeroSlideUrl(e.target.value)}
                      />
                      <button
                        type="button"
                        className={styles.outlineBtn}
                        onClick={() => {
                          const trimmed = manualHeroSlideUrl.trim();
                          if (!trimmed) return;
                          if (!isValidUrl(trimmed)) {
                            setSettingsError("URL foto slideshow tidak valid.");
                            return;
                          }
                          setSiteSettings((prev) => {
                            const nextSlides = [...(prev.heroImages || []), trimmed];
                            return {
                              ...prev,
                              heroImages: nextSlides,
                              heroImage: nextSlides[0] || prev.heroImage,
                            };
                          });
                          setManualHeroSlideUrl("");
                        }}
                      >
                        + Tambah
                      </button>
                    </div>

                    {siteSettings.heroImages && siteSettings.heroImages.length > 0 && (
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
                          gap: 10,
                          marginTop: 12,
                        }}
                      >
                        {siteSettings.heroImages.map((fotoUrl, i) => (
                          <div key={i} style={{ position: "relative" }}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={fotoUrl}
                              alt={`Slide Hero ${i + 1}`}
                              style={{
                                width: "100%",
                                height: 76,
                                objectFit: "cover",
                                borderRadius: 8,
                                border: "1px solid rgba(255,255,255,0.15)",
                              }}
                            />
                            <span
                              style={{
                                position: "absolute",
                                bottom: 4,
                                left: 4,
                                background: "rgba(0,0,0,0.65)",
                                color: "#fff",
                                fontSize: 10,
                                padding: "2px 6px",
                                borderRadius: 4,
                              }}
                            >
                              #{i + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setSiteSettings((prev) => {
                                  const nextSlides = (prev.heroImages || []).filter((_, idx) => idx !== i);
                                  return {
                                    ...prev,
                                    heroImages: nextSlides,
                                    heroImage: nextSlides[0] || DEFAULT_SITE_SETTINGS.heroImage,
                                  };
                                })
                              }
                              title="Hapus foto slide ini"
                              style={{
                                position: "absolute",
                                top: 4,
                                right: 4,
                                background: "rgba(239, 68, 68, 0.9)",
                                color: "#fff",
                                border: "none",
                                borderRadius: "50%",
                                width: 20,
                                height: 20,
                                fontSize: 12,
                                cursor: "pointer",
                                lineHeight: "20px",
                              }}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className={styles.label}>Angka Statistik Hero (4 Kolom)</label>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
                      {siteSettings.stats.map((st, idx) => (
                        <div
                          key={idx}
                          style={{
                            padding: 12,
                            borderRadius: 10,
                            background: "rgba(255,255,255,0.03)",
                            border: "1px solid rgba(255,255,255,0.08)",
                          }}
                        >
                          <input
                            type="text"
                            className={styles.input}
                            style={{ marginBottom: 8 }}
                            placeholder="Angka (mis: 15)"
                            value={st.number}
                            onChange={(e) => {
                              const next = [...siteSettings.stats];
                              next[idx] = { ...next[idx], number: e.target.value };
                              setSiteSettings({ ...siteSettings, stats: next });
                            }}
                          />
                          <input
                            type="text"
                            className={styles.input}
                            placeholder="Label (mis: Anggota Aktif)"
                            value={st.label}
                            onChange={(e) => {
                              const next = [...siteSettings.stats];
                              next[idx] = { ...next[idx], label: e.target.value };
                              setSiteSettings({ ...siteSettings, stats: next });
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* CARD 2: ABOUT & KETUA */}
                <div
                  style={{
                    background: "rgba(15, 23, 42, 0.75)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 16,
                    padding: 24,
                  }}
                >
                  <h3 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: 16 }}>
                    🏛️ Tentang Kami &amp; Sambutan Ketua
                  </h3>

                  <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12 }}>
                    <div className={styles.inputGroup}>
                      <label className={styles.label}>Logo / Gambar About (URL atau Upload)</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={siteSettings.aboutLogo}
                        onChange={(e) => setSiteSettings({ ...siteSettings, aboutLogo: e.target.value })}
                      />
                      <div style={{ marginTop: 6 }}>
                        <input
                          type="file"
                          accept="image/*"
                          className={styles.input}
                          onChange={(e) => handleSiteImageUpload(e, "aboutLogo")}
                        />
                        {uploadingAboutLogo && (
                          <p style={{ color: "#38bdf8", fontSize: "0.85rem", marginTop: 4 }}>
                            ⏳ Mengunggah logo About...
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={styles.inputGroup}>
                      <label className={styles.label}>Tahun Berdiri</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={siteSettings.foundedYear}
                        onChange={(e) => setSiteSettings({ ...siteSettings, foundedYear: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className={styles.inputGroup}>
                    <label className={styles.label}>Jabatan Sambutan Ketua</label>
                    <input
                      type="text"
                      className={styles.input}
                      value={siteSettings.ketuaRole}
                      onChange={(e) => setSiteSettings({ ...siteSettings, ketuaRole: e.target.value })}
                    />
                  </div>

                  <div className={styles.inputGroup}>
                    <label className={styles.label}>Teks Sambutan Ketua</label>
                    <textarea
                      className={styles.input}
                      rows={3}
                      value={siteSettings.ketuaDescription}
                      onChange={(e) => setSiteSettings({ ...siteSettings, ketuaDescription: e.target.value })}
                    />
                  </div>
                </div>

                {/* CARD 3: KONTAK */}
                <div
                  style={{
                    background: "rgba(15, 23, 42, 0.75)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 16,
                    padding: 24,
                  }}
                >
                  <h3 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: 16 }}>
                    📬 Kontak Resmi (Email &amp; Instagram)
                  </h3>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                    <div className={styles.inputGroup}>
                      <label className={styles.label}>Email Resmi</label>
                      <input
                        type="email"
                        className={styles.input}
                        value={siteSettings.contactEmail}
                        onChange={(e) => setSiteSettings({ ...siteSettings, contactEmail: e.target.value })}
                      />
                    </div>
                    <div className={styles.inputGroup}>
                      <label className={styles.label}>Username Instagram</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={siteSettings.contactInstagram}
                        onChange={(e) => setSiteSettings({ ...siteSettings, contactInstagram: e.target.value })}
                      />
                    </div>
                    <div className={styles.inputGroup}>
                      <label className={styles.label}>Link URL Instagram</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={siteSettings.contactInstagramUrl}
                        onChange={(e) => setSiteSettings({ ...siteSettings, contactInstagramUrl: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className={styles.inputGroup} style={{ marginTop: 12 }}>
                    <label className={styles.label}>Logo Bagian Kontak (URL atau Upload)</label>
                    <input
                      type="text"
                      className={styles.input}
                      value={siteSettings.contactLogo || ""}
                      onChange={(e) => setSiteSettings({ ...siteSettings, contactLogo: e.target.value })}
                    />
                    <div style={{ marginTop: 6 }}>
                      <input
                        type="file"
                        accept="image/*"
                        className={styles.input}
                        onChange={(e) => handleSiteImageUpload(e, "contactLogo")}
                      />
                    </div>
                  </div>
                </div>

                {settingsError && (
                  <p style={{ color: "#f87171", fontSize: "0.9rem" }}>{settingsError}</p>
                )}

                <div>
                  <button
                    type="submit"
                    disabled={savingSettings || uploadingHeroImg || uploadingAboutLogo}
                    className={styles.primaryBtn}
                    style={{ width: "auto", padding: "12px 28px" }}
                  >
                    {savingSettings ? "Menyimpan..." : "💾 Simpan Pengaturan Beranda"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </main>

      {/* ======================================================== */}
      {/* MODAL FORM ADD / EDIT ANGGOTA */}
      {/* ======================================================== */}
      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingItem ? "Edit Data & Foto Anggota" : "Tambah Anggota Baru"}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className={styles.closeBtn}>
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {formData.foto && (
                <div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={formData.foto} alt="Preview" className={styles.photoPreview} />
                </div>
              )}

              <div className={styles.inputGroup}>
                <label className={styles.label}>Nama Anggota</label>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="Contoh: Budi Santoso"
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  required
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Jabatan</label>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="Contoh: Ketua Umum / Anggota"
                  value={formData.jabatan}
                  onChange={(e) => setFormData({ ...formData, jabatan: e.target.value })}
                  required
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Divisi</label>
                <select
                  className={styles.select}
                  value={formData.divisi_id}
                  onChange={(e) => setFormData({ ...formData, divisi_id: e.target.value })}
                >
                  {divisiData.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>URL Foto Anggota</label>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="Contoh: /image/nama.jpg atau https://..."
                  value={formData.foto}
                  onChange={(e) => setFormData({ ...formData, foto: e.target.value })}
                  required
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Atau Upload Foto dari Komputer</label>
                <input
                  type="file"
                  accept="image/*"
                  className={styles.input}
                  onChange={handleImageFileChange}
                />
                {uploadingImage && (
                  <p style={{ color: "#38bdf8", fontSize: "0.85rem", marginTop: 4 }}>
                    ⏳ Meng-upload foto ke Supabase Storage Bucket &apos;images&apos;...
                  </p>
                )}
              </div>

              {formError && (
                <p style={{ color: "#f87171", fontSize: "0.85rem", marginBottom: 16 }}>
                  {formError}
                </p>
              )}

              <div className={styles.modalActions}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className={styles.outlineBtn}
                  style={{ flex: 1 }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingAnggota}
                  className={styles.primaryBtn}
                  style={{ flex: 1 }}
                >
                  {submittingAnggota ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL FORM ADD / EDIT DOKUMEN & JURNAL (FITUR UTAMA BARU) */}
      {/* ======================================================== */}
      {isBeritaModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={`${styles.modal} ${styles.modalScrollable}`}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingBerita ? "Edit Berita / Dokumen Jurnal" : "Tambah Dokumen Jurnal / Berita Baru"}
              </h3>
              <button onClick={() => setIsBeritaModalOpen(false)} className={styles.closeBtn}>
                ×
              </button>
            </div>

            <form onSubmit={handleBeritaSubmit}>
              {/* FIELD 1: JUDUL DOKUMEN / JURNAL */}
              <div className={styles.inputGroup}>
                <label className={styles.label}>Judul Dokumen / Jurnal / Berita *</label>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="Contoh: Jurnal Riset FPPI Vol. 1: Penerapan AI pada Pertanian"
                  value={beritaFormData.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBeritaFormData((prev) => ({
                      ...prev,
                      title: val,
                      slug: prev.slug || generateSlug(val),
                    }));
                  }}
                  required
                />
              </div>

              {/* FIELD 2: KATEGORI */}
              <div className={styles.inputGroup}>
                <label className={styles.label}>Kategori Dokumen / Publikasi *</label>
                <select
                  className={styles.select}
                  value={isCustomCategory ? "Lainnya" : beritaFormData.category}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "Lainnya") {
                      setIsCustomCategory(true);
                    } else {
                      setIsCustomCategory(false);
                      setBeritaFormData((prev) => ({ ...prev, category: val }));
                    }
                  }}
                >
                  <option value="Jurnal Ilmiah">📚 Jurnal Ilmiah</option>
                  <option value="Karya Tulis Ilmiah">📑 Karya Tulis Ilmiah</option>
                  <option value="Proposal PKM">💡 Proposal PKM</option>
                  <option value="Kompetisi">🏅 Kompetisi</option>
                  <option value="Kegiatan">🗓️ Kegiatan</option>
                  <option value="Prestasi">🏆 Prestasi</option>
                  <option value="Pengumuman">📢 Pengumuman</option>
                  <option value="Lainnya">✏️ Lainnya (Ketik Manual)</option>
                </select>
              </div>

              {isCustomCategory && (
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Nama Kategori Kustom</label>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="Contoh: Publikasi Internasional"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    required
                  />
                </div>
              )}

              {/* FIELD 3: UPLOAD DOKUMEN / JURNAL (FILE PDF / DOCX) */}
              <div className={styles.inputGroup} style={{ background: "rgba(56, 189, 248, 0.05)", padding: 14, borderRadius: 12, border: "1px solid rgba(56, 189, 248, 0.2)" }}>
                <label className={styles.label} style={{ color: "#38bdf8", display: "flex", alignItems: "center", gap: 6 }}>
                  📄 Upload File Dokumen Jurnal / PDF
                  <span style={{ fontSize: "0.75rem", color: "#94a3b8", fontWeight: "normal" }}>(Maks 35MB: PDF, DOC, DOCX)</span>
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf"
                  className={styles.input}
                  onChange={handleDocFileChange}
                />
                {uploadingDoc && (
                  <p style={{ color: "#38bdf8", fontSize: "0.85rem", marginTop: 6 }}>
                    ⏳ Mengunggah file dokumen jurnal ke Supabase Storage Bucket &apos;dokumen&apos;...
                  </p>
                )}

                {/* Display Current Document URL */}
                {beritaFormData.pdf_url ? (
                  <div className={styles.docPreviewBox}>
                    <div className={styles.docPreviewText}>
                      <span>📄</span>
                      <span>Dokumen Terpasang</span>
                      <a
                        href={beritaFormData.pdf_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.docPreviewLink}
                      >
                        [Buka / Unduh ↗]
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBeritaFormData((prev) => ({ ...prev, pdf_url: "" }))}
                      className={styles.docRemoveBtn}
                    >
                      Hapus Lampiran
                    </button>
                  </div>
                ) : (
                  <p style={{ color: "#94a3b8", fontSize: "0.78rem", marginTop: 6 }}>
                    💡 Catatan: Dokumen yang diunggah akan otomatis memiliki badge PDF dan dapat dibaca / diunduh oleh pengunjung di halaman Berita.
                  </p>
                )}

                <div style={{ marginTop: 10 }}>
                  <label className={styles.label} style={{ fontSize: "0.78rem", color: "#94a3b8" }}>
                    Atau Masukkan URL Dokumen Manual (Google Drive / Supabase):
                  </label>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="https://.../dokumen.pdf"
                    value={beritaFormData.pdf_url}
                    onChange={(e) => setBeritaFormData((prev) => ({ ...prev, pdf_url: e.target.value }))}
                  />
                </div>
              </div>

              {/* FIELD 4: TANGGAL & SLUG URL */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Tanggal Publikasi</label>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="Contoh: 25 November 2026"
                    value={beritaFormData.date}
                    onChange={(e) => setBeritaFormData((prev) => ({ ...prev, date: e.target.value }))}
                    required
                  />
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Slug URL Website</label>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="contoh-judul-jurnal"
                    value={beritaFormData.slug}
                    onChange={(e) => setBeritaFormData((prev) => ({ ...prev, slug: e.target.value }))}
                  />
                </div>
              </div>

              {/* FIELD 5: COVER / GAMBAR THUMBNAIL */}
              <div className={styles.inputGroup}>
                <label className={styles.label}>Cover / Gambar Thumbnail</label>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="https://... (URL Cover gambar)"
                  value={beritaFormData.image}
                  onChange={(e) => setBeritaFormData((prev) => ({ ...prev, image: e.target.value }))}
                />
                <div style={{ marginTop: 6 }}>
                  <input
                    type="file"
                    accept="image/*"
                    className={styles.input}
                    onChange={handleBeritaImageFileChange}
                  />
                  {uploadingBeritaImage && (
                    <p style={{ color: "#38bdf8", fontSize: "0.85rem", marginTop: 4 }}>
                      ⏳ Mengunggah foto sampul ke storage...
                    </p>
                  )}
                </div>
              </div>

              {/* Preview Cover */}
              {beritaFormData.image && (
                <div style={{ marginBottom: 16 }}>
                  <label className={styles.label}>Pratinjau Cover:</label>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={beritaFormData.image}
                    alt="Pratinjau"
                    style={{ width: "100%", maxHeight: 160, objectFit: "cover", borderRadius: 10, border: "1px solid rgba(255,255,255,0.15)" }}
                    onError={(e) => {
                      (e.target as HTMLElement).setAttribute("src", "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&q=70");
                    }}
                  />
                </div>
              )}

              {beritaFormError && (
                <p style={{ color: "#f87171", fontSize: "0.85rem", marginBottom: 16 }}>
                  {beritaFormError}
                </p>
              )}

              <div className={styles.modalActions}>
                <button
                  type="button"
                  onClick={() => setIsBeritaModalOpen(false)}
                  className={styles.outlineBtn}
                  style={{ flex: 1 }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={beritaSubmitting || uploadingDoc || uploadingBeritaImage}
                  className={styles.primaryBtn}
                  style={{ flex: 1 }}
                >
                  {beritaSubmitting ? "Menyimpan Dokumen..." : "Simpan & Publikasikan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL FORM ADD / EDIT PROGRAM & DOKUMENTASI EVENT */}
      {/* ======================================================== */}
      {isProgramModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={`${styles.modal} ${styles.modalScrollable}`}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingProgram ? "Edit Program & Dokumentasi Event" : "Tambah Program & Dokumentasi Baru"}
              </h3>
              <button onClick={() => setIsProgramModalOpen(false)} className={styles.closeBtn}>
                ×
              </button>
            </div>

            <form onSubmit={handleProgramSubmit}>
              <div className={styles.inputGroup}>
                <label className={styles.label}>Judul Program / Event *</label>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="Contoh: LKTIN FPPI 2025"
                  value={programFormData.judul}
                  onChange={(e) => {
                    const val = e.target.value;
                    setProgramFormData((prev) => ({
                      ...prev,
                      judul: val,
                      slug: prev.slug || generateSlug(val),
                    }));
                  }}
                  required
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Kategori</label>
                  <select
                    className={styles.select}
                    value={programFormData.kategori}
                    onChange={(e) => setProgramFormData((prev) => ({ ...prev, kategori: e.target.value }))}
                  >
                    <option value="Kompetisi">Kompetisi</option>
                    <option value="Pelatihan">Pelatihan</option>
                    <option value="Seminar">Seminar</option>
                    <option value="Diskusi">Diskusi</option>
                    <option value="Kegiatan">Kegiatan</option>
                    <option value="Internal">Internal</option>
                  </select>
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.label}>Status Event</label>
                  <select
                    className={styles.select}
                    value={programFormData.status}
                    onChange={(e) => setProgramFormData((prev) => ({ ...prev, status: e.target.value }))}
                  >
                    <option value="Selesai">Selesai</option>
                    <option value="Berjalan">Berjalan</option>
                    <option value="Rencana">Rencana</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Tanggal Pelaksanaan</label>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="Contoh: 10 Jan 2025 – 15 Mar 2025"
                    value={programFormData.tanggal}
                    onChange={(e) => setProgramFormData((prev) => ({ ...prev, tanggal: e.target.value }))}
                    required
                  />
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Slug URL</label>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="contoh-event-fppi"
                    value={programFormData.slug}
                    onChange={(e) => setProgramFormData((prev) => ({ ...prev, slug: e.target.value }))}
                  />
                </div>
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Deskripsi Singkat Event</label>
                <textarea
                  className={styles.input}
                  rows={3}
                  placeholder="Jelaskan kegiatan atau dokumentasi event ini..."
                  value={programFormData.deskripsi}
                  onChange={(e) => setProgramFormData((prev) => ({ ...prev, deskripsi: e.target.value }))}
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Cover Utama Event (URL atau Upload)</label>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="https://..."
                  value={programFormData.image}
                  onChange={(e) => setProgramFormData((prev) => ({ ...prev, image: e.target.value }))}
                />
                <div style={{ marginTop: 6 }}>
                  <input
                    type="file"
                    accept="image/*"
                    className={styles.input}
                    onChange={handleProgramCoverChange}
                  />
                  {uploadingProgramCover && (
                    <p style={{ color: "#38bdf8", fontSize: "0.85rem", marginTop: 4 }}>
                      ⏳ Mengunggah cover event...
                    </p>
                  )}
                </div>
              </div>

              {/* UPLOAD GALERI DOKUMENTASI MULTIPLE FOTO */}
              <div
                className={styles.inputGroup}
                style={{
                  background: "rgba(56, 189, 248, 0.05)",
                  padding: 14,
                  borderRadius: 12,
                  border: "1px solid rgba(56, 189, 248, 0.2)",
                }}
              >
                <label className={styles.label} style={{ color: "#38bdf8" }}>
                  📸 Foto Dokumentasi Event (Bisa pilih banyak foto sekaligus)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className={styles.input}
                  onChange={handleProgramGaleriUpload}
                />
                {uploadingProgramGaleri && (
                  <p style={{ color: "#38bdf8", fontSize: "0.85rem", marginTop: 6 }}>
                    ⏳ Mengunggah foto dokumentasi ke bucket &apos;images&apos;...
                  </p>
                )}

                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="Atau tempel URL foto dokumentasi..."
                    value={manualGaleriUrl}
                    onChange={(e) => setManualGaleriUrl(e.target.value)}
                  />
                  <button
                    type="button"
                    className={styles.outlineBtn}
                    onClick={() => {
                      const trimmed = manualGaleriUrl.trim();
                      if (!trimmed) return;
                      if (!isValidUrl(trimmed)) {
                        setProgramFormError("URL foto dokumentasi tidak valid.");
                        return;
                      }
                      setProgramFormData((prev) => ({
                        ...prev,
                        galeri: [...prev.galeri, trimmed],
                      }));
                      setManualGaleriUrl("");
                    }}
                  >
                    + Tambah
                  </button>
                </div>

                {programFormData.galeri.length > 0 && (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(90px, 1fr))",
                      gap: 8,
                      marginTop: 12,
                    }}
                  >
                    {programFormData.galeri.map((fotoUrl, i) => (
                      <div key={i} style={{ position: "relative" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={fotoUrl}
                          alt={`Dokumentasi ${i + 1}`}
                          style={{
                            width: "100%",
                            height: 68,
                            objectFit: "cover",
                            borderRadius: 8,
                            border: "1px solid rgba(255,255,255,0.15)",
                          }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setProgramFormData((prev) => ({
                              ...prev,
                              galeri: prev.galeri.filter((_, idx) => idx !== i),
                            }))
                          }
                          title="Hapus foto ini"
                          style={{
                            position: "absolute",
                            top: 4,
                            right: 4,
                            background: "rgba(239, 68, 68, 0.9)",
                            color: "#fff",
                            border: "none",
                            borderRadius: "50%",
                            width: 20,
                            height: 20,
                            fontSize: 12,
                            cursor: "pointer",
                            lineHeight: "20px",
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>
                  Tim Pelaksana (Opsional — 1 baris per orang: Nama | Peran)
                </label>
                <textarea
                  className={styles.input}
                  rows={3}
                  placeholder={"Budi | Penanggung Jawab\nSiti | Dokumentasi"}
                  value={programFormData.timText}
                  onChange={(e) => setProgramFormData((prev) => ({ ...prev, timText: e.target.value }))}
                />
              </div>

              {programFormError && (
                <p style={{ color: "#f87171", fontSize: "0.85rem", marginBottom: 16 }}>
                  {programFormError}
                </p>
              )}

              <div className={styles.modalActions}>
                <button
                  type="button"
                  onClick={() => setIsProgramModalOpen(false)}
                  className={styles.outlineBtn}
                  style={{ flex: 1 }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={programSubmitting || uploadingProgramCover || uploadingProgramGaleri}
                  className={styles.primaryBtn}
                  style={{ flex: 1 }}
                >
                  {programSubmitting ? "Menyimpan..." : "Simpan Program"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div
          style={{
            position: "fixed",
            bottom: 24,
            right: 24,
            background: "linear-gradient(135deg, #0284c7, #2563eb)",
            color: "#fff",
            padding: "12px 20px",
            borderRadius: "12px",
            boxShadow: "0 10px 30px rgba(0, 0, 0, 0.45)",
            border: "1px solid rgba(255, 255, 255, 0.2)",
            fontSize: "0.9rem",
            fontWeight: 600,
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span>✅</span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
