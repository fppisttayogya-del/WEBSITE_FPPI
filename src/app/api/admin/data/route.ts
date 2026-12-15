import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifyAdminRequest } from "@/lib/adminSession";
import { beritaData, divisiData, programData } from "@/lib/config";

function getServerSupabase() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseUrl = rawUrl.replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
  const serverKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";

  if (!supabaseUrl || !serverKey) {
    throw new Error("Supabase belum terkonfigurasi di environment server.");
  }
  return createClient(supabaseUrl, serverKey);
}

export async function POST(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { error: "Sesi admin tidak valid atau sudah berakhir. Silakan login ulang." },
      { status: 401 }
    );
  }

  let body: { action?: string; id?: string | number; payload?: any };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const { action, id, payload } = body;
  if (!action || typeof action !== "string") {
    return NextResponse.json({ error: "Action wajib diisi." }, { status: 400 });
  }

  try {
    const sb = getServerSupabase();

    switch (action) {
      // ===== BERITA =====
      case "createBerita": {
        let { data, error } = await sb.from("berita").insert([payload]).select();
        if (error && error.code === "23505" && payload?.slug) {
          const uniqueSlug = `${payload.slug}-${Date.now().toString(36).slice(-4)}`;
          const retry = await sb
            .from("berita")
            .insert([{ ...payload, slug: uniqueSlug }])
            .select();
          data = retry.data;
          error = retry.error;
        }
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data });
      }
      case "updateBerita": {
        const { data, error } = await sb.from("berita").update(payload).eq("id", id).select();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data });
      }
      case "deleteBerita": {
        const { data, error } = await sb.from("berita").delete().eq("id", id).select("id");
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        if (!data || data.length === 0) {
          return NextResponse.json(
            { error: "Data gagal dihapus. Pastikan SUPABASE_SERVICE_ROLE_KEY sudah diisi di .env.local jika RLS aktif." },
            { status: 403 }
          );
        }
        return NextResponse.json({ data });
      }
      case "seedBerita": {
        const items = beritaData.map((b) => ({
          judul: b.title,
          kategori: b.category,
          tanggal: b.date,
          image: b.image,
          slug: b.slug,
          pdf_url: b.pdfUrl || null,
        }));
        const { data, error } = await sb.from("berita").insert(items).select();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data });
      }

      // ===== ANGGOTA =====
      case "createAnggota": {
        const { data, error } = await sb.from("anggota").insert([payload]).select();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data });
      }
      case "updateAnggota": {
        const { data, error } = await sb.from("anggota").update(payload).eq("id", id).select();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data });
      }
      case "deleteAnggota": {
        const { data, error } = await sb.from("anggota").delete().eq("id", id).select("id");
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        if (!data || data.length === 0) {
          return NextResponse.json(
            { error: "Data gagal dihapus. Pastikan SUPABASE_SERVICE_ROLE_KEY sudah diisi di .env.local jika RLS aktif." },
            { status: 403 }
          );
        }
        return NextResponse.json({ data });
      }
      case "seedAnggota": {
        const items = divisiData.flatMap((div) =>
          div.anggota.map((a) => ({
            divisi_id: div.id,
            nama: a.nama,
            jabatan: a.jabatan,
            foto: a.foto,
          }))
        );
        const { data, error } = await sb.from("anggota").insert(items).select();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data });
      }

      // ===== PROGRAM =====
      case "createProgram": {
        let { data, error } = await sb.from("program").insert([payload]).select();
        if (error && error.code === "23505" && payload?.slug) {
          const uniqueSlug = `${payload.slug}-${Date.now().toString(36).slice(-4)}`;
          const retry = await sb
            .from("program")
            .insert([{ ...payload, slug: uniqueSlug }])
            .select();
          data = retry.data;
          error = retry.error;
        }
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data });
      }
      case "updateProgram": {
        const { data, error } = await sb.from("program").update(payload).eq("id", id).select();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data });
      }
      case "deleteProgram": {
        const { data, error } = await sb.from("program").delete().eq("id", id).select("id");
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        if (!data || data.length === 0) {
          return NextResponse.json(
            { error: "Data gagal dihapus. Pastikan SUPABASE_SERVICE_ROLE_KEY sudah diisi di .env.local jika RLS aktif." },
            { status: 403 }
          );
        }
        return NextResponse.json({ data });
      }
      case "seedProgram": {
        const items = programData.map((p) => ({
          slug: p.slug,
          judul: p.judul,
          kategori: p.kategori,
          status: p.status,
          tanggal: p.tanggal,
          deskripsi: p.deskripsi,
          image: p.image,
          galeri: [],
          tim_pelaksana: p.timPelaksana || [],
        }));
        const { data, error } = await sb.from("program").insert(items).select();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data });
      }

      // ===== SITE SETTINGS =====
      case "saveSiteSettings": {
        const { data, error } = await sb
          .from("site_settings")
          .upsert(
            {
              id: "main",
              data: payload,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "id" }
          )
          .select();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ data });
      }

      default:
        return NextResponse.json({ error: `Action '${action}' tidak dikenali.` }, { status: 400 });
    }
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Kesalahan internal server." },
      { status: 500 }
    );
  }
}
