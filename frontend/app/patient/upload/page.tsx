"use client";
import { useCallback, useState, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import toast from "react-hot-toast";
import { CloudUpload, CheckCircle2, AlertTriangle, Download, MessageCircle, ImageIcon } from "lucide-react";
import { scansAPI, reportsAPI, patientsAPI } from "@/lib/api";
import Link from "next/link";

const STAGE_INFO: Record<number, { color: string; bg: string; border: string; icon: any; short: string; plain: string; action: string }> = {
  0: { color: "#15803d", bg: "#f0fdf4", border: "#bbf7d0", icon: CheckCircle2,  short: "No Diabetic Retinopathy", plain: "Great news — your eye shows no signs of damage. Keep controlling your blood sugar and have regular check-ups.", action: "Annual check-up recommended." },
  1: { color: "#a16207", bg: "#fefce8", border: "#fde68a", icon: AlertTriangle, short: "Mild DR",                 plain: "Very early signs of damage are detected. This is manageable! Keep your blood sugar levels in control.", action: "Follow-up in 6–12 months recommended." },
  2: { color: "#c2410c", bg: "#fff7ed", border: "#fed7aa", icon: AlertTriangle, short: "Moderate DR",             plain: "Moderate changes are visible in your eye. You should visit your eye doctor soon for a detailed check-up.", action: "Please consult a specialist within 3 months." },
  3: { color: "#b91c1c", bg: "#fef2f2", border: "#fecaca", icon: AlertTriangle, short: "Severe DR",               plain: "Significant damage is detected. Please see your doctor as soon as possible — early treatment can protect your vision.", action: "Please see a specialist within 4 weeks." },
  4: { color: "#7f1d1d", bg: "#fef2f2", border: "#fecaca", icon: AlertTriangle, short: "Proliferative DR",        plain: "Advanced retinopathy is detected. Urgent medical care is needed. Effective treatments are available — don't delay.", action: "Please seek urgent specialist care immediately." },
};

export default function PatientUploadPage() {
  const [file, setFile]         = useState<File | null>(null);
  const [preview, setPreview]   = useState<string | null>(null);
  const [loading, setLoading]   = useState(false);
  const [result, setResult]     = useState<any | null>(null);
  const [patientId, setPatientId] = useState<string>("1");

  useEffect(() => {
    patientsAPI.getMe()
      .then(r => setPatientId(r.data.id.toString()))
      .catch(() => {});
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
    if (!file) { toast.error("Please upload your retinal image"); return; }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("patient_id", patientId);
      const { data } = await scansAPI.upload(fd);
      setResult(data);
      toast.success("Your scan has been analyzed!");
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Analysis failed. Please try again.");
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

  const cfg = result ? STAGE_INFO[result.stage] : null;

  return (
    <div style={{ maxWidth: 640, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>Check My Eyes</h1>
        <p style={{ fontSize: 13.5, color: "var(--text-secondary)", marginTop: 4 }}>Upload your retinal scan to get an instant AI analysis</p>
      </div>

      {/* Dropzone */}
      <div {...getRootProps()} style={{
        border: `2px dashed ${isDragActive ? "#2563eb" : preview ? "#bbf7d0" : "var(--border)"}`,
        background: isDragActive ? "#eff6ff" : preview ? "#f0fdf4" : "white",
        borderRadius: 12, padding: preview ? "16px" : "40px 20px",
        textAlign: "center", cursor: "pointer",
        transition: "all 0.2s ease", marginBottom: 16,
      }}>
        <input {...getInputProps()} />
        {preview ? (
          <img src={preview} alt="preview" style={{ maxHeight: 220, margin: "0 auto", borderRadius: 8, display: "block", objectFit: "contain" }} />
        ) : (
          <>
            <div style={{ width: 48, height: 48, background: "var(--bg-primary)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
              <CloudUpload size={22} color="var(--text-muted)" />
            </div>
            <p style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)", margin: "0 0 4px" }}>Drop your retinal scan here</p>
            <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: 0 }}>or click to browse — PNG, JPG accepted</p>
          </>
        )}
      </div>

      {/* Analyze button */}
      {preview && !result && (
        <button onClick={handleAnalyze} disabled={loading} style={{
          width: "100%", padding: "12px", borderRadius: 9,
          background: loading ? "#93c5fd" : "var(--brand)",
          color: "white", fontWeight: 600, fontSize: 14,
          border: "none", cursor: loading ? "not-allowed" : "pointer",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
          marginBottom: 20, transition: "background 0.15s",
        }}>
          {loading ? (
            <><div style={{ width: 16, height: 16, border: "2px solid rgba(255,255,255,0.5)", borderTopColor: "white", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} /> Analyzing your scan…</>
          ) : "Analyze My Scan"}
        </button>
      )}

      {/* Result */}
      {result && cfg && (
        <div>
          {/* Diagnosis card */}
          <div style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: 12, padding: "20px 22px", marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <cfg.icon size={22} color={cfg.color} />
              <div>
                <div style={{ fontSize: 15, fontWeight: 700, color: cfg.color }}>{cfg.short}</div>
              </div>
            </div>
            <p style={{ fontSize: 13.5, color: "var(--text-secondary)", margin: "0 0 12px", lineHeight: 1.65 }}>{cfg.plain}</p>
            <p style={{ fontSize: 12, fontWeight: 500, color: cfg.color, marginTop: 10, marginBottom: 0 }}>{cfg.action}</p>
          </div>

          {/* Heatmap */}
          {result.heatmap_url && (
            <div style={{ background: "white", border: "1px solid var(--border)", borderRadius: 12, padding: "16px 18px", marginBottom: 14 }}>
              <p style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)", margin: "0 0 4px" }}>AI Attention Map</p>
              <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 10px" }}>Highlighted regions show where the AI focused during diagnosis.</p>
              <img src={`${process.env.NEXT_PUBLIC_API_URL}${result.heatmap_url}`} alt="Grad-CAM heatmap" style={{ borderRadius: 8, width: "100%" }} />
            </div>
          )}

          {/* Action buttons */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <button onClick={handleDownload} style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
              padding: "10px 16px", borderRadius: 8,
              background: "white", border: "1px solid var(--border)",
              color: "var(--text-primary)", fontWeight: 500, fontSize: 13.5,
              cursor: "pointer", transition: "border-color 0.15s",
            }}
            onMouseEnter={e => (e.currentTarget as HTMLElement).style.borderColor = "var(--border-hover)"}
            onMouseLeave={e => (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"}>
              <Download size={15} /> Download Report
            </button>
            <Link href="/patient/chat" style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
              padding: "10px 16px", borderRadius: 8,
              background: "#f5f3ff", border: "1px solid #ddd6fe",
              color: "#5b21b6", fontWeight: 500, fontSize: 13.5,
              textDecoration: "none", transition: "border-color 0.15s",
            }}>
              <MessageCircle size={15} /> Ask EyeBot
            </Link>
          </div>
        </div>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
