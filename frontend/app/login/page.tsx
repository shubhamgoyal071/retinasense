"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { Eye, EyeOff, Activity } from "lucide-react";
import { authAPI } from "@/lib/api";
import { saveAuth } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm]         = useState({ email: "", password: "" });
  const [showPass, setShowPass]  = useState(false);
  const [loading, setLoading]   = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await authAPI.login(form);
      saveAuth(data.access_token, { id: data.id, name: data.name, email: form.email, role: data.role });
      toast.success(`Welcome back, ${data.name}!`);
      router.push(data.role === "doctor" ? "/doctor/dashboard" : "/patient/dashboard");
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", background: "var(--bg-primary)" }}>
      {/* Left panel */}
      <div style={{ display: "none", flex: 1, background: "var(--brand)", alignItems: "center", justifyContent: "center", padding: 60 }} className="lg:flex">
        <div style={{ maxWidth: 400 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 40 }}>
            <div style={{ width: 44, height: 44, background: "rgba(255,255,255,0.2)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Activity size={22} color="white" />
            </div>
            <span style={{ fontSize: 22, fontWeight: 700, color: "white" }}>RetinaSense</span>
          </div>
          <h2 style={{ fontSize: 32, fontWeight: 700, color: "white", lineHeight: 1.25, marginBottom: 16 }}>
            AI-powered diabetic retinopathy detection
          </h2>
          <p style={{ fontSize: 15, color: "rgba(255,255,255,0.75)", lineHeight: 1.7 }}>
            Helping clinicians and patients detect and manage diabetic retinopathy through intelligent retinal image analysis.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 40 }}>
            {[
              ["Accurate AI analysis", "Trained on clinical fundus datasets"],
              ["Instant PDF reports", "Download clinical-grade diagnostic reports"],
              ["Patient portal", "Patients can upload scans and track results"],
            ].map(([title, desc]) => (
              <div key={title} style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                <div style={{ width: 20, height: 20, background: "rgba(255,255,255,0.2)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 2 }}>
                  <span style={{ color: "white", fontSize: 11, fontWeight: 700 }}>✓</span>
                </div>
                <div>
                  <div style={{ color: "white", fontWeight: 600, fontSize: 13 }}>{title}</div>
                  <div style={{ color: "rgba(255,255,255,0.65)", fontSize: 12, marginTop: 1 }}>{desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel — form */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 24px" }}>
        <div style={{ width: "100%", maxWidth: 380 }}>
          {/* Mobile logo */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 32 }} className="lg:hidden">
            <div style={{ width: 34, height: 34, background: "var(--brand)", borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Activity size={17} color="white" />
            </div>
            <span style={{ fontWeight: 700, fontSize: 16, color: "var(--text-primary)" }}>RetinaSense</span>
          </div>

          <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", marginBottom: 6 }}>Sign in to your account</h1>
          <p style={{ fontSize: 13.5, color: "var(--text-secondary)", marginBottom: 28 }}>Enter your credentials to continue</p>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "var(--text-primary)", marginBottom: 6 }}>Email address</label>
              <input
                type="email" required
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                placeholder="you@hospital.com"
                style={{
                  width: "100%", padding: "10px 14px", borderRadius: 8,
                  border: "1px solid var(--border)", fontSize: 14,
                  background: "white", color: "var(--text-primary)",
                  outline: "none", transition: "border-color 0.15s",
                }}
                onFocus={e => (e.target.style.borderColor = "var(--brand)")}
                onBlur={e => (e.target.style.borderColor = "var(--border)")}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "var(--text-primary)", marginBottom: 6 }}>Password</label>
              <div style={{ position: "relative" }}>
                <input
                  type={showPass ? "text" : "password"} required
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  style={{
                    width: "100%", padding: "10px 42px 10px 14px", borderRadius: 8,
                    border: "1px solid var(--border)", fontSize: 14,
                    background: "white", color: "var(--text-primary)",
                    outline: "none", transition: "border-color 0.15s",
                  }}
                  onFocus={e => (e.target.style.borderColor = "var(--brand)")}
                  onBlur={e => (e.target.style.borderColor = "var(--border)")}
                />
                <button type="button" onClick={() => setShowPass(!showPass)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex" }}>
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} style={{
              width: "100%", padding: "11px 16px", borderRadius: 8,
              background: loading ? "#93c5fd" : "var(--brand)",
              color: "white", fontWeight: 600, fontSize: 14,
              border: "none", cursor: loading ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              transition: "background 0.15s",
            }}
            onMouseEnter={e => { if (!loading) (e.currentTarget as HTMLElement).style.background = "var(--brand-dark)"; }}
            onMouseLeave={e => { if (!loading) (e.currentTarget as HTMLElement).style.background = "var(--brand)"; }}>
              {loading ? (
                <><div style={{ width: 16, height: 16, border: "2px solid rgba(255,255,255,0.5)", borderTopColor: "white", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} /> Signing in…</>
              ) : "Sign In"}
            </button>
          </form>

          <p style={{ textAlign: "center", fontSize: 13, color: "var(--text-secondary)", marginTop: 24 }}>
            Don&apos;t have an account?{" "}
            <Link href="/register" style={{ color: "var(--brand)", fontWeight: 500, textDecoration: "none" }}>Register</Link>
          </p>
        </div>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
