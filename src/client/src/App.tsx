import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer
} from "recharts";

// ─────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────

type NavSection = "dashboard" | "clients" | "loans" | "savings" | "repayments" | "fraud" | "reports" | "audit";
type Severity = "low" | "medium" | "high" | "critical";
type LoanStatus = "pending" | "approved" | "active" | "completed" | "defaulted" | "cancelled";

interface Client {
  id: string; client_code: string; full_name: string;
  national_id: string; phone: string; email: string;
  credit_score: number; risk_level: "low" | "medium" | "high";
  kyc_status: "pending" | "verified" | "rejected";
  created_at: string;
}
interface Loan {
  id: string; loan_code: string; client_id: string; client_name: string;
  principal: number; interest_rate: number; term_months: number;
  outstanding_balance: number; status: LoanStatus;
  product_type: string; disbursed_at?: string; created_at: string;
}
interface FraudAlert {
  id: string; rule_triggered: string; risk_score: number;
  severity: Severity; status: string;
  client_name: string; client_code: string;
  amount?: number; channel?: string;
  description: string; detected_at: string;
}
interface SavingsAccount {
  id: string; account_number: string; client: string;
  balance: number; type: string; status: string; opened_at: string;
}
interface Repayment {
  id: string; loan_code: string; client: string;
  installment: number; amount_due: number; amount_paid: number;
  due_date: string; status: string;
}
interface AuditLog {
  id: string; user: string; action: string;
  table: string | null; ip: string; created_at: string;
}
interface PortfolioReport {
  summary: {
    totalClients: number; activeLoans: number;
    totalPortfolio: number; totalSavings: number;
    openFraudAlerts: number; portfolioAtRisk: number;
  };
  loansByStatus: [string, number][];
  clientsByRisk: [string, number][];
}
interface AuthUser { id: string; email: string; full_name: string; role?: { name: string } }

// ─────────────────────────────────────────────
// FALLBACK MOCK DATA (shown if API unavailable)
// ─────────────────────────────────────────────

const MOCK_CLIENTS: Client[] = [
  { id: "1", client_code: "CLT-0001", full_name: "Maria Santos", national_id: "123-456-789", phone: "09171234567", email: "maria@email.com", credit_score: 720, risk_level: "low", kyc_status: "verified", created_at: "2024-01-15" },
  { id: "2", client_code: "CLT-0002", full_name: "Jose Reyes", national_id: "987-654-321", phone: "09181234567", email: "jose@email.com", credit_score: 580, risk_level: "medium", kyc_status: "verified", created_at: "2024-02-01" },
  { id: "3", client_code: "CLT-0003", full_name: "Ana Cruz", national_id: "456-789-123", phone: "09191234567", email: "ana@email.com", credit_score: 430, risk_level: "high", kyc_status: "pending", created_at: "2024-02-15" },
  { id: "4", client_code: "CLT-0004", full_name: "Pedro Lim", national_id: "321-654-987", phone: "09201234567", email: "pedro@email.com", credit_score: 810, risk_level: "low", kyc_status: "verified", created_at: "2024-03-01" },
  { id: "5", client_code: "CLT-0005", full_name: "Rosa Garcia", national_id: "654-321-098", phone: "09211234567", email: "rosa@email.com", credit_score: 650, risk_level: "low", kyc_status: "verified", created_at: "2024-03-10" },
  { id: "6", client_code: "CLT-0006", full_name: "Carlos Mendoza", national_id: "789-012-345", phone: "09221234567", email: "carlos@email.com", credit_score: 510, risk_level: "medium", kyc_status: "rejected", created_at: "2024-03-20" },
];
const MOCK_LOANS: Loan[] = [
  { id: "1", loan_code: "LN-2024-0001", client_id: "1", client_name: "Maria Santos", principal: 50000, interest_rate: 0.02, term_months: 12, outstanding_balance: 38400, status: "active", product_type: "regular", disbursed_at: "2024-01-20", created_at: "2024-01-15" },
  { id: "2", loan_code: "LN-2024-0002", client_id: "2", client_name: "Jose Reyes", principal: 30000, interest_rate: 0.025, term_months: 6, outstanding_balance: 18750, status: "active", product_type: "emergency", disbursed_at: "2024-02-05", created_at: "2024-02-01" },
  { id: "3", loan_code: "LN-2024-0003", client_id: "4", client_name: "Pedro Lim", principal: 100000, interest_rate: 0.018, term_months: 24, outstanding_balance: 91800, status: "active", product_type: "business", disbursed_at: "2024-03-05", created_at: "2024-03-01" },
  { id: "4", loan_code: "LN-2024-0004", client_id: "5", client_name: "Rosa Garcia", principal: 20000, interest_rate: 0.02, term_months: 6, outstanding_balance: 0, status: "completed", product_type: "regular", disbursed_at: "2023-08-01", created_at: "2023-07-25" },
  { id: "5", loan_code: "LN-2024-0005", client_id: "3", client_name: "Ana Cruz", principal: 15000, interest_rate: 0.03, term_months: 3, outstanding_balance: 15000, status: "pending", product_type: "emergency", created_at: "2024-03-20" },
  { id: "6", loan_code: "LN-2024-0006", client_id: "6", client_name: "Carlos Mendoza", principal: 25000, interest_rate: 0.022, term_months: 9, outstanding_balance: 22000, status: "defaulted", product_type: "regular", disbursed_at: "2024-01-10", created_at: "2024-01-05" },
];
const MOCK_FRAUD: FraudAlert[] = [
  { id: "1", rule_triggered: "DUPLICATE_TRANSACTION", risk_score: 85, severity: "critical", status: "open", client_name: "Jose Reyes", client_code: "CLT-0002", amount: 5000, channel: "mobile", description: "Identical ₱5,000 transaction within 45 seconds", detected_at: "2024-03-20T14:32:10" },
  { id: "2", rule_triggered: "RAPID_TRANSACTIONS", risk_score: 62, severity: "high", status: "investigating", client_name: "Ana Cruz", client_code: "CLT-0003", amount: 1500, channel: "online", description: "7 transactions in 8 minutes via online channel", detected_at: "2024-03-20T11:15:22" },
  { id: "3", rule_triggered: "LARGE_TRANSACTION", risk_score: 55, severity: "medium", status: "open", client_name: "Carlos Mendoza", client_code: "CLT-0006", amount: 45000, channel: "branch", description: "Transaction is 4.2× monthly average", detected_at: "2024-03-19T09:45:00" },
  { id: "4", rule_triggered: "OFF_HOURS_ACTIVITY", risk_score: 30, severity: "low", status: "resolved", client_name: "Maria Santos", client_code: "CLT-0001", amount: 2000, channel: "atm", description: "ATM withdrawal at 02:34 AM", detected_at: "2024-03-18T02:34:55" },
  { id: "5", rule_triggered: "RAPID_LOAN_DISBURSEMENT", risk_score: 72, severity: "high", status: "open", client_name: "Pedro Lim", client_code: "CLT-0004", amount: 100000, channel: "branch", description: "Loan created and disbursed within 45 minutes by same officer", detected_at: "2024-03-17T16:20:00" },
];
const MONTHLY_DATA = [
  { month: "Sep", disbursements: 180000, collections: 95000, newClients: 8 },
  { month: "Oct", disbursements: 220000, collections: 130000, newClients: 12 },
  { month: "Nov", disbursements: 195000, collections: 145000, newClients: 9 },
  { month: "Dec", disbursements: 150000, collections: 160000, newClients: 6 },
  { month: "Jan", disbursements: 280000, collections: 170000, newClients: 15 },
  { month: "Feb", disbursements: 310000, collections: 195000, newClients: 18 },
  { month: "Mar", disbursements: 265000, collections: 210000, newClients: 14 },
];
const REPAYMENT_DATA = [
  { week: "W1", paid: 45000, overdue: 8000 },
  { week: "W2", paid: 62000, overdue: 5000 },
  { week: "W3", paid: 38000, overdue: 12000 },
  { week: "W4", paid: 71000, overdue: 3000 },
];

// ─────────────────────────────────────────────
// API LAYER
// ─────────────────────────────────────────────

const API_BASE = "/api";

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem("token");
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Network error" }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

// ─────────────────────────────────────────────
// DESIGN TOKENS
// ─────────────────────────────────────────────

const theme = {
  bg: "#0B1120", card: "#111827", cardBorder: "#1F2937",
  primary: "#3B82F6", primaryDim: "#1D4ED8", secondary: "#8B5CF6",
  success: "#10B981", warning: "#F59E0B", danger: "#EF4444",
  dangerDim: "#7F1D1D", text: "#E5E7EB", textMuted: "#6B7280",
  textDim: "#374151", sidebarWidth: 240,
};

