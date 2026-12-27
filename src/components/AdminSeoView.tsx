import React, { useCallback, useEffect, useState } from 'react';
import {
  Globe,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Search,
  ExternalLink,
  Image as ImageIcon
} from 'lucide-react';

export interface SeoSettingsPayload {
  siteTitle: string;
  metaDescription: string;
  metaKeywords: string;
  ogImageUrl: string;
  canonicalUrl: string;
  googleSiteVerification: string;
  allowIndexing: boolean;
  updatedAt?: string;
}

interface AdminSeoViewProps {
  adminToken: string;
}

const DEFAULT_SEO_FORM: SeoSettingsPayload = {
  siteTitle: 'GeckoHub.Id - Your Gecko World, All in One Place',
  metaDescription:
    'GeckoHub.Id - Your Gecko World, All in One Place. Platform marketplace jual beli dan lelang gecko terlengkap di Indonesia dengan garansi DOA.',
  metaKeywords:
    'jual beli gecko, lelang gecko indonesia, leopard gecko, crested gecko, african fat tail, tokay gecko, morph calculator, geckohub',
  ogImageUrl: 'https://geckohubid.com/assets/images/hero_gecko_showcase_1792890533014.jpg',
  canonicalUrl: 'https://geckohubid.com/',
  googleSiteVerification: '',
  allowIndexing: true
};

