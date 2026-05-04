"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus, Search, User2, ChevronRight, X } from "lucide-react";
import { patientsAPI } from "@/lib/api";

const inputStyle: React.CSSProperties = {
  width: "100%", padding: "9px 12px", borderRadius: 7,
  border: "1px solid var(--border)", fontSize: 13.5,
  color: "var(--text-primary)", background: "var(--bg-primary)",
  outline: "none", fontFamily: "inherit", transition: "border-color 0.15s",
};

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: "block", fontSize: 12.5, fontWeight: 500, color: "var(--text-secondary)", marginBottom: 5 }}>{label}</label>
      {children}
    </div>
  );
}

export default function PatientsPage() {
  const router = useRouter();
  const [patients, setPatients] = useState<any[]>([]);
  const [search, setSearch]     = useState("");
  const [showAdd, setShowAdd]   = useState(false);
  const [form, setForm] = useState({ name: "", dob: "", gender: "Male", diabetes_type: "Type 2", contact: "", notes: "" });
  const [saving, setSaving] = useState(false);

  const load = () => patientsAPI.list().then(r => setPatients(r.data)).catch(() => {});
  useEffect(() => { load(); }, []);

  const filtered = patients.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await patientsAPI.create(form);
      toast.success("Patient added!");
      setShowAdd(false);
      setForm({ name: "", dob: "", gender: "Male", diabetes_type: "Type 2", contact: "", notes: "" });
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Failed to add patient");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 800, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 22 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>Patients</h1>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 3 }}>{patients.length} patient{patients.length !== 1 ? "s" : ""} registered</p>
        </div>
        <button onClick={() => setShowAdd(true)} style={{
          display: "flex", alignItems: "center", gap: 6,
          background: "var(--brand)", color: "white",
          padding: "9px 16px", borderRadius: 8, border: "none",
          fontSize: 13.5, fontWeight: 500, cursor: "pointer",
        }}>
          <Plus size={15} /> Add Patient
        </button>
      </div>

      {/* Search */}
      <div style={{ position: "relative", marginBottom: 16 }}>
        <Search size={15} color="var(--text-muted)" style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }} />
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search patients by name…"
          style={{ ...inputStyle, paddingLeft: 36, background: "white" }}
          onFocus={e => (e.target.style.borderColor = "var(--brand)")}
          onBlur={e => (e.target.style.borderColor = "var(--border)")}
        />
      </div>

      {/* Patient list */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {filtered.length === 0 && (
          <div style={{ background: "white", border: "1px solid var(--border)", borderRadius: 12, padding: "40px 20px", textAlign: "center", color: "var(--text-muted)", fontSize: 13.5 }}>
            {search ? "No patients found matching your search." : "No patients yet. Click 'Add Patient' to get started."}
          </div>
        )}
        {filtered.map(p => (
          <div key={p.id} onClick={() => router.push(`/doctor/patients/${p.id}`)} style={{
            background: "white", border: "1px solid var(--border)", borderRadius: 10,
            padding: "14px 16px", display: "flex", alignItems: "center", gap: 12,
            cursor: "pointer", transition: "border-color 0.15s, box-shadow 0.15s",
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border-hover)"; (e.currentTarget as HTMLElement).style.boxShadow = "0 1px 6px rgba(0,0,0,0.05)"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"; (e.currentTarget as HTMLElement).style.boxShadow = "none"; }}>
            <div style={{ width: 38, height: 38, background: "#eff6ff", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <User2 size={17} color="#2563eb" />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>{p.name}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2, display: "flex", gap: 10 }}>
                {p.dob && <span>DOB: {p.dob}</span>}
                {p.diabetes_type && <span>• {p.diabetes_type}</span>}
                {p.contact && <span>• {p.contact}</span>}
              </div>
            </div>
            <ChevronRight size={16} color="var(--text-muted)" />
          </div>
        ))}
      </div>

      {/* Add Patient Modal */}
      {showAdd && (
        <div style={{ position: "fixed", inset: 0, zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "rgba(15,22,35,0.4)", backdropFilter: "blur(4px)" }}>
          <div style={{ background: "white", borderRadius: 14, padding: "24px", width: "100%", maxWidth: 480, boxShadow: "0 20px 60px rgba(0,0,0,0.15)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>Add New Patient</h2>
              <button onClick={() => setShowAdd(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex" }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAdd} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <FormField label="Full Name *">
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Ramesh Kumar"
                  style={inputStyle}
                  onFocus={e => (e.target.style.borderColor = "var(--brand)")}
                  onBlur={e => (e.target.style.borderColor = "var(--border)")} />
              </FormField>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <FormField label="Date of Birth">
                  <input type="date" value={form.dob} onChange={e => setForm({ ...form, dob: e.target.value })}
                    style={inputStyle}
                    onFocus={e => (e.target.style.borderColor = "var(--brand)")}
                    onBlur={e => (e.target.style.borderColor = "var(--border)")} />
                </FormField>
                <FormField label="Gender">
                  <select value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })} style={inputStyle}>
                    {["Male", "Female", "Other"].map(g => <option key={g}>{g}</option>)}
                  </select>
                </FormField>
                <FormField label="Diabetes Type">
                  <select value={form.diabetes_type} onChange={e => setForm({ ...form, diabetes_type: e.target.value })} style={inputStyle}>
                    {["Type 1", "Type 2", "Gestational", "Other"].map(t => <option key={t}>{t}</option>)}
                  </select>
                </FormField>
                <FormField label="Contact">
                  <input value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })}
                    placeholder="+91 98765 43210"
                    style={inputStyle}
                    onFocus={e => (e.target.style.borderColor = "var(--brand)")}
                    onBlur={e => (e.target.style.borderColor = "var(--border)")} />
                </FormField>
              </div>
              <FormField label="Notes">
                <textarea rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
                  placeholder="Any additional notes…"
                  style={{ ...inputStyle, resize: "none" }}
                  onFocus={e => (e.target.style.borderColor = "var(--brand)")}
                  onBlur={e => (e.target.style.borderColor = "var(--border)")} />
              </FormField>
              <div style={{ display: "flex", gap: 10, paddingTop: 4 }}>
                <button type="button" onClick={() => setShowAdd(false)} style={{
                  flex: 1, padding: "9px", borderRadius: 8, border: "1px solid var(--border)",
                  background: "white", color: "var(--text-secondary)", fontWeight: 500, fontSize: 13.5, cursor: "pointer",
                }}>Cancel</button>
                <button type="submit" disabled={saving} style={{
                  flex: 1, padding: "9px", borderRadius: 8, border: "none",
                  background: saving ? "#93c5fd" : "var(--brand)",
                  color: "white", fontWeight: 600, fontSize: 13.5,
                  cursor: saving ? "not-allowed" : "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  {saving ? <div style={{ width: 15, height: 15, border: "2px solid rgba(255,255,255,0.5)", borderTopColor: "white", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} /> : "Add Patient"}
                </button>
              </div>
            </form>
          </div>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )}
    </div>
  );
}
