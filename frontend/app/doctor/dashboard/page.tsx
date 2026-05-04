"use client";
import { useEffect, useState } from "react";
import { Users, ScanLine, TrendingUp, AlertTriangle, Eye, Clock, ArrowRight } from "lucide-react";
import { reportsAPI, scansAPI } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

const STAGE_COLORS: Record<string, string> = {
  "No Diabetic Retinopathy": "#16a34a",
  "Mild DR":                  "#ca8a04",
  "Moderate DR":              "#ea580c",
  "Severe DR":                "#dc2626",
  "Proliferative DR":         "#7f1d1d",
};

const STAGE_LABELS: Record<number, string> = { 0: "No DR", 1: "Mild", 2: "Moderate", 3: "Severe", 4: "Proliferative" };
const BADGE: Record<number, { bg: string; color: string }> = {
  0: { bg: "#f0fdf4", color: "#15803d" },
  1: { bg: "#fefce8", color: "#a16207" },
  2: { bg: "#fff7ed", color: "#c2410c" },
  3: { bg: "#fef2f2", color: "#b91c1c" },
  4: { bg: "#fef2f2", color: "#7f1d1d" },
};

function StatCard({ icon: Icon, label, value, iconBg }: any) {
  return (
    <div style={{ background: "white", border: "1px solid var(--border)", borderRadius: 12, padding: "20px 22px", display: "flex", alignItems: "center", gap: 16 }}>
      <div style={{ width: 44, height: 44, background: iconBg, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon size={20} color={iconBg.includes("eff6ff") ? "#2563eb" : iconBg.includes("f0fdf4") ? "#16a34a" : iconBg.includes("fef2f2") ? "#dc2626" : "#7c3aed"} />
      </div>
      <div>
        <div style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", lineHeight: 1.1 }}>{value}</div>
        <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 3 }}>{label}</div>
      </div>
    </div>
  );
}

export default function DoctorDashboard() {
  const [stats, setStats]   = useState<any>(null);
  const [recent, setRecent] = useState<any[]>([]);
  const [user, setUser]     = useState<any>(null);

  useEffect(() => {
    setUser(getUser());
    reportsAPI.stats().then(r => setStats(r.data)).catch(() => {});
    scansAPI.getRecent(5).then(r => setRecent(r.data)).catch(() => {});
  }, []);

  const pieData = stats
    ? Object.entries(stats.dr_distribution).map(([name, value]) => ({ name, value })).filter((d: any) => d.value > 0)
    : [];

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div style={{ maxWidth: 960, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
          {greeting}, Dr. {user?.name?.split(" ").slice(-1)[0]}
        </h1>
        <p style={{ fontSize: 13.5, color: "var(--text-secondary)", marginTop: 4 }}>
          {new Date().toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        </p>
      </div>

      {/* Stat cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, marginBottom: 24 }}>
        <StatCard icon={Users}         label="Total Patients" value={stats?.total_patients ?? "—"} iconBg="#eff6ff" />
        <StatCard icon={Eye}           label="Total Scans"    value={stats?.total_scans ?? "—"}    iconBg="#f5f3ff" />
        <StatCard icon={Clock}         label="Scans Today"    value={stats?.scans_today ?? "—"}     iconBg="#f0fdf4" />
        <StatCard icon={AlertTriangle} label="High Risk Cases"
          value={stats ? ((stats.dr_distribution["Severe DR"] || 0) + (stats.dr_distribution["Proliferative DR"] || 0)) : "—"}
          iconBg="#fef2f2" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }} className="lg:grid-cols-2 grid-cols-1">
        {/* Chart */}
        <div style={{ background: "white", border: "1px solid var(--border)", borderRadius: 12, padding: "20px 22px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 16 }}>
            <TrendingUp size={15} color="var(--text-secondary)" />
            <span style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)" }}>DR Stage Distribution</span>
          </div>
          {pieData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={72} innerRadius={36}>
                    {pieData.map((entry: any, i) => (
                      <Cell key={i} fill={STAGE_COLORS[entry.name] || "#9ca3af"} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: "white", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
                    formatter={(v: any, n: any) => [v, n]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", marginTop: 8 }}>
                {pieData.map((d: any) => (
                  <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: STAGE_COLORS[d.name] || "#9ca3af" }} />
                    <span style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>{d.name} ({d.value})</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div style={{ height: 160, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: 13 }}>No scan data yet</div>
          )}
        </div>

        {/* Recent Scans */}
        <div style={{ background: "white", border: "1px solid var(--border)", borderRadius: 12, padding: "20px 22px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 16 }}>
            <ScanLine size={15} color="var(--text-secondary)" />
            <span style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)" }}>Recent Scans</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {recent.length === 0 && (
              <div style={{ textAlign: "center", padding: "32px 0", color: "var(--text-muted)", fontSize: 13 }}>No scans uploaded yet</div>
            )}
            {recent.map((scan, i) => (
              <div key={scan.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 0", borderBottom: i < recent.length - 1 ? "1px solid var(--border)" : "none" }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}>Scan #{scan.id}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 2 }}>
                    {new Date(scan.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </div>
                </div>
                <span style={{ fontSize: 11.5, fontWeight: 500, padding: "3px 10px", borderRadius: 20, background: BADGE[scan.dr_stage]?.bg, color: BADGE[scan.dr_stage]?.color }}>
                  {STAGE_LABELS[scan.dr_stage]}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
