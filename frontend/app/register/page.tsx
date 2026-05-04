"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { Activity, Stethoscope, User, Eye, EyeOff } from "lucide-react";
import { authAPI } from "@/lib/api";
import { saveAuth } from "@/lib/auth";

const inputStyle: React.CSSProperties = {
  width: "100%", padding: "10px 14px", borderRadius: 8,
  border: "1px solid var(--border)", fontSize: 14,
  background: "white", color: "var(--text-primary)",
  outline: "none", transition: "border-color 0.15s",
};

export default function RegisterPage() {
  const router = useRouter();
  const [role, setRole]         = useState<"doctor" | "patient">("patient");
  const [loading, setLoading]   = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [form, setForm]         = useState({ name: "", email: "", password: "", specialization: "", phone: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await authAPI.register({ ...form, role });
      saveAuth(data.access_token, { id: data.id, name: data.name, email: form.email, role: data.role });
      toast.success("Account created successfully!");
      router.push(data.role === "doctor" ? "/doctor/dashboard" : "/patient/dashboard");
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Registration failed");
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
            Join the future of eye care
          </h2>
          <p style={{ fontSize: 15, color: "rgba(255,255,255,0.75)", lineHeight: 1.7 }}>
            Sign up to access AI-powered diabetic retinopathy screening, whether you are a patient looking to manage your health or a doctor scaling your practice.
          </p>
        </div>
      </div>

      {/* Right panel — form */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 24px" }}>
        <div style={{ width: "100%", maxWidth: 420 }}>
          {/* Mobile logo */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 32 }} className="lg:hidden">
            <div style={{ width: 34, height: 34, background: "var(--brand)", borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Activity size={17} color="white" />
            </div>
            <span style={{ fontWeight: 700, fontSize: 16, color: "var(--text-primary)" }}>RetinaSense</span>
          </div>

          <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", marginBottom: 6 }}>Create an account</h1>
          <p style={{ fontSize: 13.5, color: "var(--text-secondary)", marginBottom: 28 }}>Choose your account type to get started</p>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Role selection */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 4 }}>
              {(["patient", "doctor"] as const).map(r => (
                <button key={r} type="button" onClick={() => setRole(r)} style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                  padding: "12px", borderRadius: 10, cursor: "pointer",
                  border: role === r ? "2px solid var(--brand)" : "1px solid var(--border)",
                  background: role === r ? "var(--brand-light)" : "white",
                  color: role === r ? "var(--brand-dark)" : "var(--text-secondary)",
                  fontWeight: 600, fontSize: 14, transition: "all 0.15s ease",
                }}>
                  {r === "doctor" ? <Stethoscope size={18} /> : <User size={18} />}
                  {r === "doctor" ? "Doctor" : "Patient"}
                </button>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "var(--text-primary)", marginBottom: 6 }}>Full Name</label>
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder={role === "doctor" ? "Dr. Ananya Sharma" : "Ramesh Kumar"}
                  style={inputStyle} onFocus={e => (e.target.style.borderColor = "var(--brand)")} onBlur={e => (e.target.style.borderColor = "var(--border)")} />
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "var(--text-primary)", marginBottom: 6 }}>Email</label>
                <input type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.com"
                  style={inputStyle} onFocus={e => (e.target.style.borderColor = "var(--brand)")} onBlur={e => (e.target.style.borderColor = "var(--border)")} />
              </div>
              {role === "doctor" && (
                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "var(--text-primary)", marginBottom: 6 }}>Specialization</label>
                  <input value={form.specialization} onChange={e => setForm({ ...form, specialization: e.target.value })}
                    placeholder="Ophthalmologist"
                    style={inputStyle} onFocus={e => (e.target.style.borderColor = "var(--brand)")} onBlur={e => (e.target.style.borderColor = "var(--border)")} />
                </div>
              )}
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "var(--text-primary)", marginBottom: 6 }}>Phone (optional)</label>
                <input type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  style={inputStyle} onFocus={e => (e.target.style.borderColor = "var(--brand)")} onBlur={e => (e.target.style.borderColor = "var(--border)")} />
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "var(--text-primary)", marginBottom: 6 }}>Password</label>
                <div style={{ position: "relative" }}>
                  <input type={showPass ? "text" : "password"} required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
                    placeholder="••••••••"
                    style={{ ...inputStyle, paddingRight: 42 }} onFocus={e => (e.target.style.borderColor = "var(--brand)")} onBlur={e => (e.target.style.borderColor = "var(--border)")} />
                  <button type="button" onClick={() => setShowPass(!showPass)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex" }}>
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <button type="submit" disabled={loading} style={{
              width: "100%", padding: "11px 16px", borderRadius: 8, marginTop: 8,
              background: loading ? "#93c5fd" : "var(--brand)",
              color: "white", fontWeight: 600, fontSize: 14,
              border: "none", cursor: loading ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              transition: "background 0.15s",
            }}
            onMouseEnter={e => { if (!loading) (e.currentTarget as HTMLElement).style.background = "var(--brand-dark)"; }}
            onMouseLeave={e => { if (!loading) (e.currentTarget as HTMLElement).style.background = "var(--brand)"; }}>
              {loading ? (
                <><div style={{ width: 16, height: 16, border: "2px solid rgba(255,255,255,0.5)", borderTopColor: "white", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} /> Creating account…</>
              ) : "Create Account"}
            </button>
          </form>

          <p style={{ textAlign: "center", fontSize: 13, color: "var(--text-secondary)", marginTop: 24 }}>
            Already have an account?{" "}
            <Link href="/login" style={{ color: "var(--brand)", fontWeight: 500, textDecoration: "none" }}>Sign in</Link>
          </p>
        </div>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