export const AdminSeoView: React.FC<AdminSeoViewProps> = ({ adminToken }) => {
  const [form, setForm] = useState<SeoSettingsPayload>(DEFAULT_SEO_FORM);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/seo-settings?_ts=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.success || !data.settings) {
        setErrorMsg(data?.error || 'Gagal memuat pengaturan SEO.');
        return;
      }
      setForm({
        ...DEFAULT_SEO_FORM,
        ...data.settings
      });
    } catch {
      setErrorMsg('Gagal menghubungi server untuk memuat pengaturan SEO.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || isSaving) return;
    setIsSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/admin/seo-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data?.error || 'Gagal menyimpan pengaturan SEO.');
        return;
      }
      setForm({
        ...DEFAULT_SEO_FORM,
        ...(data.settings || {})
      });
      if (data.settings?.siteTitle) {
        document.title = data.settings.siteTitle;
      }
      setSuccessMsg('Pengaturan SEO berhasil disimpan dan langsung aktif untuk Google & preview sosial media.');
    } catch {
      setErrorMsg('Gagal terhubung ke server saat menyimpan pengaturan SEO.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDefault = () => {
    setForm(DEFAULT_SEO_FORM);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
              Pengaturan SEO &amp; Pratinjau Google
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Mengatur meta tag HTML server (<code className="text-neutral-200">title</code>, <code className="text-neutral-200">description</code>, Open Graph, dan <code className="text-neutral-200">robots.txt</code>) tanpa perlu edit kode.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-750 text-emerald-300 text-xs font-bold flex items-center gap-1.5"
          >
            <span>sitemap.xml</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="/robots.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-750 text-neutral-200 text-xs font-bold flex items-center gap-1.5"
          >
            <span>robots.txt</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-800/70 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-800/70 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Live Google Search Snippet Preview */}
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
          <Search className="w-3.5 h-3.5 text-emerald-400" />
          <span>Simulasi Tampilan di Google Search</span>
        </div>
        <div className="p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800/80 space-y-1">
          <p className="text-[11px] text-emerald-400 font-mono truncate">
            {form.canonicalUrl || 'https://geckohubid.com/'}
          </p>
          <p className="text-sm sm:text-base font-bold text-sky-400 leading-snug">
            {form.siteTitle || DEFAULT_SEO_FORM.siteTitle}
          </p>
          <p className="text-xs text-neutral-300 leading-relaxed line-clamp-2">
            {form.metaDescription || DEFAULT_SEO_FORM.metaDescription}
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSave} className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-neutral-200">Judul Situs (Title Tag) *</label>
              <span className={`text-[11px] font-mono ${form.siteTitle.length > 65 ? 'text-amber-400' : 'text-neutral-400'}`}>
                {form.siteTitle.length} / 60-65 karakter ideal
              </span>
            </div>
            <input
              type="text"
              required
              maxLength={120}
              disabled={isLoading}
              value={form.siteTitle}
              onChange={(e) => setForm((p) => ({ ...p, siteTitle: e.target.value }))}
              className="w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-750 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="md:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-neutral-200">Meta Description *</label>
              <span className={`text-[11px] font-mono ${form.metaDescription.length > 160 ? 'text-amber-400' : 'text-neutral-400'}`}>
                {form.metaDescription.length} / 160 karakter ideal
              </span>
            </div>
            <textarea
              rows={3}
              required
              maxLength={320}
              disabled={isLoading}
              value={form.metaDescription}
              onChange={(e) => setForm((p) => ({ ...p, metaDescription: e.target.value }))}
              className="w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-750 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-neutral-200 mb-1">
              Meta Keywords (pisahkan dengan koma)
            </label>
            <input
              type="text"
              maxLength={400}
              disabled={isLoading}
              value={form.metaKeywords}
              onChange={(e) => setForm((p) => ({ ...p, metaKeywords: e.target.value }))}
              className="w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-750 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-200 mb-1">
              Canonical URL (Domain Utama)
            </label>
            <input
              type="url"
              maxLength={300}
              disabled={isLoading}
              value={form.canonicalUrl}
              onChange={(e) => setForm((p) => ({ ...p, canonicalUrl: e.target.value }))}
              placeholder="https://geckohubid.com/"
              className="w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-750 rounded-xl text-xs sm:text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-200 mb-1">
              Kode Verifikasi Google Search Console (opsional)
            </label>
            <input
              type="text"
              maxLength={128}
              disabled={isLoading}
              value={form.googleSiteVerification}
              onChange={(e) => setForm((p) => ({ ...p, googleSiteVerification: e.target.value }))}
              placeholder="Contoh: AbCdEf123456_verifikasi_google"
              className="w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-750 rounded-xl text-xs sm:text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-neutral-200 mb-1 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
              <span>URL Gambar Share Sosial Media (OG Image)</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-3 items-start">
              <input
                type="text"
                maxLength={500}
                disabled={isLoading}
                value={form.ogImageUrl}
                onChange={(e) => setForm((p) => ({ ...p, ogImageUrl: e.target.value }))}
                placeholder="https://geckohubid.com/assets/images/hero_gecko_showcase_1792890533014.jpg"
                className="flex-1 w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-750 rounded-xl text-xs sm:text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
              />
              {form.ogImageUrl && (
                <img
                  src={form.ogImageUrl}
                  alt="Preview OG Image"
                  className="w-24 h-14 rounded-lg object-cover border border-neutral-750 bg-neutral-900 shrink-0"
                />
              )}
            </div>
          </div>
        </div>

        <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800 cursor-pointer">
          <input
            type="checkbox"
            checked={form.allowIndexing}
            onChange={(e) => setForm((p) => ({ ...p, allowIndexing: e.target.checked }))}
            className="mt-0.5 accent-emerald-500"
          />
          <div className="text-xs">
            <p className="font-bold text-white">Izinkan Mesin Pencari (Google / Bing) Mengindeks Situs</p>
            <p className="text-neutral-400 mt-0.5">
              Aktif = <code className="text-emerald-300">index, follow</code>. Matikan sementara jika situs masih tahap uji coba privat (<code className="text-rose-300">noindex</code>).
            </p>
          </div>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
          <button
            type="button"
            onClick={handleResetDefault}
            disabled={isSaving || isLoading}
            className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-750 text-neutral-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Isi Default</span>
          </button>

          <button
            type="submit"
            disabled={isSaving || isLoading}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-neutral-950 text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Menyimpan...' : 'Simpan Pengaturan SEO'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