const fmt = (n: number) => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 }).format(n);
const fmtShort = (n: number) => n >= 1_000_000 ? `₱${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `₱${(n / 1_000).toFixed(0)}K` : `₱${n}`;
const fmtDate = (s: string) => new Date(s).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });

const severityColors: Record<Severity, string> = { low: theme.success, medium: theme.warning, high: "#F97316", critical: theme.danger };
const statusColors: Record<string, string> = {
  active: theme.primary, approved: theme.success, pending: theme.warning,
  completed: theme.success, defaulted: theme.danger, cancelled: theme.textMuted,
  open: theme.danger, investigating: theme.warning, resolved: theme.success,
  false_positive: theme.textMuted, verified: theme.success, rejected: theme.danger, frozen: theme.danger,
};

// ─────────────────────────────────────────────
// SHARED COMPONENTS
// ─────────────────────────────────────────────

const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ background: theme.card, border: `1px solid ${theme.cardBorder}`, borderRadius: 12, padding: 20, ...style }}>{children}</div>
);

const Badge: React.FC<{ label: string; color: string }> = ({ label, color }) => (
  <span style={{ display: "inline-flex", alignItems: "center", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600, background: color + "22", color, border: `1px solid ${color}44`, textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</span>
);

const Stat: React.FC<{ label: string; value: string; sub?: string; color?: string; icon?: string }> = ({ label, value, sub, color = theme.primary, icon }) => (
  <Card>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
      <div>
        <p style={{ fontSize: 12, color: theme.textMuted, margin: "0 0 8px", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</p>
        <p style={{ fontSize: 26, fontWeight: 700, color: theme.text, margin: 0 }}>{value}</p>
        {sub && <p style={{ fontSize: 12, color: theme.textMuted, margin: "4px 0 0" }}>{sub}</p>}
      </div>
      {icon && <div style={{ width: 40, height: 40, borderRadius: 10, background: color + "22", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>{icon}</div>}
    </div>
    <div style={{ height: 3, background: theme.cardBorder, borderRadius: 2, marginTop: 16 }}>
      <div style={{ height: "100%", width: "60%", background: `linear-gradient(90deg, ${color}, ${color}88)`, borderRadius: 2 }} />
    </div>
  </Card>
);

const Table: React.FC<{ columns: string[]; children: React.ReactNode }> = ({ columns, children }) => (
  <div style={{ overflowX: "auto" }}>
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
      <thead>
        <tr>{columns.map(col => <th key={col} style={{ textAlign: "left", padding: "10px 12px", color: theme.textMuted, fontWeight: 500, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.05em", borderBottom: `1px solid ${theme.cardBorder}` }}>{col}</th>)}</tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);

const TR: React.FC<{ children: React.ReactNode; onClick?: () => void }> = ({ children, onClick }) => (
  <tr onClick={onClick} style={{ cursor: onClick ? "pointer" : "default" }}
    onMouseEnter={e => (e.currentTarget.style.background = theme.cardBorder + "88")}
    onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
    {children}
  </tr>
);
const TD: React.FC<{ children: React.ReactNode; bold?: boolean }> = ({ children, bold }) => (
  <td style={{ padding: "10px 12px", color: bold ? theme.text : theme.textMuted, fontWeight: bold ? 500 : 400, borderBottom: `1px solid ${theme.cardBorder}44` }}>{children}</td>
);

const Input: React.FC<{ placeholder?: string; value: string; onChange: (v: string) => void; type?: string; label?: string }> = ({ placeholder, value, onChange, type = "text", label }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    {label && <label style={{ fontSize: 12, color: theme.textMuted, fontWeight: 500 }}>{label}</label>}
    <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      style={{ background: theme.bg, border: `1px solid ${theme.cardBorder}`, borderRadius: 8, padding: "8px 12px", color: theme.text, fontSize: 13, outline: "none", width: "100%", boxSizing: "border-box" }}
      onFocus={e => (e.target.style.borderColor = theme.primary)}
      onBlur={e => (e.target.style.borderColor = theme.cardBorder)} />
  </div>
);

const Select: React.FC<{ value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label?: string }> = ({ value, onChange, options, label }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    {label && <label style={{ fontSize: 12, color: theme.textMuted, fontWeight: 500 }}>{label}</label>}
    <select value={value} onChange={e => onChange(e.target.value)} style={{ background: theme.bg, border: `1px solid ${theme.cardBorder}`, borderRadius: 8, padding: "8px 12px", color: theme.text, fontSize: 13, outline: "none", cursor: "pointer" }}>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>
);

const Button: React.FC<{ children: React.ReactNode; onClick?: () => void; variant?: "primary" | "secondary" | "danger" | "ghost"; size?: "sm" | "md"; disabled?: boolean }> = ({ children, onClick, variant = "primary", size = "md", disabled }) => {
  const colors = { primary: { bg: theme.primary, text: "#fff", border: theme.primary }, secondary: { bg: theme.secondary, text: "#fff", border: theme.secondary }, danger: { bg: theme.danger, text: "#fff", border: theme.danger }, ghost: { bg: "transparent", text: theme.textMuted, border: theme.cardBorder } };
  const c = colors[variant];
  return <button onClick={onClick} disabled={disabled} style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}`, borderRadius: 8, padding: size === "sm" ? "5px 12px" : "8px 16px", fontSize: size === "sm" ? 12 : 13, fontWeight: 500, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1, transition: "opacity 0.15s" }}
    onMouseEnter={e => { if (!disabled) e.currentTarget.style.opacity = "0.85" }}
    onMouseLeave={e => { if (!disabled) e.currentTarget.style.opacity = "1" }}>{children}</button>;
};

const Spinner: React.FC = () => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 40 }}>
    <div style={{ width: 32, height: 32, border: `3px solid ${theme.cardBorder}`, borderTopColor: theme.primary, borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
    <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
  </div>
);

const ErrorBanner: React.FC<{ msg: string }> = ({ msg }) => (
  <div style={{ background: theme.danger + "15", border: `1px solid ${theme.danger}44`, borderRadius: 8, padding: "10px 14px", color: theme.danger, fontSize: 13, marginBottom: 16 }}>
    ⚠️ {msg} — showing demo data
  </div>
);

const CreditBar: React.FC<{ score: number }> = ({ score }) => {
  const pct = ((score - 300) / 550) * 100;
  const color = score >= 700 ? theme.success : score >= 580 ? theme.warning : theme.danger;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ flex: 1, height: 4, background: theme.cardBorder, borderRadius: 2 }}>
        <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 2 }} />
      </div>
      <span style={{ fontSize: 12, color, fontWeight: 600, minWidth: 28 }}>{score}</span>
    </div>
  );
};

// ─────────────────────────────────────────────
// PASSWORD INPUT WITH SHOW/HIDE
// ─────────────────────────────────────────────

const PasswordInput: React.FC<{ value: string; onChange: (v: string) => void; label?: string; placeholder?: string }> = ({ value, onChange, label, placeholder }) => {
  const [show, setShow] = useState(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {label && <label style={{ fontSize: 12, color: theme.textMuted, fontWeight: 500 }}>{label}</label>}
      <div style={{ position: "relative" }}>
        <input
          type={show ? "text" : "password"} value={value}
          onChange={e => onChange(e.target.value)} placeholder={placeholder || "••••••••"}
          style={{ background: theme.bg, border: `1px solid ${theme.cardBorder}`, borderRadius: 8, padding: "8px 40px 8px 12px", color: theme.text, fontSize: 13, outline: "none", width: "100%", boxSizing: "border-box" }}
          onFocus={e => (e.target.style.borderColor = theme.primary)}
          onBlur={e => (e.target.style.borderColor = theme.cardBorder)}
        />
        <button onClick={() => setShow(!show)} style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: theme.textMuted, cursor: "pointer", fontSize: 14, padding: 2 }}>
          {show ? "🙈" : "👁️"}
        </button>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
// AUTH SCREEN (Login + Register + Forgot Password)
// ─────────────────────────────────────────────

type AuthMode = "login" | "register" | "forgot";

