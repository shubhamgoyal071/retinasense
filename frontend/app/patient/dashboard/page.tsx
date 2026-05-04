"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, MessageCircle, ScanLine, CheckCircle2, AlertTriangle, Info, ArrowRight } from "lucide-react";
import { getUser } from "@/lib/auth";

const STAGE_INFO: Record<number, { color: string; bg: string; border: string; icon: any; short: string; plain: string }> = {
  0: { color: "#15803d", bg: "#f0fdf4", border: "#bbf7d0", icon: CheckCircle2,  short: "No Diabetic Retinopathy", plain: "Great news! Your eye shows no signs of diabetic retinopathy. Keep managing your diabetes well." },
  1: { color: "#a16207", bg: "#fefce8", border: "#fde68a", icon: AlertTriangle, short: "Mild DR",                 plain: "Very early changes detected. This is manageable — stay on top of your blood sugar and see your doctor regularly." },
  2: { color: "#c2410c", bg: "#fff7ed", border: "#fed7aa", icon: AlertTriangle, short: "Moderate DR",             plain: "Moderate changes are visible. Please see your eye specialist soon for a thorough check-up." },
  3: { color: "#b91c1c", bg: "#fef2f2", border: "#fecaca", icon: AlertTriangle, short: "Severe DR",               plain: "Significant damage is detected. Please see your doctor as soon as possible — early treatment can protect your vision." },
  4: { color: "#7f1d1d", bg: "#fef2f2", border: "#fecaca", icon: AlertTriangle, short: "Proliferative DR",        plain: "Advanced retinopathy is detected. Please seek urgent specialist care. Treatment options are available." },
};

export default function PatientDashboard() {
  const [latestScan, setLatestScan] = useState<any>(null);
  const [user, setUser]             = useState<any>(null);

  useEffect(() => {
    const u = getUser();
    setUser(u);
  }, []);

  const cfg = latestScan ? STAGE_INFO[latestScan.stage] : null;

  return (
    <div style={{ maxWidth: 700, margin: "0 auto" }}>
      {/* Greeting */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
          Hello, {user?.name?.split(" ")[0]} 👋
        </h1>
        <p style={{ fontSize: 13.5, color: "var(--text-secondary)", marginTop: 4 }}>Welcome to your eye health portal</p>
      </div>

      {/* Latest Result */}
      {latestScan && cfg ? (
        <div style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: 12, padding: "20px 22px", marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
            <cfg.icon size={20} color={cfg.color} />
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: cfg.color }}>{cfg.short}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Latest scan result</div>
            </div>
          </div>
          <p style={{ fontSize: 13.5, color: "var(--text-secondary)", margin: 0 }}>{cfg.plain}</p>
        </div>
      ) : (
        <div style={{ background: "white", border: "1px solid var(--border)", borderRadius: 12, padding: "32px 24px", textAlign: "center", marginBottom: 20 }}>
          <div style={{ width: 48, height: 48, background: "var(--bg-primary)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
            <Eye size={22} color="var(--text-muted)" />
          </div>
          <p style={{ fontSize: 14, fontWeight: 500, color: "var(--text-primary)", margin: "0 0 4px" }}>No scan results yet</p>
          <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "0 0 18px" }}>Upload your first retinal scan to get an AI diagnosis</p>
          <Link href="/patient/upload" style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            background: "var(--brand)", color: "white",
            padding: "9px 18px", borderRadius: 8,
            fontSize: 13.5, fontWeight: 500, textDecoration: "none",
          }}>
            <ScanLine size={15} /> Upload Scan
          </Link>
        </div>
      )}

      {/* Quick Actions */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 20 }}>
        {[
          { href: "/patient/upload", icon: ScanLine,      color: "#2563eb", bg: "#eff6ff", label: "Upload New Scan",  desc: "Get AI diagnosis" },
          { href: "/patient/chat",   icon: MessageCircle, color: "#7c3aed", bg: "#f5f3ff", label: "Ask EyeBot",       desc: "AI eye health assistant" },
        ].map(({ href, icon: Icon, color, bg, label, desc }) => (
          <Link key={href} href={href} style={{
            background: "white", border: "1px solid var(--border)",
            borderRadius: 12, padding: "16px 18px",
            textDecoration: "none", display: "flex", flexDirection: "column", gap: 10,
            transition: "border-color 0.15s, box-shadow 0.15s",
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border-hover)"; (e.currentTarget as HTMLElement).style.boxShadow = "0 2px 8px rgba(0,0,0,0.06)"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"; (e.currentTarget as HTMLElement).style.boxShadow = "none"; }}>
            <div style={{ width: 36, height: 36, background: bg, borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon size={17} color={color} />
            </div>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)" }}>{label}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{desc}</div>
            </div>
          </Link>
        ))}
      </div>

      {/* Info Card */}
      <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 12, padding: "16px 18px", display: "flex", gap: 12 }}>
        <Info size={16} color="#2563eb" style={{ flexShrink: 0, marginTop: 2 }} />
        <p style={{ fontSize: 13, color: "#1e40af", lineHeight: 1.65, margin: 0 }}>
          <strong>What is Diabetic Retinopathy?</strong> It&apos;s damage to the blood vessels in your retina caused by diabetes.
          Early detection can prevent up to 95% of vision loss. Regular eye scans are key.{" "}
          <Link href="/patient/chat" style={{ color: "#2563eb", fontWeight: 500 }}>Ask EyeBot to learn more →</Link>
        </p>
      </div>
    </div>
  );
}
