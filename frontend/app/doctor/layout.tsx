"use client";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Activity, LayoutDashboard, Users, ScanLine, MessageCircle, LogOut, Menu, X, ChevronRight } from "lucide-react";
import { getUser, logout } from "@/lib/auth";

const navItems = [
  { href: "/doctor/dashboard", label: "Dashboard",   icon: LayoutDashboard },
  { href: "/doctor/patients",  label: "Patients",    icon: Users           },
  { href: "/doctor/scan",      label: "Upload Scan", icon: ScanLine        },
  { href: "/doctor/chat",      label: "EyeBot",      icon: MessageCircle   },
];

export default function DoctorLayout({ children }: { children: React.ReactNode }) {
  const router   = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const u = getUser();
    if (!u || u.role !== "doctor") { router.push("/login"); return; }
    setUser(u);
  }, [router]);

  if (!user) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: "var(--bg-primary)" }}>
      <div style={{ width: 32, height: 32, border: "3px solid var(--brand)", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
    </div>
  );

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "var(--bg-primary)" }}>
      {/* Sidebar */}
      <aside style={{
        position: "fixed", inset: "0 auto 0 0", zIndex: 50,
        width: 248, background: "var(--sidebar-bg)",
        borderRight: "1px solid var(--sidebar-border)",
        display: "flex", flexDirection: "column",
        transform: open ? "translateX(0)" : undefined,
        transition: "transform 0.25s ease",
        boxShadow: "1px 0 0 0 var(--border)",
      }}
      className={`lg:translate-x-0 ${!open ? "-translate-x-full" : ""}`}>

        {/* Logo */}
        <div style={{ padding: "20px 20px 18px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 36, height: 36, background: "var(--brand)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Activity size={18} color="white" />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, color: "var(--text-primary)", lineHeight: 1.2 }}>RetinaSense</div>
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 1 }}>Doctor Portal</div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: "12px 12px", display: "flex", flexDirection: "column", gap: 2 }}>
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link key={href} href={href} onClick={() => setOpen(false)} style={{
                display: "flex", alignItems: "center", gap: 10,
                padding: "9px 12px", borderRadius: 8,
                textDecoration: "none", fontSize: 13.5, fontWeight: 500,
                background: active ? "var(--sidebar-active)" : "transparent",
                color: active ? "var(--sidebar-active-text)" : "var(--text-secondary)",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={e => { if (!active) (e.currentTarget as HTMLElement).style.background = "var(--bg-primary)"; }}
              onMouseLeave={e => { if (!active) (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
                <Icon size={16} />
                <span style={{ flex: 1 }}>{label}</span>
                {active && <ChevronRight size={14} style={{ opacity: 0.5 }} />}
              </Link>
            );
          })}
        </nav>

        {/* User footer */}
        <div style={{ padding: "14px 12px", borderTop: "1px solid var(--border)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 8, background: "var(--bg-primary)" }}>
            <div style={{ width: 32, height: 32, background: "var(--brand)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: 13, fontWeight: 600, flexShrink: 0 }}>
              {user.name[0].toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.name}</div>
              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Doctor</div>
            </div>
            <button onClick={logout} title="Sign out" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", padding: 4, borderRadius: 6, display: "flex", alignItems: "center" }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.color = "var(--red)"}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.color = "var(--text-muted)"}>
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile overlay */}
      {open && <div style={{ position: "fixed", inset: 0, zIndex: 40, background: "rgba(15,22,35,0.4)", backdropFilter: "blur(2px)" }} className="lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main content */}
      <div style={{ flex: 1, marginLeft: 248, display: "flex", flexDirection: "column" }} className="lg:ml-[248px] ml-0">
        {/* Mobile header */}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "var(--bg-surface)", borderBottom: "1px solid var(--border)" }} className="lg:hidden">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 30, height: 30, background: "var(--brand)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Activity size={15} color="white" />
            </div>
            <span style={{ fontWeight: 700, fontSize: 14, color: "var(--text-primary)" }}>RetinaSense</span>
          </div>
          <button onClick={() => setOpen(!open)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", display: "flex", alignItems: "center" }}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </header>

        <main style={{ flex: 1, padding: "28px 32px", overflowY: "auto" }}>{children}</main>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (max-width: 1023px) { aside { transform: translateX(-100%); } }
      `}</style>
    </div>
  );
}