const AuthScreen: React.FC<{ onLogin: (token: string, user: AuthUser) => void }> = ({ onLogin }) => {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const validatePassword = (p: string) => {
    if (p.length < 8) return "Password must be at least 8 characters";
    if (!/[A-Z]/.test(p)) return "Password must contain at least one uppercase letter";
    if (!/[0-9]/.test(p)) return "Password must contain at least one number";
    if (!/[^A-Za-z0-9]/.test(p)) return "Password must contain at least one special character";
    return "";
  };

  const handleLogin = async () => {
    if (!email || !password) { setError("Email and password required"); return; }
    setLoading(true); setError("");
    try {
      const data = await apiFetch<{ accessToken: string; user: AuthUser }>("/auth/login", {
        method: "POST", body: JSON.stringify({ email, password }),
      });
      localStorage.setItem("token", data.accessToken);
      onLogin(data.accessToken, data.user);
    } catch (e: any) {
      setError(e.message || "Login failed. Check your email and password.");
    } finally { setLoading(false); }
  };

  const handleRegister = async () => {
    if (!fullName || !email || !password || !confirmPassword) { setError("All fields are required"); return; }
    const pwErr = validatePassword(password);
    if (pwErr) { setError(pwErr); return; }
    if (password !== confirmPassword) { setError("Passwords do not match"); return; }
    setLoading(true); setError("");
    try {
      await apiFetch("/auth/register", {
        method: "POST", body: JSON.stringify({ full_name: fullName, email, password }),
      });
      setSuccess("Account created! You can now sign in.");
      setMode("login"); setPassword(""); setConfirmPassword("");
    } catch (e: any) {
      setError(e.message || "Registration failed");
    } finally { setLoading(false); }
  };

  const handleForgot = async () => {
    if (!email) { setError("Enter your email address"); return; }
    setLoading(true); setError("");
    // Simulate sending reset email (real implementation needs SMTP setup)
    await new Promise(r => setTimeout(r, 1000));
    setSuccess("If that email exists, a reset link has been sent.");
    setLoading(false);
  };

  const clearState = (m: AuthMode) => { setMode(m); setError(""); setSuccess(""); setPassword(""); setConfirmPassword(""); };

  const strengthPct = password.length === 0 ? 0 : Math.min(100, [
    password.length >= 8, /[A-Z]/.test(password), /[0-9]/.test(password), /[^A-Za-z0-9]/.test(password), password.length >= 12
  ].filter(Boolean).length * 20);
  const strengthColor = strengthPct <= 20 ? theme.danger : strengthPct <= 60 ? theme.warning : theme.success;
  const strengthLabel = strengthPct <= 20 ? "Weak" : strengthPct <= 60 ? "Fair" : strengthPct <= 80 ? "Good" : "Strong";

  return (
    <div style={{ minHeight: "100vh", background: theme.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ width: "100%", maxWidth: 440 }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ width: 60, height: 60, borderRadius: 18, background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, margin: "0 auto 16px", boxShadow: `0 8px 32px ${theme.primary}44` }}>⚡</div>
          <h1 style={{ color: theme.text, fontSize: 24, fontWeight: 700, margin: "0 0 6px" }}>MicroFinance</h1>
          <p style={{ color: theme.textMuted, fontSize: 13, margin: 0 }}>Fraud Detection & Management System</p>
        </div>

        <Card style={{ padding: "28px 28px" }}>
          {/* Tab switcher */}
          {mode !== "forgot" && (
            <div style={{ display: "flex", gap: 4, background: theme.bg, borderRadius: 10, padding: 4, marginBottom: 24 }}>
              {(["login", "register"] as AuthMode[]).map(m => (
                <button key={m} onClick={() => clearState(m)} style={{ flex: 1, padding: "8px", borderRadius: 7, border: "none", background: mode === m ? theme.card : "transparent", color: mode === m ? theme.text : theme.textMuted, fontSize: 13, fontWeight: mode === m ? 600 : 400, cursor: "pointer", transition: "all .15s", boxShadow: mode === m ? `0 1px 4px rgba(0,0,0,.3)` : "none" }}>
                  {m === "login" ? "Sign In" : "Register"}
                </button>
              ))}
            </div>
          )}

          {/* Success message */}
          {success && (
            <div style={{ background: theme.success + "15", border: `1px solid ${theme.success}44`, borderRadius: 8, padding: "10px 14px", color: theme.success, fontSize: 13, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
              ✅ {success}
            </div>
          )}

          {/* Error message */}
          {error && (
            <div style={{ background: theme.danger + "15", border: `1px solid ${theme.danger}44`, borderRadius: 8, padding: "10px 14px", color: theme.danger, fontSize: 13, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
              ⚠️ {error}
            </div>
          )}

          {/* LOGIN FORM */}
          {mode === "login" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <Input label="Email Address" type="email" placeholder="admin@microfinance.ph" value={email} onChange={setEmail} />
              <div>
                <PasswordInput label="Password" value={password} onChange={setPassword} />
                <div style={{ textAlign: "right", marginTop: 6 }}>
                  <span style={{ fontSize: 12, color: theme.primary, cursor: "pointer" }} onClick={() => clearState("forgot")}>Forgot password?</span>
                </div>
              </div>
              <Button onClick={handleLogin} disabled={loading}>{loading ? "Signing in..." : "Sign In"}</Button>
              <div style={{ textAlign: "center" }}>
                <span style={{ fontSize: 12, color: theme.textMuted }}>Demo mode? </span>
                <span style={{ fontSize: 12, color: theme.primary, cursor: "pointer" }} onClick={() => onLogin("demo", { id: "demo", email: "demo@demo.com", full_name: "Demo User" })}>
                  Continue with mock data →
                </span>
              </div>
            </div>
          )}

          {/* REGISTER FORM */}
          {mode === "register" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Input label="Full Name" placeholder="Juan Dela Cruz" value={fullName} onChange={setFullName} />
              <Input label="Email Address" type="email" placeholder="juan@email.com" value={email} onChange={setEmail} />
              <div>
                <PasswordInput label="Password" value={password} onChange={setPassword} placeholder="Min 8 chars, 1 uppercase, 1 number, 1 symbol" />
                {password.length > 0 && (
                  <div style={{ marginTop: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ fontSize: 11, color: theme.textMuted }}>Password strength</span>
                      <span style={{ fontSize: 11, color: strengthColor, fontWeight: 600 }}>{strengthLabel}</span>
                    </div>
                    <div style={{ height: 4, background: theme.cardBorder, borderRadius: 2 }}>
                      <div style={{ width: `${strengthPct}%`, height: "100%", background: strengthColor, borderRadius: 2, transition: "all .3s" }} />
                    </div>
                    <div style={{ fontSize: 11, color: theme.textMuted, marginTop: 6, display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {[["8+ chars", password.length >= 8], ["Uppercase", /[A-Z]/.test(password)], ["Number", /[0-9]/.test(password)], ["Symbol", /[^A-Za-z0-9]/.test(password)]].map(([label, ok]) => (
                        <span key={label as string} style={{ color: ok ? theme.success : theme.textMuted }}>
                          {ok ? "✓" : "○"} {label}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <PasswordInput label="Confirm Password" value={confirmPassword} onChange={setConfirmPassword} placeholder="Re-enter your password" />
              {confirmPassword.length > 0 && password !== confirmPassword && (
                <p style={{ fontSize: 12, color: theme.danger, margin: "-8px 0 0" }}>⚠️ Passwords do not match</p>
              )}
              <div style={{ background: theme.bg, borderRadius: 8, padding: "10px 12px", border: `1px solid ${theme.cardBorder}`, fontSize: 12, color: theme.textMuted }}>
                ℹ️ New accounts are assigned the <strong style={{ color: theme.text }}>Loan Officer</strong> role. Contact your admin to upgrade permissions.
              </div>
              <Button onClick={handleRegister} disabled={loading || (confirmPassword.length > 0 && password !== confirmPassword)}>
                {loading ? "Creating account..." : "Create Account"}
              </Button>
            </div>
          )}

          {/* FORGOT PASSWORD */}
          {mode === "forgot" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <button onClick={() => clearState("login")} style={{ background: "none", border: "none", color: theme.primary, cursor: "pointer", fontSize: 13, padding: 0, marginBottom: 16 }}>← Back to sign in</button>
                <h2 style={{ color: theme.text, fontSize: 16, fontWeight: 600, margin: "0 0 6px" }}>Reset your password</h2>
                <p style={{ color: theme.textMuted, fontSize: 13, margin: 0 }}>Enter your email and we'll send you a reset link.</p>
              </div>
              <Input label="Email Address" type="email" placeholder="your@email.com" value={email} onChange={setEmail} />
              <Button onClick={handleForgot} disabled={loading}>{loading ? "Sending..." : "Send Reset Link"}</Button>
            </div>
          )}
        </Card>

        <p style={{ textAlign: "center", fontSize: 12, color: theme.textDim, marginTop: 20 }}>
          🔒 Secured with JWT · bcrypt · Rate limiting
        </p>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
// DASHBOARD VIEW
// ─────────────────────────────────────────────

const DashboardView: React.FC = () => {
  const [report, setReport] = useState<PortfolioReport | null>(null);
  const [loans, setLoans] = useState<Loan[]>(MOCK_LOANS);
  const [alerts, setAlerts] = useState<FraudAlert[]>(MOCK_FRAUD);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token || token === "demo") { setLoading(false); return; }
    Promise.all([
      apiFetch<PortfolioReport>("/reports/portfolio"),
      apiFetch<{ data: Loan[] }>("/loans"),
      apiFetch<{ data: FraudAlert[] }>("/fraud/alerts"),
    ]).then(([r, l, a]) => {
      setReport(r);
      if (l.data?.length) setLoans(l.data);
      if (a.data?.length) setAlerts(a.data);
    }).catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const totalPortfolio = report?.summary.totalPortfolio ?? loans.filter(l => l.status === "active").reduce((s, l) => s + l.outstanding_balance, 0);
  const totalClients = report?.summary.totalClients ?? MOCK_CLIENTS.length;
  const activeLoans = report?.summary.activeLoans ?? loans.filter(l => l.status === "active").length;
  const openAlerts = report?.summary.openFraudAlerts ?? alerts.filter(a => a.status === "open").length;

  const loanStatusPie = report
    ? report.loansByStatus.map(([name, value]) => ({ name, value, color: statusColors[name] || theme.textMuted }))
    : [{ name: "Active", value: 3, color: theme.primary }, { name: "Completed", value: 1, color: theme.success }, { name: "Pending", value: 1, color: theme.warning }, { name: "Defaulted", value: 1, color: theme.danger }];

  if (loading) return <Spinner />;
  return (
    <div>
      {error && <ErrorBanner msg={error} />}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>Dashboard</h1>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>Overview · {new Date().toLocaleDateString("en-PH", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 20 }}>
        <Stat label="Active Portfolio" value={fmtShort(totalPortfolio)} sub="+8.2% vs last month" color={theme.primary} icon="💰" />
        <Stat label="Total Clients" value={String(totalClients)} sub="3 pending KYC" color={theme.secondary} icon="👥" />
        <Stat label="Active Loans" value={String(activeLoans)} sub={`${loans.filter(l => l.status === "defaulted").length} defaulted`} color={theme.success} icon="📋" />
        <Stat label="Fraud Alerts" value={String(openAlerts)} sub="Review required" color={theme.danger} icon="⚠️" />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
        <Card>
          <p style={{ fontSize: 13, fontWeight: 600, color: theme.text, margin: "0 0 16px" }}>Monthly Disbursements vs Collections</p>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={MONTHLY_DATA}>
              <defs>
                <linearGradient id="gD" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={theme.primary} stopOpacity={0.3} /><stop offset="95%" stopColor={theme.primary} stopOpacity={0} /></linearGradient>
                <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={theme.success} stopOpacity={0.3} /><stop offset="95%" stopColor={theme.success} stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={theme.cardBorder} />
              <XAxis dataKey="month" stroke={theme.textMuted} tick={{ fontSize: 11 }} />
              <YAxis stroke={theme.textMuted} tick={{ fontSize: 11 }} tickFormatter={v => `₱${(v / 1000).toFixed(0)}K`} />
              <Tooltip contentStyle={{ background: theme.card, border: `1px solid ${theme.cardBorder}`, borderRadius: 8 }} formatter={(v: number) => [fmt(v)]} />
              <Area type="monotone" dataKey="disbursements" stroke={theme.primary} fill="url(#gD)" strokeWidth={2} name="Disbursements" />
              <Area type="monotone" dataKey="collections" stroke={theme.success} fill="url(#gC)" strokeWidth={2} name="Collections" />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>
        <Card>
          <p style={{ fontSize: 13, fontWeight: 600, color: theme.text, margin: "0 0 16px" }}>Loan Portfolio by Status</p>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <ResponsiveContainer width="60%" height={200}>
              <PieChart>
                <Pie data={loanStatusPie} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                  {loanStatusPie.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: theme.card, border: `1px solid ${theme.cardBorder}`, borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {loanStatusPie.map(item => (
                <div key={item.name} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 10, height: 10, borderRadius: 2, background: item.color }} />
                  <span style={{ fontSize: 12, color: theme.textMuted }}>{item.name}</span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: theme.text, marginLeft: "auto" }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 20 }}>
        <Card>
          <p style={{ fontSize: 13, fontWeight: 600, color: theme.text, margin: "0 0 16px" }}>Weekly Repayment Performance</p>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={REPAYMENT_DATA}>
              <CartesianGrid strokeDasharray="3 3" stroke={theme.cardBorder} />
              <XAxis dataKey="week" stroke={theme.textMuted} tick={{ fontSize: 11 }} />
              <YAxis stroke={theme.textMuted} tick={{ fontSize: 11 }} tickFormatter={v => `₱${(v / 1000).toFixed(0)}K`} />
              <Tooltip contentStyle={{ background: theme.card, border: `1px solid ${theme.cardBorder}`, borderRadius: 8 }} formatter={(v: number) => [fmt(v)]} />
              <Bar dataKey="paid" fill={theme.success} radius={[4, 4, 0, 0]} name="Paid" />
              <Bar dataKey="overdue" fill={theme.danger} radius={[4, 4, 0, 0]} name="Overdue" />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: theme.text, margin: 0 }}>🔔 Recent Fraud Alerts</p>
            <Badge label={`${openAlerts} open`} color={theme.danger} />
          </div>
          {alerts.slice(0, 3).map(alert => (
            <div key={alert.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 0", borderBottom: `1px solid ${theme.cardBorder}44` }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: severityColors[alert.severity], marginTop: 5, flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: theme.text }}>{alert.client_name}</span>
                  <Badge label={alert.severity} color={severityColors[alert.severity]} />
                </div>
                <p style={{ fontSize: 11, color: theme.textMuted, margin: "2px 0 0" }}>{alert.description}</p>
              </div>
            </div>
          ))}
        </Card>
      </div>
      <Card>
        <p style={{ fontSize: 13, fontWeight: 600, color: theme.text, margin: "0 0 16px" }}>Recent Loan Activity</p>
        <Table columns={["Loan Code", "Client", "Principal", "Outstanding", "Status", "Product"]}>
          {loans.slice(0, 5).map(loan => (
            <TR key={loan.id}>
              <TD bold>{loan.loan_code}</TD>
              <TD>{loan.client_name}</TD>
              <TD>{fmt(loan.principal)}</TD>
              <TD bold>{fmt(loan.outstanding_balance)}</TD>
              <TD><Badge label={loan.status} color={statusColors[loan.status] || theme.textMuted} /></TD>
              <TD>{loan.product_type}</TD>
            </TR>
          ))}
        </Table>
      </Card>
    </div>
  );
};

// ─────────────────────────────────────────────
// MODAL WRAPPER
// ─────────────────────────────────────────────

const Modal: React.FC<{ title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }> = ({ title, subtitle, onClose, children }) => (
  <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.7)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={onClose}>
    <div style={{ background: "#1a2332", border: `1px solid ${theme.cardBorder}`, borderRadius: 16, padding: 28, width: "100%", maxWidth: 560, maxHeight: "90vh", overflowY: "auto" }} onClick={e => e.stopPropagation()}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div>
          <h2 style={{ color: theme.text, fontSize: 16, fontWeight: 600, margin: 0 }}>{title}</h2>
          {subtitle && <p style={{ color: theme.textMuted, fontSize: 13, margin: "4px 0 0" }}>{subtitle}</p>}
        </div>
        <button onClick={onClose} style={{ background: "none", border: "none", color: theme.textMuted, cursor: "pointer", fontSize: 18, lineHeight: 1 }}>✕</button>
      </div>
      {children}
    </div>
  </div>
);

const FormRow: React.FC<{ children: React.ReactNode; cols?: number }> = ({ children, cols = 2 }) => (
  <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 12, marginBottom: 12 }}>{children}</div>
);

// ─────────────────────────────────────────────
// CLIENTS VIEW
// ─────────────────────────────────────────────

const ClientsView: React.FC = () => {
  const [clients, setClients] = useState<Client[]>(MOCK_CLIENTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("");
  const [modal, setModal] = useState<"add" | "edit" | "view" | null>(null);
  const [selected, setSelected] = useState<Client | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({ full_name: "", national_id: "", phone: "", email: "", address: "", gender: "Male", birth_date: "", risk_level: "low" });

  const fetchClients = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token || token === "demo") { setLoading(false); return; }
    try {
      const data = await apiFetch<{ data: Client[] }>("/clients");
      if (data.data?.length) setClients(data.data);
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchClients(); }, [fetchClients]);

  const openAdd = () => { setForm({ full_name: "", national_id: "", phone: "", email: "", address: "", gender: "Male", birth_date: "", risk_level: "low" }); setSelected(null); setModal("add"); };
  const openEdit = (c: Client) => { setSelected(c); setForm({ full_name: c.full_name, national_id: c.national_id, phone: c.phone, email: c.email, address: "", gender: "Male", birth_date: "", risk_level: c.risk_level }); setModal("edit"); };
  const openView = (c: Client) => { setSelected(c); setModal("view"); };

  const saveClient = async () => {
    if (!form.full_name || !form.phone || !form.email) { alert("Name, phone and email are required"); return; }
    setSaving(true);
    try {
      const token = localStorage.getItem("token");
      if (!token || token === "demo") {
        // Demo mode: add locally
        const newClient: Client = { id: Date.now().toString(), client_code: `CLT-${String(clients.length + 1).padStart(4, "0")}`, credit_score: 600, kyc_status: "pending", created_at: new Date().toISOString(), ...form } as any;
        setClients(prev => [...prev, newClient]);
      } else {
        if (modal === "edit" && selected) {
          await apiFetch(`/clients/${selected.id}`, { method: "PUT", body: JSON.stringify(form) });
        } else {
          await apiFetch("/clients", { method: "POST", body: JSON.stringify(form) });
        }
        fetchClients();
      }
      setModal(null);
    } catch (e: any) { alert("Error: " + e.message); }
    finally { setSaving(false); }
  };

  const deleteClient = async (c: Client) => {
    if (!confirm(`Delete client ${c.full_name}? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      const token = localStorage.getItem("token");
      if (!token || token === "demo") {
        setClients(prev => prev.filter(cl => cl.id !== c.id));
      } else {
        await apiFetch(`/clients/${c.id}`, { method: "DELETE" });
        fetchClients();
      }
      setModal(null);
    } catch (e: any) { alert("Error: " + e.message); }
    finally { setDeleting(false); }
  };

  const filtered = useMemo(() =>
    clients.filter(c =>
      (search === "" || c.full_name.toLowerCase().includes(search.toLowerCase()) || (c.client_code || "").includes(search)) &&
      (riskFilter === "" || c.risk_level === riskFilter)
    ), [clients, search, riskFilter]);

  if (loading) return <Spinner />;
  return (
    <div>
      {error && <ErrorBanner msg={error} />}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>Clients</h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>{clients.length} total registered clients</p>
        </div>
        <Button onClick={openAdd}>+ New Client</Button>
      </div>
      <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
        <div style={{ flex: 1 }}><Input placeholder="Search by name or client code..." value={search} onChange={setSearch} /></div>
        <Select value={riskFilter} onChange={setRiskFilter} options={[{ value: "", label: "All Risk Levels" }, { value: "low", label: "Low Risk" }, { value: "medium", label: "Medium Risk" }, { value: "high", label: "High Risk" }]} />
      </div>
      <Card>
        <Table columns={["Client Code", "Name", "Phone", "Email", "Credit Score", "Risk", "KYC", "Actions"]}>
          {filtered.map(c => (
            <TR key={c.id}>
              <TD bold><span style={{ color: theme.primary, fontFamily: "monospace", fontSize: 12 }}>{c.client_code}</span></TD>
              <TD bold>{c.full_name}</TD>
              <TD>{c.phone}</TD>
              <TD>{c.email}</TD>
              <TD><CreditBar score={c.credit_score} /></TD>
              <TD><Badge label={c.risk_level} color={c.risk_level === "low" ? theme.success : c.risk_level === "medium" ? theme.warning : theme.danger} /></TD>
              <TD><Badge label={c.kyc_status} color={statusColors[c.kyc_status] || theme.textMuted} /></TD>
              <TD>
                <div style={{ display: "flex", gap: 6 }}>
                  <Button size="sm" variant="ghost" onClick={() => openView(c)}>View</Button>
                  <Button size="sm" variant="ghost" onClick={() => openEdit(c)}>Edit</Button>
                  <Button size="sm" variant="danger" onClick={() => deleteClient(c)}>Del</Button>
                </div>
              </TD>
            </TR>
          ))}
        </Table>
      </Card>

      {/* ADD / EDIT MODAL */}
      {(modal === "add" || modal === "edit") && (
        <Modal title={modal === "add" ? "Register New Client" : "Edit Client"} subtitle="All required fields are marked with *" onClose={() => setModal(null)}>
          <FormRow cols={2}>
            <Input label="Full Name *" placeholder="Maria Santos" value={form.full_name} onChange={v => setForm({ ...form, full_name: v })} />
            <Input label="National ID *" placeholder="123-456-789" value={form.national_id} onChange={v => setForm({ ...form, national_id: v })} />
          </FormRow>
          <FormRow cols={2}>
            <Input label="Phone *" placeholder="09171234567" value={form.phone} onChange={v => setForm({ ...form, phone: v })} />
            <Input label="Email *" type="email" placeholder="client@email.com" value={form.email} onChange={v => setForm({ ...form, email: v })} />
          </FormRow>
          <FormRow cols={2}>
            <Input label="Date of Birth" type="date" value={form.birth_date} onChange={v => setForm({ ...form, birth_date: v })} />
            <Select label="Gender" value={form.gender} onChange={v => setForm({ ...form, gender: v })} options={[{ value: "Male", label: "Male" }, { value: "Female", label: "Female" }, { value: "Other", label: "Other" }]} />
          </FormRow>
          <FormRow cols={2}>
            <Input label="Address" placeholder="123 Rizal St., Quezon City" value={form.address} onChange={v => setForm({ ...form, address: v })} />
            <Select label="Risk Level" value={form.risk_level} onChange={v => setForm({ ...form, risk_level: v })} options={[{ value: "low", label: "Low Risk" }, { value: "medium", label: "Medium Risk" }, { value: "high", label: "High Risk" }]} />
          </FormRow>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <Button onClick={saveClient} disabled={saving}>{saving ? "Saving..." : modal === "add" ? "Register Client" : "Save Changes"}</Button>
            <Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button>
          </div>
        </Modal>
      )}

      {/* VIEW MODAL */}
      {modal === "view" && selected && (
        <Modal title={selected.full_name} subtitle={selected.client_code} onClose={() => setModal(null)}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {[
              ["Client Code", selected.client_code], ["National ID", selected.national_id],
              ["Phone", selected.phone], ["Email", selected.email],
              ["Credit Score", String(selected.credit_score)], ["Risk Level", selected.risk_level],
              ["KYC Status", selected.kyc_status], ["Member Since", fmtDate(selected.created_at)],
            ].map(([k, v]) => (
              <div key={k} style={{ background: theme.bg, borderRadius: 8, padding: "10px 12px", border: `1px solid ${theme.cardBorder}` }}>
                <p style={{ margin: 0, fontSize: 11, color: theme.textMuted, textTransform: "uppercase", letterSpacing: "0.05em" }}>{k}</p>
                <p style={{ margin: "4px 0 0", fontSize: 14, fontWeight: 500, color: theme.text }}>{v}</p>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <Button onClick={() => openEdit(selected)}>Edit Client</Button>
            <Button variant="danger" onClick={() => deleteClient(selected)} disabled={deleting}>{deleting ? "Deleting..." : "Delete"}</Button>
            <Button variant="ghost" onClick={() => setModal(null)}>Close</Button>
          </div>
        </Modal>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────
// LOANS VIEW
// ─────────────────────────────────────────────

const LoansView: React.FC = () => {
  const [loans, setLoans] = useState<Loan[]>(MOCK_LOANS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [modal, setModal] = useState<"add" | "view" | "edit" | null>(null);
  const [selected, setSelected] = useState<Loan | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ client_id: "", client_name: "", principal: "50000", interest_rate: "0.02", term_months: "12", product_type: "regular", purpose: "" });

  const fetchLoans = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token || token === "demo") { setLoading(false); return; }
    try {
      const data = await apiFetch<{ data: Loan[] }>("/loans");
      if (data.data?.length) setLoans(data.data);
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchLoans(); }, [fetchLoans]);

  const p = parseFloat(form.principal) || 0;
  const r = parseFloat(form.interest_rate) || 0;
  const n = parseInt(form.term_months) || 12;
  const monthly = r === 0 ? p / n : p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
  const totalPayable = monthly * n;
  const totalInterest = totalPayable - p;

  const saveLoan = async () => {
    if (!form.client_name || !form.principal) { alert("Client name and principal are required"); return; }
    setSaving(true);
    try {
      const token = localStorage.getItem("token");
      if (!token || token === "demo") {
        const newLoan: Loan = {
          id: Date.now().toString(),
          loan_code: `LN-${new Date().getFullYear()}-${String(loans.length + 1).padStart(4, "0")}`,
          client_id: form.client_id || Date.now().toString(),
          client_name: form.client_name,
          principal: p, interest_rate: r, term_months: n,
          outstanding_balance: p, status: "pending",
          product_type: form.product_type, created_at: new Date().toISOString(),
        };
        setLoans(prev => [...prev, newLoan]);
      } else {
        if (modal === "edit" && selected) {
          await apiFetch(`/loans/${selected.id}/status`, { method: "PUT", body: JSON.stringify({ status: selected.status }) });
        } else {
          await apiFetch("/loans", { method: "POST", body: JSON.stringify({ ...form, principal: p, interest_rate: r, term_months: n }) });
        }
        fetchLoans();
      }
      setModal(null);
    } catch (e: any) { alert("Error: " + e.message); }
    finally { setSaving(false); }
  };

  const updateStatus = async (loan: Loan, status: string) => {
    const token = localStorage.getItem("token");
    if (!token || token === "demo") {
      setLoans(prev => prev.map(l => l.id === loan.id ? { ...l, status: status as LoanStatus } : l));
      setModal(null); return;
    }
    try {
      await apiFetch(`/loans/${loan.id}/status`, { method: "PUT", body: JSON.stringify({ status }) });
      fetchLoans(); setModal(null);
    } catch (e: any) { alert("Error: " + e.message); }
  };

  const filtered = statusFilter ? loans.filter(l => l.status === statusFilter) : loans;
  if (loading) return <Spinner />;

  return (
    <div>
      {error && <ErrorBanner msg={error} />}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>Loans</h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>{loans.length} total · {fmtShort(loans.reduce((s, l) => s + l.outstanding_balance, 0))} outstanding</p>
        </div>
        <Button onClick={() => { setForm({ client_id: "", client_name: "", principal: "50000", interest_rate: "0.02", term_months: "12", product_type: "regular", purpose: "" }); setModal("add"); }}>+ New Loan</Button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 20 }}>
        {(["active", "pending", "completed", "defaulted"] as LoanStatus[]).map(s => (
          <Stat key={s} label={s} value={String(loans.filter(l => l.status === s).length)} color={statusColors[s]} />
        ))}
      </div>
      <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
        <Select value={statusFilter} onChange={setStatusFilter} options={[{ value: "", label: "All Status" }, { value: "active", label: "Active" }, { value: "pending", label: "Pending" }, { value: "completed", label: "Completed" }, { value: "defaulted", label: "Defaulted" }]} />
      </div>
      <Card>
        <Table columns={["Loan Code", "Client", "Principal", "Outstanding", "Rate", "Term", "Status", "Actions"]}>
          {filtered.map(l => (
            <TR key={l.id}>
              <TD bold><span style={{ color: theme.primary, fontFamily: "monospace", fontSize: 12 }}>{l.loan_code}</span></TD>
              <TD>{l.client_name}</TD>
              <TD>{fmt(l.principal)}</TD>
              <TD bold>{fmt(l.outstanding_balance)}</TD>
              <TD>{(l.interest_rate * 100).toFixed(1)}%/mo</TD>
              <TD>{l.term_months} mo</TD>
              <TD><Badge label={l.status} color={statusColors[l.status] || theme.textMuted} /></TD>
              <TD>
                <div style={{ display: "flex", gap: 6 }}>
                  <Button size="sm" variant="ghost" onClick={() => { setSelected(l); setModal("view"); }}>View</Button>
                  {l.status === "pending" && <Button size="sm" onClick={() => updateStatus(l, "active")}>Approve</Button>}
                </div>
              </TD>
            </TR>
          ))}
        </Table>
      </Card>

      {/* ADD LOAN MODAL */}
      {modal === "add" && (
        <Modal title="Create New Loan" subtitle="Auto-generates repayment schedule on approval" onClose={() => setModal(null)}>
          <FormRow cols={2}>
            <Input label="Client Name *" placeholder="Maria Santos" value={form.client_name} onChange={v => setForm({ ...form, client_name: v })} />
            <Select label="Product Type" value={form.product_type} onChange={v => setForm({ ...form, product_type: v })} options={[{ value: "regular", label: "Regular" }, { value: "business", label: "Business Loan" }, { value: "emergency", label: "Emergency Loan" }, { value: "agricultural", label: "Agricultural" }]} />
          </FormRow>
          <FormRow cols={3}>
            <Input label="Principal (₱) *" type="number" placeholder="50000" value={form.principal} onChange={v => setForm({ ...form, principal: v })} />
            <Input label="Interest Rate/mo" type="number" placeholder="0.02" value={form.interest_rate} onChange={v => setForm({ ...form, interest_rate: v })} />
            <Input label="Term (months)" type="number" placeholder="12" value={form.term_months} onChange={v => setForm({ ...form, term_months: v })} />
          </FormRow>
          <Input label="Loan Purpose" placeholder="Working capital, home improvement, etc." value={form.purpose} onChange={v => setForm({ ...form, purpose: v })} />
          
          {/* Amortization preview */}
          <div style={{ background: theme.bg, borderRadius: 10, padding: 16, border: `1px solid ${theme.primary}33`, marginTop: 12 }}>
            <p style={{ fontSize: 12, color: theme.primary, fontWeight: 600, margin: "0 0 12px", textTransform: "uppercase", letterSpacing: "0.05em" }}>📊 Amortization Preview</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
              {[["Monthly Payment", fmt(monthly), theme.primary], ["Total Interest", fmt(totalInterest), theme.warning], ["Total Payable", fmt(totalPayable), theme.text]].map(([label, value, color]) => (
                <div key={label as string} style={{ textAlign: "center" }}>
                  <p style={{ fontSize: 11, color: theme.textMuted, margin: "0 0 4px" }}>{label}</p>
                  <p style={{ fontSize: 18, fontWeight: 700, color: color as string, margin: 0 }}>{value}</p>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <Button onClick={saveLoan} disabled={saving}>{saving ? "Submitting..." : "Submit for Approval"}</Button>
            <Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button>
          </div>
        </Modal>
      )}

      {/* VIEW LOAN MODAL */}
      {modal === "view" && selected && (
        <Modal title={selected.loan_code} subtitle={`${selected.client_name} · ${selected.product_type}`} onClose={() => setModal(null)}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
            {[
              ["Principal", fmt(selected.principal)], ["Outstanding Balance", fmt(selected.outstanding_balance)],
              ["Interest Rate", `${(selected.interest_rate * 100).toFixed(1)}% / month`], ["Term", `${selected.term_months} months`],
              ["Status", selected.status], ["Disbursed", selected.disbursed_at ? fmtDate(selected.disbursed_at) : "Pending"],
              ["Created", fmtDate(selected.created_at)], ["Product", selected.product_type],
            ].map(([k, v]) => (
              <div key={k} style={{ background: theme.bg, borderRadius: 8, padding: "10px 12px", border: `1px solid ${theme.cardBorder}` }}>
                <p style={{ margin: 0, fontSize: 11, color: theme.textMuted, textTransform: "uppercase" }}>{k}</p>
                <p style={{ margin: "4px 0 0", fontSize: 13, fontWeight: 500, color: theme.text }}>{v}</p>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {selected.status === "pending" && <Button onClick={() => updateStatus(selected, "active")}>✅ Approve</Button>}
            {selected.status === "active" && <Button variant="danger" onClick={() => updateStatus(selected, "defaulted")}>Mark Defaulted</Button>}
            {selected.status === "active" && <Button variant="secondary" onClick={() => updateStatus(selected, "completed")}>Mark Completed</Button>}
            <Button variant="ghost" onClick={() => setModal(null)}>Close</Button>
          </div>
        </Modal>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────
// SAVINGS VIEW
// ─────────────────────────────────────────────

const SavingsView: React.FC = () => {
  const [accounts, setAccounts] = useState<SavingsAccount[]>([
    { id: "1", account_number: "SAV-00001", client: "Maria Santos", balance: 15250, type: "regular", status: "active", opened_at: "2024-01-20" },
    { id: "2", account_number: "SAV-00002", client: "Pedro Lim", balance: 42800, type: "time_deposit", status: "active", opened_at: "2024-03-01" },
    { id: "3", account_number: "SAV-00003", client: "Rosa Garcia", balance: 8100, type: "emergency", status: "active", opened_at: "2024-02-15" },
    { id: "4", account_number: "SAV-00004", client: "Jose Reyes", balance: 3200, type: "regular", status: "frozen", opened_at: "2024-02-01" },
  ]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token || token === "demo") { setLoading(false); return; }
    apiFetch<{ data: SavingsAccount[] }>("/savings")
      .then(d => { if (d.data?.length) setAccounts(d.data); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;
  return (
    <div>
      {error && <ErrorBanner msg={error} />}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>Savings Accounts</h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>Total deposits: {fmtShort(accounts.reduce((s, a) => s + a.balance, 0))}</p>
        </div>
        <Button>+ Open Account</Button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginBottom: 20 }}>
        <Stat label="Active Accounts" value={String(accounts.filter(a => a.status === "active").length)} color={theme.primary} />
        <Stat label="Total Deposits" value={fmtShort(accounts.reduce((s, a) => s + a.balance, 0))} color={theme.success} />
        <Stat label="Frozen Accounts" value={String(accounts.filter(a => a.status === "frozen").length)} color={theme.danger} />
      </div>
      <Card>
        <Table columns={["Account No.", "Client", "Type", "Balance", "Status", "Opened"]}>
          {accounts.map(acc => (
            <TR key={acc.id}>
              <TD bold><span style={{ color: theme.primary, fontFamily: "monospace", fontSize: 12 }}>{acc.account_number}</span></TD>
              <TD>{acc.client}</TD>
              <TD><Badge label={acc.type} color={theme.secondary} /></TD>
              <TD bold>{fmt(acc.balance)}</TD>
              <TD><Badge label={acc.status} color={statusColors[acc.status] || theme.textMuted} /></TD>
              <TD>{fmtDate(acc.opened_at)}</TD>
            </TR>
          ))}
        </Table>
      </Card>
    </div>
  );
};

// ─────────────────────────────────────────────
// REPAYMENTS VIEW
// ─────────────────────────────────────────────

const RepaymentsView: React.FC = () => {
  const [schedule, setSchedule] = useState<Repayment[]>([
    { id: "1", loan_code: "LN-2024-0001", client: "Maria Santos", installment: 3, amount_due: 4480, amount_paid: 4480, due_date: "2024-03-20", status: "paid" },
    { id: "2", loan_code: "LN-2024-0002", client: "Jose Reyes", installment: 2, amount_due: 5750, amount_paid: 0, due_date: "2024-03-15", status: "overdue" },
    { id: "3", loan_code: "LN-2024-0003", client: "Pedro Lim", installment: 1, amount_due: 9540, amount_paid: 0, due_date: "2024-04-05", status: "pending" },
    { id: "4", loan_code: "LN-2024-0001", client: "Maria Santos", installment: 4, amount_due: 4480, amount_paid: 0, due_date: "2024-04-20", status: "pending" },
  ]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<"record" | null>(null);
  const [selected, setSelected] = useState<Repayment | null>(null);
  const [saving, setSaving] = useState(false);
  const [payForm, setPayForm] = useState({ amount_paid: "", payment_date: new Date().toISOString().split("T")[0], payment_method: "cash", notes: "" });

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token || token === "demo") { setLoading(false); return; }
    apiFetch<{ data: Repayment[] }>("/repayments")
      .then(d => { if (d.data?.length) setSchedule(d.data); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const openRecord = (r: Repayment) => {
    setSelected(r);
    setPayForm({ amount_paid: String(r.amount_due), payment_date: new Date().toISOString().split("T")[0], payment_method: "cash", notes: "" });
    setModal("record");
  };

  const recordPayment = async () => {
    if (!payForm.amount_paid) { alert("Amount is required"); return; }
    setSaving(true);
    try {
      const token = localStorage.getItem("token");
      if (!token || token === "demo") {
        setSchedule(prev => prev.map(r => r.id === selected?.id ? { ...r, amount_paid: parseFloat(payForm.amount_paid), status: parseFloat(payForm.amount_paid) >= r.amount_due ? "paid" : "partial" } : r));
      } else {
        await apiFetch("/repayments", { method: "POST", body: JSON.stringify({ repayment_id: selected?.id, ...payForm, amount_paid: parseFloat(payForm.amount_paid) }) });
      }
      setModal(null);
    } catch (e: any) { alert("Error: " + e.message); }
    finally { setSaving(false); }
  };

  if (loading) return <Spinner />;
  return (
    <div>
      {error && <ErrorBanner msg={error} />}
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>Repayments</h1>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>Track collections and overdue installments</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 20 }}>
        <Stat label="Due This Week" value={fmtShort(schedule.filter(r => r.status === "pending").reduce((s, r) => s + r.amount_due, 0))} color={theme.primary} />
        <Stat label="Overdue" value={fmtShort(schedule.filter(r => r.status === "overdue").reduce((s, r) => s + r.amount_due, 0))} color={theme.danger} />
        <Stat label="Collected" value={fmtShort(schedule.filter(r => r.status === "paid").reduce((s, r) => s + r.amount_paid, 0))} color={theme.success} />
        <Stat label="Collection Rate" value={`${Math.round(schedule.filter(r => r.status === "paid").length / schedule.length * 100)}%`} color={theme.secondary} />
      </div>
      <Card>
        <Table columns={["Loan Code", "Client", "Installment #", "Amount Due", "Paid", "Due Date", "Status", "Action"]}>
          {schedule.map(r => (
            <TR key={r.id}>
              <TD bold><span style={{ color: theme.primary, fontFamily: "monospace", fontSize: 12 }}>{r.loan_code}</span></TD>
              <TD>{r.client}</TD>
              <TD>#{r.installment}</TD>
              <TD bold>{fmt(r.amount_due)}</TD>
              <TD><span style={{ color: r.amount_paid > 0 ? theme.success : theme.textMuted }}>{r.amount_paid > 0 ? fmt(r.amount_paid) : "—"}</span></TD>
              <TD><span style={{ color: r.status === "overdue" ? theme.danger : theme.textMuted }}>{fmtDate(r.due_date)}</span></TD>
              <TD><Badge label={r.status} color={statusColors[r.status] || theme.textMuted} /></TD>
              <TD>
                {(r.status === "pending" || r.status === "overdue") ? (
                  <Button size="sm" onClick={() => openRecord(r)}>Record Payment</Button>
                ) : <span style={{ fontSize: 12, color: theme.success }}>✓ Paid</span>}
              </TD>
            </TR>
          ))}
        </Table>
      </Card>

      {/* RECORD PAYMENT MODAL */}
      {modal === "record" && selected && (
        <Modal title="Record Payment" subtitle={`${selected.loan_code} · ${selected.client} · Installment #${selected.installment}`} onClose={() => setModal(null)}>
          <div style={{ background: theme.bg, borderRadius: 8, padding: 12, border: `1px solid ${theme.cardBorder}`, marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
              <span style={{ color: theme.textMuted }}>Amount Due</span>
              <span style={{ color: theme.text, fontWeight: 700 }}>{fmt(selected.amount_due)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginTop: 6 }}>
              <span style={{ color: theme.textMuted }}>Due Date</span>
              <span style={{ color: selected.status === "overdue" ? theme.danger : theme.text }}>{fmtDate(selected.due_date)}</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <Input label="Amount Paid (₱) *" type="number" placeholder={String(selected.amount_due)} value={payForm.amount_paid} onChange={v => setPayForm({ ...payForm, amount_paid: v })} />
            {parseFloat(payForm.amount_paid) > 0 && parseFloat(payForm.amount_paid) < selected.amount_due && (
              <div style={{ background: theme.warning + "15", border: `1px solid ${theme.warning}44`, borderRadius: 8, padding: "8px 12px", fontSize: 12, color: theme.warning }}>
                ⚠️ Partial payment — {fmt(selected.amount_due - parseFloat(payForm.amount_paid))} will remain outstanding
              </div>
            )}
            <Input label="Payment Date" type="date" value={payForm.payment_date} onChange={v => setPayForm({ ...payForm, payment_date: v })} />
            <Select label="Payment Method" value={payForm.payment_method} onChange={v => setPayForm({ ...payForm, payment_method: v })} options={[{ value: "cash", label: "Cash" }, { value: "gcash", label: "GCash" }, { value: "bank_transfer", label: "Bank Transfer" }, { value: "check", label: "Check" }]} />
            <Input label="Notes (optional)" placeholder="Any remarks about this payment" value={payForm.notes} onChange={v => setPayForm({ ...payForm, notes: v })} />
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <Button onClick={recordPayment} disabled={saving}>{saving ? "Recording..." : "Confirm Payment"}</Button>
            <Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button>
          </div>
        </Modal>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────
// FRAUD MONITOR VIEW
// ─────────────────────────────────────────────

const FraudView: React.FC = () => {
  const [alerts, setAlerts] = useState<FraudAlert[]>(MOCK_FRAUD);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<FraudAlert | null>(null);
  const [resolving, setResolving] = useState(false);

  const fetchAlerts = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token || token === "demo") { setLoading(false); return; }
    try {
      const data = await apiFetch<{ data: FraudAlert[] }>("/fraud/alerts");
      if (data.data?.length) setAlerts(data.data);
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchAlerts(); }, [fetchAlerts]);

  const resolveAlert = async (id: string, status: string) => {
    setResolving(true);
    try {
      await apiFetch(`/fraud/alerts/${id}/resolve`, { method: "PUT", body: JSON.stringify({ status, resolution_notes: `Marked as ${status}` }) });
      setSelected(null);
      fetchAlerts();
    } catch (e: any) { alert("Error: " + e.message); }
    finally { setResolving(false); }
  };

  if (loading) return <Spinner />;
  return (
    <div>
      {error && <ErrorBanner msg={error} />}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>Fraud Monitor</h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>{alerts.filter(a => a.status === "open").length} active alerts requiring action</p>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 20 }}>
        <Stat label="Critical" value={String(alerts.filter(a => a.severity === "critical").length)} color={theme.danger} icon="🚨" />
        <Stat label="High Risk" value={String(alerts.filter(a => a.severity === "high").length)} color={theme.warning} icon="⚠️" />
        <Stat label="Medium Risk" value={String(alerts.filter(a => a.severity === "medium").length)} color={theme.secondary} icon="🔔" />
        <Stat label="Resolved" value={String(alerts.filter(a => a.status === "resolved").length)} color={theme.success} icon="✅" />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: selected ? "1fr 340px" : "1fr", gap: 16 }}>
        <Card>
          <Table columns={["Rule", "Client", "Amount", "Risk Score", "Severity", "Status", "Detected", "Action"]}>
            {alerts.map(a => (
              <TR key={a.id} onClick={() => setSelected(a)}>
                <TD bold><span style={{ fontFamily: "monospace", fontSize: 11 }}>{a.rule_triggered}</span></TD>
                <TD>{a.client_name}</TD>
                <TD>{a.amount ? fmt(a.amount) : "—"}</TD>
                <TD><div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <div style={{ flex: 1, height: 4, background: theme.cardBorder, borderRadius: 2 }}>
                    <div style={{ width: `${a.risk_score}%`, height: "100%", background: severityColors[a.severity], borderRadius: 2 }} />
                  </div>
                  <span style={{ fontSize: 11, color: severityColors[a.severity], fontWeight: 600 }}>{a.risk_score}</span>
                </div></TD>
                <TD><Badge label={a.severity} color={severityColors[a.severity]} /></TD>
                <TD><Badge label={a.status} color={statusColors[a.status] || theme.textMuted} /></TD>
                <TD>{fmtDate(a.detected_at)}</TD>
                <TD><Button size="sm" variant="ghost">Investigate →</Button></TD>
              </TR>
            ))}
          </Table>
        </Card>
        {selected && (
          <Card>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: theme.text }}>Investigation</p>
              <button onClick={() => setSelected(null)} style={{ background: "none", border: "none", color: theme.textMuted, cursor: "pointer", fontSize: 16 }}>✕</button>
            </div>
            <div style={{ background: severityColors[selected.severity] + "11", border: `1px solid ${severityColors[selected.severity]}44`, borderRadius: 8, padding: 12, marginBottom: 14 }}>
              <p style={{ margin: 0, fontSize: 11, color: severityColors[selected.severity], fontWeight: 700 }}>{selected.rule_triggered}</p>
              <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.text }}>{selected.description}</p>
            </div>
            {[["Client", selected.client_name], ["Code", selected.client_code], ["Amount", selected.amount ? fmt(selected.amount) : "—"], ["Channel", selected.channel || "—"], ["Risk Score", `${selected.risk_score}/100`], ["Status", selected.status], ["Detected", fmtDate(selected.detected_at)]].map(([k, v]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "8px 0", borderBottom: `1px solid ${theme.cardBorder}44` }}>
                <span style={{ color: theme.textMuted }}>{k}</span>
                <span style={{ color: theme.text, fontWeight: 500 }}>{v}</span>
              </div>
            ))}
            <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8 }}>
              <Button size="sm" onClick={() => resolveAlert(selected.id, "investigating")} disabled={resolving}>Mark Investigating</Button>
              <Button size="sm" variant="ghost" onClick={() => resolveAlert(selected.id, "resolved")} disabled={resolving}>Mark Resolved</Button>
              <Button size="sm" variant="ghost" onClick={() => resolveAlert(selected.id, "false_positive")} disabled={resolving}>False Positive</Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
