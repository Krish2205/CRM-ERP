import { useEffect, useState } from "react";
import { Building2, Save } from "lucide-react";
import api from "@/shared/api/httpClient.js";
import { showError, showMessage } from "@/shared/lib/errors.js";

const API = "/api";

export default function CompanyProfilesManagerPage() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [form, setForm] = useState({
    name: "",
    address: "",
    phone: "",
    email: "",
    website: "",
    logoUrl: "",
  });

  const loadProfile = async () => {
    setLoading(true);
    try {
      const res = await api.get(`${API}/company-profile`);
      setForm({
        name: res.data?.name || "",
        address: res.data?.address || "",
        phone: res.data?.phone || "",
        email: res.data?.email || "",
        website: res.data?.website || "",
        logoUrl: res.data?.logoUrl || "",
      });
    } catch (err) {
      showError(err, "Unable to load company profile");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async () => {
    if (!form.name.trim()) {
      showMessage("Company name is required");
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form };
      if (payload.logoUrl) {
        try {
          const parsed = new URL(payload.logoUrl, window.location.origin);
          if (parsed.pathname.startsWith("/uploads/company-logos/")) {
            payload.logoUrl = parsed.pathname;
          }
        } catch {
          // Keep existing value if URL parsing fails.
        }
      }
      await api.put(`${API}/company-profile`, payload);
      showMessage("Company profile updated");
      await loadProfile();
    } catch (err) {
      showError(err, "Unable to save company profile");
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!["image/png", "image/jpeg", "image/jpg"].includes(file.type)) {
      showMessage("Please upload a PNG or JPEG logo.");
      return;
    }

    const maxSizeBytes = 2 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      showMessage("Logo file is too large. Please keep it under 2 MB.");
      return;
    }

    setUploadingLogo(true);
    try {
      const payload = new FormData();
      payload.append("logo", file);
      const res = await api.post(`${API}/company-profile/logo`, payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const uploadedLogoUrl = res.data?.logoUrl || "";
      setForm((prev) => ({ ...prev, logoUrl: uploadedLogoUrl }));
      showMessage("Logo uploaded and stored successfully.");
    } catch (err) {
      showError(err, "Unable to upload logo");
    } finally {
      setUploadingLogo(false);
      event.target.value = "";
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
          <Building2 size={20} />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900">Company Profile</h3>
          <p className="text-sm text-slate-500">Used globally across quotation and invoice screens/PDFs.</p>
        </div>
      </div>

      {loading && <p className="text-sm text-slate-500">Loading company details...</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input label="Company Name" required value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
        <Input label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
        <Input label="Email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
        <Input label="Website" value={form.website} onChange={(v) => setForm({ ...form, website: v })} placeholder="www.example.com" />
      </div>

      <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50">
        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">Upload Logo</label>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={handleLogoUpload}
            disabled={uploadingLogo}
            className="block text-sm text-slate-600 file:mr-3 file:px-3 file:py-1.5 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
          />
          {uploadingLogo && <span className="text-xs text-slate-500">Uploading logo...</span>}
          {form.logoUrl && (
            <button
              type="button"
              onClick={() => setForm({ ...form, logoUrl: "" })}
              className="px-3 py-1.5 text-xs font-semibold text-rose-600 border border-rose-200 rounded-md hover:bg-rose-50"
            >
              Remove Logo
            </button>
          )}
        </div>
        {form.logoUrl && (
          <div className="mt-3">
            <img src={form.logoUrl} alt="Company logo preview" className="h-16 w-16 object-cover rounded-md border border-slate-200 bg-white" />
          </div>
        )}
      </div>

      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">Address</label>
        <textarea
          rows={3}
          value={form.address}
          onChange={(e) => setForm({ ...form, address: e.target.value })}
          className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          placeholder="Full company address"
        />
      </div>

      <div className="pt-2 flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50"
        >
          <Save size={15} />
          Save Company Profile
        </button>
      </div>
    </div>
  );
}

function Input({ label, value, onChange, placeholder, required = false }) {
  return (
    <div>
      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
        {label}{required && " *"}
      </label>
      <input
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-10 border border-slate-300 rounded-lg px-3 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
      />
    </div>
  );
}
