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

interface Transaction {
  id: string; type: string; amount: number; balance_after: number;
  channel: string; reference_no: string; created_at: string;
}

// ─────────────────────────────────────────────
// MOCK DATA (replace with real API calls)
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

const MOCK_FRAUD_ALERTS: FraudAlert[] = [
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

const LOAN_STATUS_PIE = [
  { name: "Active", value: 3, color: "#3B82F6" },
  { name: "Completed", value: 1, color: "#10B981" },
  { name: "Pending", value: 1, color: "#F59E0B" },
  { name: "Defaulted", value: 1, color: "#EF4444" },
];

const REPAYMENT_DATA = [
  { week: "W1", paid: 45000, overdue: 8000 },
  { week: "W2", paid: 62000, overdue: 5000 },
  { week: "W3", paid: 38000, overdue: 12000 },
  { week: "W4", paid: 71000, overdue: 3000 },
];

// ─────────────────────────────────────────────
// DESIGN TOKENS (Night Sky Theme)
// ─────────────────────────────────────────────

const theme = {
  bg: "#0B1120",
  card: "#111827",
  cardBorder: "#1F2937",
  primary: "#3B82F6",
  primaryDim: "#1D4ED8",
  secondary: "#8B5CF6",
  success: "#10B981",
  warning: "#F59E0B",
  danger: "#EF4444",
  dangerDim: "#7F1D1D",
  text: "#E5E7EB",
  textMuted: "#6B7280",
  textDim: "#374151",
  sidebarWidth: 240,
};

// ─────────────────────────────────────────────
// UTILITY HELPERS
// ─────────────────────────────────────────────

const fmt = (n: number) => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 }).format(n);
const fmtShort = (n: number) => n >= 1_000_000 ? `₱${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `₱${(n / 1_000).toFixed(0)}K` : `₱${n}`;
const fmtDate = (s: string) => new Date(s).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });

const severityColors: Record<Severity, string> = {
  low: theme.success,
  medium: theme.warning,
  high: "#F97316",
  critical: theme.danger,
};

const statusColors: Record<string, string> = {
  active: theme.primary,
  approved: theme.success,
  pending: theme.warning,
  completed: theme.success,
  defaulted: theme.danger,
  cancelled: theme.textMuted,
  open: theme.danger,
  investigating: theme.warning,
  resolved: theme.success,
  false_positive: theme.textMuted,
  verified: theme.success,
  rejected: theme.danger,
};

// ─────────────────────────────────────────────
// SHARED COMPONENTS
// ─────────────────────────────────────────────

const Card: React.FC<{ children: React.ReactNode; className?: string; style?: React.CSSProperties }> = ({ children, className = "", style }) => (
  <div className={className} style={{
    background: theme.card, border: `1px solid ${theme.cardBorder}`,
    borderRadius: 12, padding: 20, ...style,
  }}>{children}</div>
);

const Badge: React.FC<{ label: string; color: string }> = ({ label, color }) => (
  <span style={{
    display: "inline-flex", alignItems: "center", gap: 4,
    padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600,
    background: color + "22", color, border: `1px solid ${color}44`,
    textTransform: "uppercase", letterSpacing: "0.05em",
  }}>{label}</span>
);

const Stat: React.FC<{ label: string; value: string; sub?: string; color?: string; icon?: string }> = ({ label, value, sub, color = theme.primary, icon }) => (
  <Card>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
      <div>
        <p style={{ fontSize: 12, color: theme.textMuted, margin: "0 0 8px", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</p>
        <p style={{ fontSize: 26, fontWeight: 700, color: theme.text, margin: 0, fontVariantNumeric: "tabular-nums" }}>{value}</p>
        {sub && <p style={{ fontSize: 12, color: theme.textMuted, margin: "4px 0 0" }}>{sub}</p>}
      </div>
      {icon && (
        <div style={{ width: 40, height: 40, borderRadius: 10, background: color + "22", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
          {icon}
        </div>
      )}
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
        <tr>
          {columns.map(col => (
            <th key={col} style={{ textAlign: "left", padding: "10px 12px", color: theme.textMuted, fontWeight: 500, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.05em", borderBottom: `1px solid ${theme.cardBorder}` }}>{col}</th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);

const TR: React.FC<{ children: React.ReactNode; onClick?: () => void }> = ({ children, onClick }) => (
  <tr onClick={onClick} style={{ cursor: onClick ? "pointer" : "default", transition: "background 0.15s" }}
    onMouseEnter={e => (e.currentTarget.style.background = theme.cardBorder + "88")}
    onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
    {children}
  </tr>
);

const TD: React.FC<{ children: React.ReactNode; bold?: boolean }> = ({ children, bold }) => (
  <td style={{ padding: "10px 12px", color: bold ? theme.text : theme.textMuted, fontWeight: bold ? 500 : 400, borderBottom: `1px solid ${theme.cardBorder}44` }}>
    {children}
  </td>
);

const Input: React.FC<{ placeholder?: string; value: string; onChange: (v: string) => void; type?: string; label?: string }> = ({ placeholder, value, onChange, type = "text", label }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    {label && <label style={{ fontSize: 12, color: theme.textMuted, fontWeight: 500 }}>{label}</label>}
    <input
      type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      style={{
        background: theme.bg, border: `1px solid ${theme.cardBorder}`, borderRadius: 8,
        padding: "8px 12px", color: theme.text, fontSize: 13, outline: "none", width: "100%",
        boxSizing: "border-box", transition: "border-color 0.2s",
      }}
      onFocus={e => (e.target.style.borderColor = theme.primary)}
      onBlur={e => (e.target.style.borderColor = theme.cardBorder)}
    />
  </div>
);

const Select: React.FC<{ value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label?: string }> = ({ value, onChange, options, label }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    {label && <label style={{ fontSize: 12, color: theme.textMuted, fontWeight: 500 }}>{label}</label>}
    <select value={value} onChange={e => onChange(e.target.value)} style={{
      background: theme.bg, border: `1px solid ${theme.cardBorder}`, borderRadius: 8,
      padding: "8px 12px", color: theme.text, fontSize: 13, outline: "none", cursor: "pointer",
    }}>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>
);

const Button: React.FC<{ children: React.ReactNode; onClick?: () => void; variant?: "primary" | "secondary" | "danger" | "ghost"; size?: "sm" | "md" }> = ({ children, onClick, variant = "primary", size = "md" }) => {
  const colors = {
    primary: { bg: theme.primary, text: "#fff", border: theme.primary },
    secondary: { bg: theme.secondary, text: "#fff", border: theme.secondary },
    danger: { bg: theme.danger, text: "#fff", border: theme.danger },
    ghost: { bg: "transparent", text: theme.textMuted, border: theme.cardBorder },
  };
  const c = colors[variant];
  return (
    <button onClick={onClick} style={{
      background: c.bg, color: c.text, border: `1px solid ${c.border}`,
      borderRadius: 8, padding: size === "sm" ? "5px 12px" : "8px 16px",
      fontSize: size === "sm" ? 12 : 13, fontWeight: 500, cursor: "pointer", transition: "opacity 0.15s",
    }}
      onMouseEnter={e => (e.currentTarget.style.opacity = "0.85")}
      onMouseLeave={e => (e.currentTarget.style.opacity = "1")}>
      {children}
    </button>
  );
};

// Credit score bar
const CreditBar: React.FC<{ score: number }> = ({ score }) => {
  const pct = ((score - 300) / 550) * 100;
  const color = score >= 700 ? theme.success : score >= 580 ? theme.warning : theme.danger;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ flex: 1, height: 4, background: theme.cardBorder, borderRadius: 2 }}>
        <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 2, transition: "width 0.3s" }} />
      </div>
      <span style={{ fontSize: 12, color, fontWeight: 600, minWidth: 28 }}>{score}</span>
    </div>
  );
};

// ─────────────────────────────────────────────
// SIDEBAR
// ─────────────────────────────────────────────

const navItems: { id: NavSection; label: string; icon: string; badge?: number }[] = [
  { id: "dashboard", label: "Dashboard", icon: "▦" },
  { id: "clients", label: "Clients", icon: "👥" },
  { id: "loans", label: "Loans", icon: "💳" },
  { id: "savings", label: "Savings", icon: "🏦" },
  { id: "repayments", label: "Repayments", icon: "↩" },
  { id: "fraud", label: "Fraud Monitor", icon: "🔔", badge: 3 },
  { id: "reports", label: "Reports", icon: "📊" },
  { id: "audit", label: "Audit Log", icon: "📋" },
];

const Sidebar: React.FC<{ active: NavSection; onNav: (s: NavSection) => void }> = ({ active, onNav }) => (
  <div style={{
    width: theme.sidebarWidth, minHeight: "100vh", background: theme.card,
    borderRight: `1px solid ${theme.cardBorder}`, display: "flex",
    flexDirection: "column", padding: "0 0 20px", position: "fixed", left: 0, top: 0, zIndex: 100,
  }}>
    {/* Logo */}
    <div style={{ padding: "20px 20px 16px", borderBottom: `1px solid ${theme.cardBorder}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>⚡</div>
        <div>
          <p style={{ margin: 0, fontWeight: 700, fontSize: 14, color: theme.text }}>MicroFinance</p>
          <p style={{ margin: 0, fontSize: 10, color: theme.textMuted }}>Management System</p>
        </div>
      </div>
    </div>

    {/* Navigation */}
    <nav style={{ flex: 1, padding: "12px 10px" }}>
      <p style={{ fontSize: 10, color: theme.textDim, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", padding: "4px 10px 8px" }}>Main Menu</p>
      {navItems.map(item => (
        <button key={item.id} onClick={() => onNav(item.id)} style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          width: "100%", padding: "9px 12px", borderRadius: 8, marginBottom: 2,
          background: active === item.id ? theme.primary + "22" : "transparent",
          border: active === item.id ? `1px solid ${theme.primary}44` : "1px solid transparent",
          color: active === item.id ? theme.primary : theme.textMuted,
          cursor: "pointer", fontSize: 13, fontWeight: active === item.id ? 600 : 400,
          textAlign: "left", transition: "all 0.15s",
        }}>
          <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 14 }}>{item.icon}</span>
            {item.label}
          </span>
          {item.badge && (
            <span style={{ background: theme.danger, color: "#fff", borderRadius: 10, padding: "1px 6px", fontSize: 10, fontWeight: 700 }}>
              {item.badge}
            </span>
          )}
        </button>
      ))}
    </nav>

    {/* User info */}
    <div style={{ margin: "0 10px", padding: "12px", background: theme.bg, borderRadius: 10, border: `1px solid ${theme.cardBorder}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 32, height: 32, borderRadius: 8, background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, color: "#fff", fontWeight: 700 }}>AD</div>
        <div>
          <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: theme.text }}>Admin User</p>
          <p style={{ margin: 0, fontSize: 10, color: theme.textMuted }}>System Administrator</p>
        </div>
      </div>
    </div>
  </div>
);

// ─────────────────────────────────────────────
// DASHBOARD VIEW
// ─────────────────────────────────────────────

const DashboardView: React.FC = () => {
  const totalPortfolio = MOCK_LOANS.filter(l => l.status === "active").reduce((s, l) => s + l.outstanding_balance, 0);
  const totalClients = MOCK_CLIENTS.length;
  const activeLoans = MOCK_LOANS.filter(l => l.status === "active").length;
  const openAlerts = MOCK_FRAUD_ALERTS.filter(a => a.status === "open").length;

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>Dashboard</h1>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>Overview · {new Date().toLocaleDateString("en-PH", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
      </div>

      {/* KPI Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 20 }}>
        <Stat label="Active Portfolio" value={fmtShort(totalPortfolio)} sub="+8.2% vs last month" color={theme.primary} icon="💰" />
        <Stat label="Total Clients" value={String(totalClients)} sub="3 pending KYC" color={theme.secondary} icon="👥" />
        <Stat label="Active Loans" value={String(activeLoans)} sub={`${MOCK_LOANS.filter(l => l.status === "defaulted").length} defaulted`} color={theme.success} icon="📋" />
        <Stat label="Fraud Alerts" value={String(openAlerts)} sub="2 critical severity" color={theme.danger} icon="⚠️" />
      </div>

      {/* Charts Row 1 */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
        <Card>
          <p style={{ fontSize: 13, fontWeight: 600, color: theme.text, margin: "0 0 16px" }}>Monthly Disbursements vs Collections</p>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={MONTHLY_DATA}>
              <defs>
                <linearGradient id="gD" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={theme.primary} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={theme.primary} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={theme.success} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={theme.success} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={theme.cardBorder} />
              <XAxis dataKey="month" stroke={theme.textMuted} tick={{ fontSize: 11 }} />
              <YAxis stroke={theme.textMuted} tick={{ fontSize: 11 }} tickFormatter={v => `₱${(v / 1000).toFixed(0)}K`} />
              <Tooltip contentStyle={{ background: theme.card, border: `1px solid ${theme.cardBorder}`, borderRadius: 8 }} labelStyle={{ color: theme.text }} formatter={(v: number) => [fmt(v)]} />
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
                <Pie data={LOAN_STATUS_PIE} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                  {LOAN_STATUS_PIE.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: theme.card, border: `1px solid ${theme.cardBorder}`, borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {LOAN_STATUS_PIE.map(item => (
                <div key={item.name} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 10, height: 10, borderRadius: 2, background: item.color }} />
                  <span style={{ fontSize: 12, color: theme.textMuted }}>{item.name}</span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: theme.text, marginLeft: "auto" }}>{item.value}</span>
                </div>
              ))}
              <div style={{ marginTop: 4, paddingTop: 8, borderTop: `1px solid ${theme.cardBorder}` }}>
                <span style={{ fontSize: 11, color: theme.textMuted }}>Total: {MOCK_LOANS.length} loans</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Charts Row 2 */}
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

        {/* Recent Fraud Alerts */}
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: theme.text, margin: 0 }}>🔔 Recent Fraud Alerts</p>
            <Badge label={`${openAlerts} open`} color={theme.danger} />
          </div>
          {MOCK_FRAUD_ALERTS.slice(0, 3).map(alert => (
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

      {/* Recent Loans Table */}
      <Card>
        <p style={{ fontSize: 13, fontWeight: 600, color: theme.text, margin: "0 0 16px" }}>Recent Loan Activity</p>
        <Table columns={["Loan Code", "Client", "Principal", "Outstanding", "Status", "Product"]}>
          {MOCK_LOANS.slice(0, 5).map(loan => (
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
// CLIENTS VIEW
// ─────────────────────────────────────────────

const ClientsView: React.FC = () => {
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ full_name: "", national_id: "", phone: "", email: "", address: "", gender: "Male" });

  const filtered = useMemo(() =>
    MOCK_CLIENTS.filter(c =>
      (search === "" || c.full_name.toLowerCase().includes(search.toLowerCase()) || c.client_code.includes(search)) &&
      (riskFilter === "" || c.risk_level === riskFilter)
    ), [search, riskFilter]);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>Clients</h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>{MOCK_CLIENTS.length} total registered clients</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>+ New Client</Button>
      </div>

      {showForm && (
        <Card style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 14, fontWeight: 600, color: theme.text, margin: "0 0 16px" }}>Register New Client</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 16 }}>
            <Input label="Full Name" placeholder="Maria Santos" value={form.full_name} onChange={v => setForm({ ...form, full_name: v })} />
            <Input label="National ID" placeholder="123-456-789" value={form.national_id} onChange={v => setForm({ ...form, national_id: v })} />
            <Input label="Phone" placeholder="09171234567" value={form.phone} onChange={v => setForm({ ...form, phone: v })} />
            <Input label="Email" type="email" placeholder="client@email.com" value={form.email} onChange={v => setForm({ ...form, email: v })} />
            <Input label="Address" placeholder="123 Rizal St." value={form.address} onChange={v => setForm({ ...form, address: v })} />
            <Select label="Gender" value={form.gender} onChange={v => setForm({ ...form, gender: v })} options={[{ value: "Male", label: "Male" }, { value: "Female", label: "Female" }, { value: "Other", label: "Other" }]} />
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <Button>Save Client</Button>
            <Button variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </Card>
      )}

      {/* Filters */}
      <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
        <div style={{ flex: 1 }}>
          <Input placeholder="Search by name or code..." value={search} onChange={setSearch} />
        </div>
        <Select value={riskFilter} onChange={setRiskFilter} options={[
          { value: "", label: "All Risk Levels" },
          { value: "low", label: "Low Risk" },
          { value: "medium", label: "Medium Risk" },
          { value: "high", label: "High Risk" },
        ]} />
      </div>

      <Card>
        <Table columns={["Code", "Client", "Phone", "Credit Score", "Risk", "KYC Status", "Registered"]}>
          {filtered.map(client => (
            <TR key={client.id}>
              <TD bold><span style={{ color: theme.primary, fontFamily: "monospace", fontSize: 12 }}>{client.client_code}</span></TD>
              <TD bold>{client.full_name}</TD>
              <TD>{client.phone}</TD>
              <TD><CreditBar score={client.credit_score} /></TD>
              <TD><Badge label={client.risk_level} color={client.risk_level === "low" ? theme.success : client.risk_level === "medium" ? theme.warning : theme.danger} /></TD>
              <TD><Badge label={client.kyc_status} color={statusColors[client.kyc_status]} /></TD>
              <TD>{fmtDate(client.created_at)}</TD>
            </TR>
          ))}
        </Table>
      </Card>
    </div>
  );
};

// ─────────────────────────────────────────────
// LOANS VIEW
// ─────────────────────────────────────────────

const LoansView: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ client_id: "", principal: "", interest_rate: "0.02", term_months: "12", product_type: "regular", purpose: "" });

  const filtered = useMemo(() => MOCK_LOANS.filter(l => statusFilter === "" || l.status === statusFilter), [statusFilter]);

  const totalActivePortfolio = MOCK_LOANS.filter(l => l.status === "active").reduce((s, l) => s + l.outstanding_balance, 0);
  const defaultRate = ((MOCK_LOANS.filter(l => l.status === "defaulted").length / MOCK_LOANS.length) * 100).toFixed(1);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>Loan Management</h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>Active portfolio: {fmtShort(totalActivePortfolio)} · Default rate: {defaultRate}%</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>+ New Loan</Button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 20 }}>
        {(["active", "pending", "completed", "defaulted"] as LoanStatus[]).map(s => (
          <Stat key={s} label={s + " loans"} value={String(MOCK_LOANS.filter(l => l.status === s).length)}
            color={statusColors[s]} />
        ))}
      </div>

      {showForm && (
        <Card style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 14, fontWeight: 600, color: theme.text, margin: "0 0 16px" }}>Create New Loan</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 16 }}>
            <Select label="Client" value={form.client_id} onChange={v => setForm({ ...form, client_id: v })}
              options={[{ value: "", label: "Select client..." }, ...MOCK_CLIENTS.map(c => ({ value: c.id, label: c.full_name }))]} />
            <Input label="Principal Amount (₱)" placeholder="50000" value={form.principal} onChange={v => setForm({ ...form, principal: v })} />
            <Input label="Monthly Interest Rate" placeholder="0.02" value={form.interest_rate} onChange={v => setForm({ ...form, interest_rate: v })} />
            <Input label="Term (months)" placeholder="12" value={form.term_months} onChange={v => setForm({ ...form, term_months: v })} />
            <Select label="Product Type" value={form.product_type} onChange={v => setForm({ ...form, product_type: v })}
              options={[{ value: "regular", label: "Regular" }, { value: "emergency", label: "Emergency" }, { value: "business", label: "Business" }, { value: "agricultural", label: "Agricultural" }]} />
            <Input label="Purpose" placeholder="Business expansion..." value={form.purpose} onChange={v => setForm({ ...form, purpose: v })} />
          </div>
          {form.principal && form.interest_rate && form.term_months && (
            <div style={{ background: theme.primary + "11", border: `1px solid ${theme.primary}33`, borderRadius: 8, padding: 12, marginBottom: 12 }}>
              <p style={{ margin: 0, fontSize: 12, color: theme.primary, fontWeight: 600 }}>
                💡 Loan Preview: Monthly payment ≈ {fmt(parseFloat(form.principal) * (1 + parseFloat(form.interest_rate) * parseInt(form.term_months)) / parseInt(form.term_months))} · Total payable: {fmt(parseFloat(form.principal) * (1 + parseFloat(form.interest_rate) * parseInt(form.term_months)))}
              </p>
            </div>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <Button>Submit for Approval</Button>
            <Button variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </Card>
      )}

      <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
        <Select value={statusFilter} onChange={setStatusFilter} options={[
          { value: "", label: "All Statuses" }, { value: "active", label: "Active" },
          { value: "pending", label: "Pending" }, { value: "approved", label: "Approved" },
          { value: "completed", label: "Completed" }, { value: "defaulted", label: "Defaulted" },
        ]} />
      </div>

      <Card>
        <Table columns={["Loan Code", "Client", "Principal", "Rate", "Term", "Outstanding", "Status", "Disbursed"]}>
          {filtered.map(loan => (
            <TR key={loan.id}>
              <TD bold><span style={{ color: theme.primary, fontFamily: "monospace", fontSize: 12 }}>{loan.loan_code}</span></TD>
              <TD>{loan.client_name}</TD>
              <TD bold>{fmt(loan.principal)}</TD>
              <TD>{(loan.interest_rate * 100).toFixed(1)}%/mo</TD>
              <TD>{loan.term_months}mo</TD>
              <TD bold><span style={{ color: loan.outstanding_balance === 0 ? theme.success : theme.text }}>{fmt(loan.outstanding_balance)}</span></TD>
              <TD><Badge label={loan.status} color={statusColors[loan.status]} /></TD>
              <TD>{loan.disbursed_at ? fmtDate(loan.disbursed_at) : "—"}</TD>
            </TR>
          ))}
        </Table>
      </Card>
    </div>
  );
};

// ─────────────────────────────────────────────
// FRAUD MONITOR VIEW
// ─────────────────────────────────────────────

const FraudView: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<FraudAlert | null>(null);

  const filtered = useMemo(() => MOCK_FRAUD_ALERTS.filter(a => statusFilter === "" || a.status === statusFilter), [statusFilter]);
  const criticalCount = MOCK_FRAUD_ALERTS.filter(a => a.severity === "critical" && a.status === "open").length;
  const highCount = MOCK_FRAUD_ALERTS.filter(a => a.severity === "high" && a.status === "open").length;

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>🔔 Fraud Monitor</h1>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>Real-time fraud detection · Rule-based engine</p>
      </div>

      {/* Alert Banner */}
      {criticalCount > 0 && (
        <div style={{ background: theme.danger + "18", border: `1px solid ${theme.danger}44`, borderRadius: 10, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 20 }}>🚨</span>
          <div>
            <p style={{ margin: 0, fontWeight: 700, color: theme.danger, fontSize: 13 }}>{criticalCount} CRITICAL alert{criticalCount > 1 ? "s" : ""} require immediate attention</p>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: theme.danger + "cc" }}>Account auto-freeze has been triggered. Investigate and resolve promptly.</p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 20 }}>
        <Stat label="Open Alerts" value={String(MOCK_FRAUD_ALERTS.filter(a => a.status === "open").length)} color={theme.danger} />
        <Stat label="Critical" value={String(criticalCount)} color={theme.danger} />
        <Stat label="High Severity" value={String(highCount)} color="#F97316" />
        <Stat label="Resolved Today" value={String(MOCK_FRAUD_ALERTS.filter(a => a.status === "resolved").length)} color={theme.success} />
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
        <Select value={statusFilter} onChange={setStatusFilter} options={[
          { value: "", label: "All Statuses" }, { value: "open", label: "Open" },
          { value: "investigating", label: "Investigating" }, { value: "resolved", label: "Resolved" },
          { value: "false_positive", label: "False Positive" },
        ]} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: selected ? "1fr 340px" : "1fr", gap: 14 }}>
        <Card>
          <Table columns={["Severity", "Client", "Rule", "Risk Score", "Amount", "Channel", "Status", "Detected"]}>
            {filtered.map(alert => (
              <TR key={alert.id} onClick={() => setSelected(selected?.id === alert.id ? null : alert)}>
                <TD>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: severityColors[alert.severity] }} />
                    <Badge label={alert.severity} color={severityColors[alert.severity]} />
                  </div>
                </TD>
                <TD bold>{alert.client_name}</TD>
                <TD><span style={{ fontFamily: "monospace", fontSize: 11, color: theme.textMuted }}>{alert.rule_triggered}</span></TD>
                <TD>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <div style={{ width: 32, height: 4, background: theme.cardBorder, borderRadius: 2 }}>
                      <div style={{ width: `${alert.risk_score}%`, height: "100%", background: severityColors[alert.severity], borderRadius: 2 }} />
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: severityColors[alert.severity] }}>{alert.risk_score}</span>
                  </div>
                </TD>
                <TD>{alert.amount ? fmt(alert.amount) : "—"}</TD>
                <TD>{alert.channel || "—"}</TD>
                <TD><Badge label={alert.status} color={statusColors[alert.status]} /></TD>
                <TD>{fmtDate(alert.detected_at)}</TD>
              </TR>
            ))}
          </Table>
        </Card>

        {selected && (
          <Card>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: theme.text }}>Alert Details</p>
              <button onClick={() => setSelected(null)} style={{ background: "none", border: "none", color: theme.textMuted, cursor: "pointer", fontSize: 16 }}>✕</button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ background: severityColors[selected.severity] + "11", border: `1px solid ${severityColors[selected.severity]}44`, borderRadius: 8, padding: 12 }}>
                <p style={{ margin: 0, fontSize: 11, color: severityColors[selected.severity], fontWeight: 700 }}>{selected.rule_triggered}</p>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.text }}>{selected.description}</p>
              </div>
              {[
                ["Client", selected.client_name],
                ["Code", selected.client_code],
                ["Amount", selected.amount ? fmt(selected.amount) : "—"],
                ["Channel", selected.channel || "—"],
                ["Risk Score", `${selected.risk_score}/100`],
                ["Status", selected.status],
                ["Detected", fmtDate(selected.detected_at)],
              ].map(([k, v]) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                  <span style={{ color: theme.textMuted }}>{k}</span>
                  <span style={{ color: theme.text, fontWeight: 500 }}>{v}</span>
                </div>
              ))}
              <div style={{ borderTop: `1px solid ${theme.cardBorder}`, paddingTop: 12, display: "flex", flexDirection: "column", gap: 6 }}>
                <Button size="sm">Mark as Investigating</Button>
                <Button variant="ghost" size="sm">Mark as False Positive</Button>
                <Button variant="ghost" size="sm">Resolve</Button>
              </div>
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

const ReportsView: React.FC = () => (
  <div>
    <div style={{ marginBottom: 20 }}>
      <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>Reports & Analytics</h1>
      <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>Portfolio performance · March 2024</p>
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
          <LineChart data={[
            { month: "Sep", alerts: 2, resolved: 2 }, { month: "Oct", alerts: 5, resolved: 4 },
            { month: "Nov", alerts: 3, resolved: 3 }, { month: "Dec", alerts: 7, resolved: 5 },
            { month: "Jan", alerts: 4, resolved: 4 }, { month: "Feb", alerts: 6, resolved: 3 },
            { month: "Mar", alerts: 5, resolved: 1 },
          ]}>
            <CartesianGrid strokeDasharray="3 3" stroke={theme.cardBorder} />
            <XAxis dataKey="month" stroke={theme.textMuted} tick={{ fontSize: 11 }} />
            <YAxis stroke={theme.textMuted} tick={{ fontSize: 11 }} />
            <Tooltip contentStyle={{ background: theme.card, border: `1px solid ${theme.cardBorder}`, borderRadius: 8 }} />
            <Line type="monotone" dataKey="alerts" stroke={theme.danger} strokeWidth={2} dot={{ fill: theme.danger }} name="Alerts" />
            <Line type="monotone" dataKey="resolved" stroke={theme.success} strokeWidth={2} dot={{ fill: theme.success }} name="Resolved" />
            <Legend wrapperStyle={{ fontSize: 12 }} />
          </LineChart>
        </ResponsiveContainer>
      </Card>
    </div>

    <Card>
      <p style={{ fontSize: 13, fontWeight: 600, color: theme.text, margin: "0 0 16px" }}>Portfolio Summary</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
        {[
          { label: "Gross Loan Portfolio", value: fmtShort(MOCK_LOANS.reduce((s, l) => s + l.principal, 0)) },
          { label: "Outstanding Receivables", value: fmtShort(MOCK_LOANS.reduce((s, l) => s + l.outstanding_balance, 0)) },
          { label: "Portfolio at Risk (>30 days)", value: `${((MOCK_LOANS.filter(l => l.status === "defaulted").length / MOCK_LOANS.length) * 100).toFixed(1)}%` },
          { label: "Average Loan Size", value: fmtShort(MOCK_LOANS.reduce((s, l) => s + l.principal, 0) / MOCK_LOANS.length) },
          { label: "Collection Efficiency", value: "87.3%" },
          { label: "Fraud Alert Rate", value: `${((MOCK_FRAUD_ALERTS.length / MOCK_LOANS.length) * 100).toFixed(1)}%` },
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

// ─────────────────────────────────────────────
// SAVINGS VIEW (simplified)
// ─────────────────────────────────────────────

const SavingsView: React.FC = () => {
  const accounts = [
    { id: "1", account_number: "SAV-00001", client: "Maria Santos", balance: 15250, type: "regular", status: "active", opened_at: "2024-01-20" },
    { id: "2", account_number: "SAV-00002", client: "Pedro Lim", balance: 42800, type: "time_deposit", status: "active", opened_at: "2024-03-01" },
    { id: "3", account_number: "SAV-00003", client: "Rosa Garcia", balance: 8100, type: "emergency", status: "active", opened_at: "2024-02-15" },
    { id: "4", account_number: "SAV-00004", client: "Jose Reyes", balance: 3200, type: "regular", status: "frozen", opened_at: "2024-02-01" },
  ];

  return (
    <div>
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
  const schedule = [
    { id: "1", loan_code: "LN-2024-0001", client: "Maria Santos", installment: 3, amount_due: 4480, amount_paid: 4480, due_date: "2024-03-20", status: "paid" },
    { id: "2", loan_code: "LN-2024-0002", client: "Jose Reyes", installment: 2, amount_due: 5750, amount_paid: 0, due_date: "2024-03-15", status: "overdue" },
    { id: "3", loan_code: "LN-2024-0003", client: "Pedro Lim", installment: 1, amount_due: 9540, amount_paid: 0, due_date: "2024-04-05", status: "pending" },
    { id: "4", loan_code: "LN-2024-0001", client: "Maria Santos", installment: 4, amount_due: 4480, amount_paid: 0, due_date: "2024-04-20", status: "pending" },
  ];

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: theme.text }}>Repayments</h1>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: theme.textMuted }}>Track collections and overdue installments</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginBottom: 20 }}>
        <Stat label="Due This Week" value={fmtShort(schedule.filter(r => r.status === "pending").reduce((s, r) => s + r.amount_due, 0))} color={theme.primary} />
        <Stat label="Overdue" value={fmtShort(schedule.filter(r => r.status === "overdue").reduce((s, r) => s + r.amount_due, 0))} color={theme.danger} />
        <Stat label="Collected Today" value={fmtShort(schedule.filter(r => r.status === "paid").reduce((s, r) => s + r.amount_paid, 0))} color={theme.success} />
      </div>

      <Card>
        <Table columns={["Loan Code", "Client", "Installment", "Amount Due", "Paid", "Due Date", "Status", "Action"]}>
          {schedule.map(r => (
            <TR key={r.id}>
              <TD bold><span style={{ color: theme.primary, fontFamily: "monospace", fontSize: 12 }}>{r.loan_code}</span></TD>
              <TD>{r.client}</TD>
              <TD>#{r.installment}</TD>
              <TD bold>{fmt(r.amount_due)}</TD>
              <TD><span style={{ color: r.amount_paid > 0 ? theme.success : theme.textMuted }}>{r.amount_paid > 0 ? fmt(r.amount_paid) : "—"}</span></TD>
              <TD>{fmtDate(r.due_date)}</TD>
              <TD><Badge label={r.status} color={statusColors[r.status] || theme.textMuted} /></TD>
              <TD>{r.status === "pending" || r.status === "overdue" ? <Button size="sm">Record Payment</Button> : "—"}</TD>
            </TR>
          ))}
        </Table>
      </Card>
    </div>
  );
};

// ─────────────────────────────────────────────
// AUDIT LOG VIEW
// ─────────────────────────────────────────────

const AuditView: React.FC = () => {
  const logs = [
    { id: "1", user: "Admin User", action: "LOGIN", table: null, ip: "192.168.1.10", created_at: "2024-03-20T14:30:00" },
    { id: "2", user: "Loan Officer", action: "CREATE", table: "loans", ip: "192.168.1.11", created_at: "2024-03-20T14:15:22" },
    { id: "3", user: "Admin User", action: "UPDATE", table: "loans", ip: "192.168.1.10", created_at: "2024-03-20T14:00:10" },
    { id: "4", user: "Teller", action: "CREATE", table: "transactions", ip: "192.168.1.12", created_at: "2024-03-20T13:45:00" },
    { id: "5", user: "Auditor", action: "VIEW", table: "fraud_alerts", ip: "192.168.1.13", created_at: "2024-03-20T13:30:55" },
    { id: "6", user: "Loan Officer", action: "UPDATE", table: "clients", ip: "192.168.1.11", created_at: "2024-03-20T13:15:00" },
  ];

  const actionColors: Record<string, string> = { LOGIN: theme.primary, CREATE: theme.success, UPDATE: theme.warning, DELETE: theme.danger, VIEW: theme.textMuted };

  return (
    <div>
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
// ROOT APP
// ─────────────────────────────────────────────

const VIEWS: Record<NavSection, React.FC> = {
  dashboard: DashboardView,
  clients: ClientsView,
  loans: LoansView,
  savings: SavingsView,
  repayments: RepaymentsView,
  fraud: FraudView,
  reports: ReportsView,
  audit: AuditView,
};

export default function App() {
  const [section, setSection] = useState<NavSection>("dashboard");
  const ActiveView = VIEWS[section];

  return (
    <div style={{ background: theme.bg, minHeight: "100vh", fontFamily: "'DM Sans', 'Inter', system-ui, sans-serif", color: theme.text }}>
      <Sidebar active={section} onNav={setSection} />

      {/* Top bar */}
      <div style={{
        position: "fixed", top: 0, left: theme.sidebarWidth, right: 0, height: 56,
        background: theme.card + "ee", borderBottom: `1px solid ${theme.cardBorder}`,
        display: "flex", alignItems: "center", padding: "0 24px",
        justifyContent: "space-between", zIndex: 99, backdropFilter: "blur(12px)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: theme.textMuted }}>
          <span>MicroFinance</span>
          <span>›</span>
          <span style={{ color: theme.text, fontWeight: 500, textTransform: "capitalize" }}>{section}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ position: "relative" }}>
            <span style={{ fontSize: 18, cursor: "pointer" }}>🔔</span>
            <div style={{ position: "absolute", top: -2, right: -2, width: 8, height: 8, background: theme.danger, borderRadius: "50%", border: `2px solid ${theme.card}` }} />
          </div>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: "#fff", fontWeight: 700 }}>AD</div>
        </div>
      </div>

      {/* Main content */}
      <div style={{ marginLeft: theme.sidebarWidth, paddingTop: 56 }}>
        <div style={{ padding: "24px 28px", maxWidth: 1400 }}>
          <ActiveView />
        </div>
      </div>
    </div>
  );
}