// REPORTS VIEW
// ─────────────────────────────────────────────

const ReportsView: React.FC = () => {
  const [report, setReport] = useState<PortfolioReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token || token === "demo") { setLoading(false); return; }
    apiFetch<PortfolioReport>("/reports/portfolio")
      .then(d => setReport(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const summary = report?.summary;
  if (loading) return <Spinner />;
  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>Reports & Analytics</h1>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>Portfolio performance · {new Date().toLocaleDateString("en-PH", { month: "long", year: "numeric" })}</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
        <Card>
          <p style={{ fontSize: 13, fontWeight: 600, color: theme.text, margin: "0 0 16px" }}>New Client Acquisition</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={MONTHLY_DATA}>
              <CartesianGrid strokeDasharray="3 3" stroke={theme.cardBorder} />
              <XAxis dataKey="month" stroke={theme.textMuted} tick={{ fontSize: 11 }} />
              <YAxis stroke={theme.textMuted} tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ background: theme.card, border: `1px solid ${theme.cardBorder}`, borderRadius: 8 }} />
              <Bar dataKey="newClients" fill={theme.secondary} radius={[4, 4, 0, 0]} name="New Clients" />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card>
          <p style={{ fontSize: 13, fontWeight: 600, color: theme.text, margin: "0 0 16px" }}>Fraud Detection Trend</p>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={[{ month: "Sep", alerts: 2, resolved: 2 }, { month: "Oct", alerts: 5, resolved: 4 }, { month: "Nov", alerts: 3, resolved: 3 }, { month: "Dec", alerts: 7, resolved: 5 }, { month: "Jan", alerts: 4, resolved: 4 }, { month: "Feb", alerts: 6, resolved: 3 }, { month: "Mar", alerts: 5, resolved: 1 }]}>
              <CartesianGrid strokeDasharray="3 3" stroke={theme.cardBorder} />
              <XAxis dataKey="month" stroke={theme.textMuted} tick={{ fontSize: 11 }} />
              <YAxis stroke={theme.textMuted} tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ background: theme.card, border: `1px solid ${theme.cardBorder}`, borderRadius: 8 }} />
              <Line type="monotone" dataKey="alerts" stroke={theme.danger} strokeWidth={2} name="Alerts" />
              <Line type="monotone" dataKey="resolved" stroke={theme.success} strokeWidth={2} name="Resolved" />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <Card>
        <p style={{ fontSize: 13, fontWeight: 600, color: theme.text, margin: "0 0 16px" }}>Portfolio Summary</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
          {[
            { label: "Gross Loan Portfolio", value: fmtShort(summary?.totalPortfolio ?? MOCK_LOANS.reduce((s, l) => s + l.principal, 0)) },
            { label: "Outstanding Receivables", value: fmtShort(summary?.totalPortfolio ?? MOCK_LOANS.reduce((s, l) => s + l.outstanding_balance, 0)) },
            { label: "Total Savings Deposits", value: fmtShort(summary?.totalSavings ?? 69350) },
            { label: "Active Clients", value: String(summary?.totalClients ?? MOCK_CLIENTS.length) },
            { label: "Open Fraud Alerts", value: String(summary?.openFraudAlerts ?? MOCK_FRAUD.filter(a => a.status === "open").length) },
            { label: "Portfolio at Risk", value: `${summary?.portfolioAtRisk ?? "16.7"}%` },
          ].map(item => (
            <div key={item.label} style={{ background: theme.bg, borderRadius: 8, padding: 14, border: `1px solid ${theme.cardBorder}` }}>
              <p style={{ margin: 0, fontSize: 11, color: theme.textMuted, textTransform: "uppercase", letterSpacing: "0.05em" }}>{item.label}</p>
              <p style={{ margin: "6px 0 0", fontSize: 20, fontWeight: 700, color: theme.text }}>{item.value}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

// ─────────────────────────────────────────────
// AUDIT LOG VIEW
// ─────────────────────────────────────────────

const AuditView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([
    { id: "1", user: "Admin User", action: "LOGIN", table: null, ip: "192.168.1.10", created_at: "2024-03-20T14:30:00" },
    { id: "2", user: "Loan Officer", action: "CREATE", table: "loans", ip: "192.168.1.11", created_at: "2024-03-20T14:15:22" },
    { id: "3", user: "Admin User", action: "UPDATE", table: "loans", ip: "192.168.1.10", created_at: "2024-03-20T14:00:10" },
    { id: "4", user: "Teller", action: "CREATE", table: "transactions", ip: "192.168.1.12", created_at: "2024-03-20T13:45:00" },
    { id: "5", user: "Auditor", action: "VIEW", table: "fraud_alerts", ip: "192.168.1.13", created_at: "2024-03-20T13:30:55" },
  ]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token || token === "demo") { setLoading(false); return; }
    apiFetch<{ data: AuditLog[] }>("/audit-logs")
      .then(d => { if (d.data?.length) setLogs(d.data); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const actionColors: Record<string, string> = { LOGIN: theme.primary, CREATE: theme.success, UPDATE: theme.warning, DELETE: theme.danger, VIEW: theme.textMuted };
  if (loading) return <Spinner />;
  return (
    <div>
      {error && <ErrorBanner msg={error} />}
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>Audit Log</h1>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>Immutable record of all system actions</p>
      </div>
      <Card>
        <Table columns={["Timestamp", "User", "Action", "Table", "IP Address"]}>
          {logs.map(log => (
            <TR key={log.id}>
              <TD><span style={{ fontFamily: "monospace", fontSize: 12 }}>{fmtDate(log.created_at)}</span></TD>
              <TD bold>{log.user}</TD>
              <TD><Badge label={log.action} color={actionColors[log.action] || theme.textMuted} /></TD>
              <TD><span style={{ fontFamily: "monospace", fontSize: 12, color: theme.textMuted }}>{log.table || "—"}</span></TD>
              <TD><span style={{ fontFamily: "monospace", fontSize: 12 }}>{log.ip}</span></TD>
            </TR>
          ))}
        </Table>
      </Card>
    </div>
  );
};

// ─────────────────────────────────────────────
// SIDEBAR
// ─────────────────────────────────────────────

const Sidebar: React.FC<{
  active: NavSection;
  onNav: (s: NavSection) => void;
  fraudCount: number;
  user: AuthUser;
  onLogout: () => void;
}> = ({ active, onNav, fraudCount, user, onLogout }) => {
  const navItems: { id: NavSection; label: string; icon: string }[] = [
    { id: "dashboard", label: "Dashboard", icon: "📊" },
    { id: "clients", label: "Clients", icon: "👥" },
    { id: "loans", label: "Loans", icon: "💰" },
    { id: "savings", label: "Savings", icon: "🏦" },
    { id: "repayments", label: "Repayments", icon: "📅" },
    { id: "fraud", label: "Fraud Monitor", icon: "🚨" },
    { id: "reports", label: "Reports", icon: "📈" },
    { id: "audit", label: "Audit Log", icon: "📜" },
  ];

  return (
    <div style={{ position: "fixed", top: 0, left: 0, bottom: 0, width: theme.sidebarWidth, background: theme.card, borderRight: `1px solid ${theme.cardBorder}`, display: "flex", flexDirection: "column", zIndex: 100 }}>
      <div style={{ padding: "24px 20px", display: "flex", alignItems: "center", gap: 12, borderBottom: `1px solid ${theme.cardBorder}` }}>
        <div style={{ width: 32, height: 32, borderRadius: 8, background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, boxShadow: `0 4px 12px ${theme.primary}44` }}>⚡</div>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: theme.text }}>MicroFinance</h2>
          <p style={{ margin: 0, fontSize: 11, color: theme.textMuted }}>v2.0 Beta</p>
        </div>
      </div>
      
      <div style={{ flex: 1, padding: "20px 12px", display: "flex", flexDirection: "column", gap: 4, overflowY: "auto" }}>
        {navItems.map(item => (
          <button key={item.id} onClick={() => onNav(item.id)}
            style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "10px 12px", border: "none", borderRadius: 8, background: active === item.id ? theme.primary + "22" : "transparent", color: active === item.id ? theme.primary : theme.textMuted, cursor: "pointer", textAlign: "left", fontSize: 13, fontWeight: active === item.id ? 600 : 500, transition: "all 0.15s" }}
            onMouseEnter={e => { if (active !== item.id) e.currentTarget.style.background = theme.cardBorder + "88" }}
            onMouseLeave={e => { if (active !== item.id) e.currentTarget.style.background = "transparent" }}>
            <span style={{ fontSize: 16 }}>{item.icon}</span>
            {item.label}
            {item.id === "fraud" && fraudCount > 0 && (
              <span style={{ marginLeft: "auto", background: theme.danger, color: "#fff", fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 10 }}>{fraudCount}</span>
            )}
          </button>
        ))}
      </div>

      <div style={{ padding: "20px 16px", borderTop: `1px solid ${theme.cardBorder}` }}>
        <div style={{ background: theme.bg, borderRadius: 8, padding: 12, marginBottom: 16, border: `1px solid ${theme.cardBorder}` }}>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: theme.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{user.full_name}</p>
          <p style={{ margin: "2px 0 0", fontSize: 11, color: theme.textMuted }}>{user.role?.name || "Loan Officer"}</p>
        </div>
        <button onClick={onLogout} style={{ width: "100%", padding: "8px", border: "none", background: "transparent", color: theme.textMuted, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 8, transition: "color 0.15s" }}
          onMouseEnter={e => e.currentTarget.style.color = theme.danger}
          onMouseLeave={e => e.currentTarget.style.color = theme.textMuted}>
          <span>🚪</span> Sign Out
        </button>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
// ROOT APP
// ─────────────────────────────────────────────

const VIEWS: Record<NavSection, React.FC> = {
  dashboard: DashboardView, clients: ClientsView, loans: LoansView,
  savings: SavingsView, repayments: RepaymentsView, fraud: FraudView,
  reports: ReportsView, audit: AuditView,
};

export default function App() {
  const [section, setSection] = useState<NavSection>("dashboard");
  const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
  const [user, setUser] = useState<AuthUser | null>(null);
  const [fraudCount, setFraudCount] = useState(0);

  // Restore session
  useEffect(() => {
    const t = localStorage.getItem("token");
    if (!t) return;
    if (t === "demo") { setUser({ id: "demo", email: "demo@demo.com", full_name: "Demo User" }); return; }
    apiFetch<{ user: AuthUser }>("/auth/me")
      .then(d => setUser(d.user))
      .catch(() => { localStorage.removeItem("token"); setToken(null); });
  }, []);

  // Fetch open fraud count for badge
  useEffect(() => {
    if (!token || token === "demo") { setFraudCount(3); return; }
    apiFetch<{ data: FraudAlert[] }>("/fraud/alerts?status=open")
      .then(d => setFraudCount(d.data?.length ?? 0))
      .catch(() => {});
  }, [token]);

  const handleLogin = (t: string, u: AuthUser) => {
    setToken(t);
    setUser(u);
    if (u.id === "demo") setUser({ ...u, role: { name: "demo" } });
  };
  const handleLogout = () => { localStorage.removeItem("token"); setToken(null); setUser(null); };

  if (!token || !user) return <AuthScreen onLogin={handleLogin} />;

  const ActiveView = VIEWS[section];
  return (
    <div style={{ background: theme.bg, minHeight: "100vh", fontFamily: "'DM Sans', 'Inter', system-ui, sans-serif", color: theme.text }}>
      <Sidebar active={section} onNav={setSection} fraudCount={fraudCount} user={user} onLogout={handleLogout} />
      <div style={{ position: "fixed", top: 0, left: theme.sidebarWidth, right: 0, height: 56, background: theme.card + "ee", borderBottom: `1px solid ${theme.cardBorder}`, display: "flex", alignItems: "center", padding: "0 24px", justifyContent: "space-between", zIndex: 99, backdropFilter: "blur(12px)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: theme.textMuted }}>
          <span>MicroFinance</span><span>›</span>
          <span style={{ color: theme.text, fontWeight: 500, textTransform: "capitalize" }}>{section}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ position: "relative" }}>
            <span style={{ fontSize: 18, cursor: "pointer" }} onClick={() => setSection("fraud")}>🔔</span>
            {fraudCount > 0 && <div style={{ position: "absolute", top: -2, right: -2, width: 8, height: 8, background: theme.danger, borderRadius: "50%", border: `2px solid ${theme.card}` }} />}
          </div>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: "#fff", fontWeight: 700 }}>
            {user.full_name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
          </div>
        </div>
      </div>
      <div style={{ marginLeft: theme.sidebarWidth, paddingTop: 56 }}>
        <div style={{ padding: "24px 28px", maxWidth: 1400 }}>
          <ActiveView />
        </div>
      </div>
    </div>
  );
}
