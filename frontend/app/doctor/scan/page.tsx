"use client";
import { useCallback, useState, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import toast from "react-hot-toast";
import { Upload, CloudUpload, CheckCircle2, AlertTriangle, Download } from "lucide-react";
import { patientsAPI, scansAPI, reportsAPI } from "@/lib/api";

const STAGE_CONFIG: Record<number, { color: string; bg: string; border: string; icon: any; label: string }> = {
  0: { color: "#15803d", bg: "#f0fdf4", border: "#bbf7d0", icon: CheckCircle2,  label: "No DR" },
  1: { color: "#a16207", bg: "#fefce8", border: "#fde68a", icon: AlertTriangle, label: "Mild DR" },
  2: { color: "#c2410c", bg: "#fff7ed", border: "#fed7aa", icon: AlertTriangle, label: "Moderate DR" },
  3: { color: "#b91c1c", bg: "#fef2f2", border: "#fecaca", icon: AlertTriangle, label: "Severe DR" },
  4: { color: "#7f1d1d", bg: "#fef2f2", border: "#fecaca", icon: AlertTriangle, label: "Proliferative DR" },
};

export default function ScanPage() {
  const [patients, setPatients]   = useState<any[]>([]);
  const [patientId, setPatientId] = useState<string>("");
  const [notes, setNotes]         = useState("");
  const [preview, setPreview]     = useState<string | null>(null);
  const [file, setFile]           = useState<File | null>(null);
  const [loading, setLoading]     = useState(false);
  const [result, setResult]       = useState<any | null>(null);

  useEffect(() => {
    patientsAPI.list().then(r => setPatients(r.data)).catch(() => {});
  }, []);

  const onDrop = useCallback((accepted: File[]) => {
    if (!accepted[0]) return;
    setFile(accepted[0]);
    setPreview(URL.createObjectURL(accepted[0]));
    setResult(null);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [".png", ".jpg", ".jpeg"] },
    maxFiles: 1,
  });

  const handleAnalyze = async () => {
    if (!file)      { toast.error("Please upload a retinal image"); return; }
    if (!patientId) { toast.error("Please select a patient"); return; }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("patient_id", patientId);
      fd.append("notes", notes);
      const { data } = await scansAPI.upload(fd);
      setResult(data);
      toast.success("Analysis complete!");
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Analysis failed");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    try {
      const toastId = toast.loading("Generating PDF…");
      const res = await reportsAPI.download(result.scan_id);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `RS-${String(result.scan_id).padStart(5, "0")}-report.pdf`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.dismiss(toastId);
      toast.success("Download started!");
    } catch {
      toast.error("Failed to download report");
    }
  };

  const cfg = result ? STAGE_CONFIG[result.stage] : null;

  return (
    <div style={{ maxWidth: 900, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>Upload Retinal Scan</h1>
        <p style={{ fontSize: 13.5, color: "var(--text-secondary)", marginTop: 4 }}>Upload a fundus image to get an AI-powered diagnosis</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }} className="lg:grid-cols-2 grid-cols-1">
        {/* Left — Upload form */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Patient select */}
          <div style={{ background: "white", border: "1px solid var(--border)", borderRadius: 12, padding: "16px 18px" }}>
            <label style={{ display: "block", fontSize: 12.5, fontWeight: 500, color: "var(--text-secondary)", marginBottom: 7 }}>Select Patient *</label>
            <select value={patientId} onChange={e => setPatientId(e.target.value)} style={{
              width: "100%", padding: "9px 12px", borderRadius: 7,
              border: "1px solid var(--border)", fontSize: 13.5,
              color: "var(--text-primary)", background: "var(--bg-primary)",
              outline: "none", appearance: "auto",
            }}
            onFocus={e => (e.target.style.borderColor = "var(--brand)")}
            onBlur={e => (e.target.style.borderColor = "var(--border)")}>
              <option value="">— Choose a patient —</option>
              {patients.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          {/* Dropzone */}
          <div {...getRootProps()} style={{
            border: `2px dashed ${isDragActive ? "var(--brand)" : preview ? "#bbf7d0" : "var(--border)"}`,
            background: isDragActive ? "#eff6ff" : preview ? "#f0fdf4" : "white",
            borderRadius: 12, padding: preview ? "14px" : "32px 20px",
            textAlign: "center", cursor: "pointer", transition: "all 0.2s ease",
          }}>
            <input {...getInputProps()} />
            {preview ? (
              <img src={preview} alt="preview" style={{ maxHeight: 200, margin: "0 auto", borderRadius: 7, display: "block", objectFit: "contain" }} />
            ) : (
              <>
                <div style={{ width: 40, height: 40, background: "var(--bg-primary)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 10px" }}>
                  <CloudUpload size={18} color="var(--text-muted)" />
                </div>
                <p style={{ fontSize: 13.5, fontWeight: 500, color: "var(--text-primary)", margin: "0 0 3px" }}>Drop fundus image here</p>
                <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>PNG, JPG — max 10MB</p>
              </>
            )}
          </div>

          {/* Notes */}
          <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
            placeholder="Clinical notes (optional)…"
            style={{
              width: "100%", padding: "10px 14px", borderRadius: 9,
              border: "1px solid var(--border)", fontSize: 13.5,
              color: "var(--text-primary)", background: "white",
              resize: "none", outline: "none", fontFamily: "inherit",
              transition: "border-color 0.15s",
            }}
            onFocus={e => (e.target.style.borderColor = "var(--brand)")}
            onBlur={e => (e.target.style.borderColor = "var(--border)")}
          />

          <button onClick={handleAnalyze} disabled={loading || !file || !patientId} style={{
            padding: "11px 16px", borderRadius: 9,
            background: loading || !file || !patientId ? "#e5e7eb" : "var(--brand)",
            color: loading || !file || !patientId ? "var(--text-muted)" : "white",
            fontWeight: 600, fontSize: 14, border: "none",
            cursor: loading || !file || !patientId ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            transition: "background 0.15s",
          }}>
            {loading ? (
              <><div style={{ width: 15, height: 15, border: "2px solid rgba(255,255,255,0.5)", borderTopColor: "white", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} /> Analyzing…</>
            ) : <><Upload size={15} /> Analyze Scan</>}
          </button>
        </div>

        {/* Right — Result */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {!result && (
            <div style={{ background: "white", border: "1px solid var(--border)", borderRadius: 12, padding: "40px 20px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, textAlign: "center" }}>
              <div style={{ width: 48, height: 48, background: "var(--bg-primary)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 10 }}>
                <Upload size={20} color="var(--text-muted)" />
              </div>
              <p style={{ fontSize: 13.5, color: "var(--text-secondary)", margin: 0 }}>Upload a scan to see the AI diagnosis here</p>
            </div>
          )}

          {result && cfg && (
            <>
              {/* Stage card */}
              <div style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: 12, padding: "18px 20px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                  <cfg.icon size={20} color={cfg.color} />
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: cfg.color }}>{result.label}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Stage {result.stage}</div>
                  </div>
                </div>
                <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "0 0 12px", lineHeight: 1.6 }}>{result.description}</p>
              </div>



              {/* Heatmap */}
              {result.heatmap_url && (
                <div style={{ background: "white", border: "1px solid var(--border)", borderRadius: 12, padding: "16px 18px" }}>
                  <p style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-secondary)", margin: "0 0 8px", textTransform: "uppercase", letterSpacing: "0.05em" }}>Grad-CAM Heatmap</p>
                  <img src={`${process.env.NEXT_PUBLIC_API_URL}${result.heatmap_url}`} alt="Grad-CAM" style={{ borderRadius: 8, width: "100%" }} />
                </div>
              )}

              {/* Download */}
              <button onClick={handleDownload} style={{
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                padding: "10px 16px", borderRadius: 8,
                background: "white", border: "1px solid var(--border)",
                color: "var(--text-primary)", fontWeight: 500, fontSize: 13.5,
                cursor: "pointer", transition: "border-color 0.15s, box-shadow 0.15s",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border-hover)"; (e.currentTarget as HTMLElement).style.boxShadow = "0 1px 6px rgba(0,0,0,0.06)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"; (e.currentTarget as HTMLElement).style.boxShadow = "none"; }}>
                <Download size={15} /> Download PDF Report
              </button>
            </>
          )}
        </div>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
