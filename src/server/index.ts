// ============================================================
// Smart Microfinance Management System - Backend API
// Node.js + Express + TypeScript + Supabase
// ============================================================

// ─── package.json ───────────────────────────────────────────
// {
//   "name": "microfinance-api",
//   "version": "1.0.0",
//   "scripts": { "dev": "ts-node-dev src/index.ts", "build": "tsc", "start": "node dist/index.js" },
//   "dependencies": {
//     "@supabase/supabase-js": "^2.39.0",
//     "bcryptjs": "^2.4.3",
//     "cors": "^2.8.5",
//     "dotenv": "^16.3.1",
//     "express": "^4.18.2",
//     "express-rate-limit": "^7.1.5",
//     "express-validator": "^7.0.1",
//     "helmet": "^7.1.0",
//     "jsonwebtoken": "^9.0.2",
//     "morgan": "^1.10.0",
//     "uuid": "^9.0.0"
//   },
//   "devDependencies": {
//     "@types/bcryptjs": "^2.4.6",
//     "@types/cors": "^2.8.17",
//     "@types/express": "^4.17.21",
//     "@types/jsonwebtoken": "^9.0.5",
//     "@types/morgan": "^1.9.9",
//     "@types/node": "^20.10.0",
//     "@types/uuid": "^9.0.7",
//     "ts-node-dev": "^2.0.0",
//     "typescript": "^5.3.2"
//   }
// }

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

// ─────────────────────────────────────────────
// 1. Types
// ─────────────────────────────────────────────

interface User {
  id: string;
  email: string;
  full_name: string;
  role_id: string;
  role?: { name: string; permissions: Record<string, boolean> };
}

interface AuthRequest extends Request {
  user?: User;
}

interface FraudCheckResult {
  triggered: boolean;
  rule: string;
  riskScore: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
}

// ─────────────────────────────────────────────
// 2. Supabase client
// ─────────────────────────────────────────────

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || '';
const DB_READY = SUPABASE_URL !== '' && SUPABASE_KEY !== '';

// Supabase is optional — app runs in demo mode if keys are missing
const supabase = DB_READY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null as any;

if (!DB_READY) {
  console.warn('\n⚠️  No Supabase keys in .env — running in DEMO MODE (mock data only)\n');
}

// ─────────────────────────────────────────────
// 3. Express app setup
// ─────────────────────────────────────────────

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'replace-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'replace-refresh-in-production';
const isDev = process.env.NODE_ENV !== 'production';

app.use(express.json());
app.use(cors({ origin: isDev ? 'http://localhost:5173' : false, credentials: true }));
app.use(helmet({ contentSecurityPolicy: false }));
app.use(morgan('dev'));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });
app.use('/api/', limiter);
app.use('/api/auth/', authLimiter);

// ── Temp debug route ─────────────────────────
app.get('/api/test-db', async (_req: Request, res: Response) => {
  if (!DB_READY) return res.json({ status: 'NO_SUPABASE', message: 'Supabase keys missing in .env' });
  try {
    const { data, error } = await supabase.from('users').select('id, email, is_active').limit(5);
    if (error) return res.json({ status: 'QUERY_ERROR', error: error.message, code: error.code });
    return res.json({ status: 'OK', userCount: data?.length, users: data?.map((u:any) => u.email) });
  } catch(e: any) {
    return res.json({ status: 'EXCEPTION', error: e.message });
  }
});

// ─────────────────────────────────────────────
// 4. Middleware: JWT Authentication
// ─────────────────────────────────────────────

const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    const { data: user, error } = await supabase
      .from('users')
      .select('id, email, full_name, role_id, roles(name, permissions)')
      .eq('id', decoded.userId)
      .eq('is_active', true)
      .single();

    if (error || !user) return res.status(401).json({ error: 'Invalid token' });
    req.user = user as User;
    next();
  } catch {
    return res.status(401).json({ error: 'Token expired' });
  }
};

// Audit logger middleware
const auditLog = (action: string, tableName?: string) =>
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    res.on('finish', async () => {
      if (res.statusCode < 400) {
        await supabase.from('audit_logs').insert({
          user_id: req.user?.id,
          action,
          table_name: tableName,
          ip_address: req.ip,
          user_agent: req.headers['user-agent'],
        });
      }
    });
    next();
  };

// ─────────────────────────────────────────────
// 5. AUTH ROUTES
// ─────────────────────────────────────────────

// ── Register route ──────────────────────────
app.post('/api/auth/register', async (req: Request, res: Response) => {
  const { email, password, full_name } = req.body;
  if (!email || !password || !full_name) return res.status(400).json({ error: 'All fields required' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

  // Check email not already taken
  const { data: existing } = await supabase.from('users').select('id').eq('email', email.toLowerCase()).single();
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  // Get default role (loan_officer for self-registered users)
  const { data: role } = await supabase.from('roles').select('id').eq('name', 'loan_officer').single();
  if (!role) return res.status(500).json({ error: 'Default role not found' });

  const password_hash = await bcrypt.hash(password, 12);
  const { data: newUser, error } = await supabase.from('users').insert({
    id: uuidv4(), email: email.toLowerCase(), full_name, password_hash,
    role_id: role.id, is_active: true,
  }).select('id, email, full_name, role_id').single();

  if (error) return res.status(500).json({ error: error.message });

  await supabase.from('audit_logs').insert({
    user_id: newUser.id, action: 'REGISTER', ip_address: req.ip, user_agent: req.headers['user-agent'],
  });

  return res.status(201).json({ message: 'Account created successfully', user: newUser });
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const { data: user } = await supabase
    .from('users')
    .select('id, email, full_name, password_hash, is_active, role_id, roles(name, permissions)')
    .eq('email', email.toLowerCase())
    .single();

  // DEBUG — remove after login works
  console.log('LOGIN ATTEMPT:', { email, userFound: !!user, isActive: user?.is_active });
  console.log('HASH FROM DB:', user?.password_hash?.substring(0, 30));
  console.log('PASSWORD RECEIVED:', JSON.stringify(password));

  if (!user || !user.is_active) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, user.password_hash);
  console.log('BCRYPT RESULT:', valid);

  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const accessToken = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ userId: user.id }, JWT_REFRESH_SECRET, { expiresIn: '7d' });

  // Store hashed refresh token
  await supabase.from('users').update({
    refresh_token_hash: await bcrypt.hash(refreshToken, 10),
    last_login_at: new Date().toISOString(),
  }).eq('id', user.id);

  // Audit login
  await supabase.from('audit_logs').insert({
    user_id: user.id, action: 'LOGIN', ip_address: req.ip, user_agent: req.headers['user-agent'],
  });

  const { password_hash, refresh_token_hash, ...safeUser } = user as any;
  return res.json({ accessToken, refreshToken, user: safeUser });
});

app.post('/api/auth/refresh', async (req: Request, res: Response) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });

  try {
    const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET) as { userId: string };
    const { data: user } = await supabase
      .from('users').select('id, refresh_token_hash').eq('id', decoded.userId).single();

    if (!user?.refresh_token_hash) return res.status(401).json({ error: 'Invalid token' });
    const match = await bcrypt.compare(refreshToken, user.refresh_token_hash);
    if (!match) return res.status(401).json({ error: 'Invalid token' });

    const accessToken = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '15m' });
    return res.json({ accessToken });
  } catch {
    return res.status(401).json({ error: 'Token expired' });
  }
});

app.get('/api/auth/me', authenticate, async (req: AuthRequest, res: Response) => {
  return res.json({ user: req.user });
});

// ─────────────────────────────────────────────
// 6. CLIENT ROUTES
// ─────────────────────────────────────────────

app.get('/api/clients', authenticate, async (req: AuthRequest, res: Response) => {
  const { search, risk_level, kyc_status, page = '1', limit = '20' } = req.query;
  const offset = (parseInt(page as string) - 1) * parseInt(limit as string);

  let query = supabase
    .from('clients')
    .select('*, users!assigned_officer(full_name)', { count: 'exact' })
    .range(offset, offset + parseInt(limit as string) - 1)
    .order('created_at', { ascending: false });

  if (search) query = query.ilike('full_name', `%${search}%`);
  if (risk_level) query = query.eq('risk_level', risk_level);
  if (kyc_status) query = query.eq('kyc_status', kyc_status);

  const { data, error, count } = await query;
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ data, total: count, page: parseInt(page as string), limit: parseInt(limit as string) });
});

app.post('/api/clients', authenticate, auditLog('CREATE', 'clients'), async (req: AuthRequest, res: Response) => {
  const { full_name, national_id, phone, email, address, date_of_birth, gender } = req.body;
  if (!full_name || !national_id || !phone) return res.status(400).json({ error: 'Required fields missing' });

  // Auto-generate client code
  const { count } = await supabase.from('clients').select('id', { count: 'exact' });
  const clientCode = `CLT-${String((count || 0) + 1).padStart(4, '0')}`;

  const { data, error } = await supabase.from('clients').insert({
    client_code: clientCode,
    full_name, national_id, phone, email: email?.toLowerCase(),
    address, date_of_birth, gender,
    assigned_officer: req.user!.id,
    created_by: req.user!.id,
  }).select().single();

  if (error) return res.status(error.code === '23505' ? 409 : 500).json({ error: error.message });
  return res.status(201).json(data);
});

app.get('/api/clients/:id', authenticate, async (req: AuthRequest, res: Response) => {
  const { data, error } = await supabase
    .from('clients')
    .select(`
      *,
      loans(id, loan_code, principal, status, disbursed_at),
      savings_accounts(id, account_number, balance, status)
    `)
    .eq('id', req.params.id)
    .single();

  if (error) return res.status(404).json({ error: 'Client not found' });
  return res.json(data);
});

// ─────────────────────────────────────────────
// 7. LOAN ROUTES
// ─────────────────────────────────────────────

app.post('/api/loans', authenticate, auditLog('CREATE', 'loans'), async (req: AuthRequest, res: Response) => {
  const { client_id, principal, interest_rate, term_months, product_type, purpose, payment_freq } = req.body;

  // Compute total payable (simple interest amortization)
  const monthlyRate = parseFloat(interest_rate);
  const totalInterest = principal * monthlyRate * term_months;
  const totalPayable = parseFloat(principal) + totalInterest;
  const monthlyPayment = totalPayable / term_months;

  const { count } = await supabase.from('loans').select('id', { count: 'exact' });
  const loanCode = `LN-${new Date().getFullYear()}-${String((count || 0) + 1).padStart(4, '0')}`;

  const { data: loan, error } = await supabase.from('loans').insert({
    loan_code: loanCode,
    client_id, principal: parseFloat(principal), interest_rate: monthlyRate,
    term_months: parseInt(term_months), product_type, purpose, payment_freq,
    total_payable: totalPayable,
    outstanding_balance: totalPayable,
    officer_id: req.user!.id,
  }).select().single();

  if (error) return res.status(500).json({ error: error.message });

  // Auto-generate repayment schedule
  const scheduleRows = Array.from({ length: term_months }, (_, i) => {
    const dueDate = new Date();
    dueDate.setMonth(dueDate.getMonth() + i + 1);
    return {
      loan_id: loan.id,
      installment_no: i + 1,
      amount_due: Math.round(monthlyPayment * 100) / 100,
      principal_portion: Math.round((parseFloat(principal) / term_months) * 100) / 100,
      interest_portion: Math.round((totalInterest / term_months) * 100) / 100,
      due_date: dueDate.toISOString().split('T')[0],
    };
  });

  await supabase.from('repayments').insert(scheduleRows);

  return res.status(201).json({ loan, schedule: scheduleRows });
});

app.put('/api/loans/:id/status', authenticate, async (req: AuthRequest, res: Response) => {
  const { status } = req.body;
  const validStatuses = ['approved', 'active', 'completed', 'defaulted', 'cancelled'];
  if (!validStatuses.includes(status)) return res.status(400).json({ error: 'Invalid status' });

  const updateData: Record<string, unknown> = { status };
  if (status === 'approved') { updateData.approved_by = req.user!.id; updateData.approved_at = new Date(); }
  if (status === 'active')   { updateData.disbursed_at = new Date(); }

  const { data, error } = await supabase.from('loans').update(updateData).eq('id', req.params.id).select().single();
  if (error) return res.status(500).json({ error: error.message });

  // Fraud check: loan status edited within 1h of disbursement
  if (status === 'active') {
    await checkLoanFraud(data.id, req.user!.id);
  }

  return res.json(data);
});

// ─────────────────────────────────────────────
// 8. REPAYMENT ROUTES
// ─────────────────────────────────────────────

app.post('/api/repayments', authenticate, async (req: AuthRequest, res: Response) => {
  const { repayment_id, amount_paid } = req.body;

  const { data: repayment, error: fetchErr } = await supabase
    .from('repayments').select('*, loans(outstanding_balance)').eq('id', repayment_id).single();
  if (fetchErr) return res.status(404).json({ error: 'Repayment not found' });

  const newBalance = (repayment.loans as any).outstanding_balance - parseFloat(amount_paid);
  const status = parseFloat(amount_paid) >= repayment.amount_due ? 'paid' : 'partial';

  const { data, error } = await supabase.from('repayments').update({
    amount_paid: parseFloat(amount_paid),
    paid_at: new Date().toISOString(),
    status,
    collected_by: req.user!.id,
  }).eq('id', repayment_id).select().single();

  if (error) return res.status(500).json({ error: error.message });

  // Update loan outstanding balance
  await supabase.from('loans').update({ outstanding_balance: Math.max(0, newBalance) })
    .eq('id', repayment.loan_id);

  return res.json(data);
});

// ─────────────────────────────────────────────
// 9. SAVINGS & TRANSACTIONS ROUTES
// ─────────────────────────────────────────────

app.post('/api/savings', authenticate, async (req: AuthRequest, res: Response) => {
  const { client_id, account_type, interest_rate } = req.body;

  const { count } = await supabase.from('savings_accounts').select('id', { count: 'exact' });
  const accountNumber = `SAV-${String((count || 0) + 1).padStart(5, '0')}`;

  const { data, error } = await supabase.from('savings_accounts').insert({
    account_number: accountNumber, client_id, account_type,
    interest_rate: parseFloat(interest_rate || '0.005'),
  }).select().single();

  if (error) return res.status(500).json({ error: error.message });
  return res.status(201).json(data);
});

app.post('/api/transactions', authenticate, async (req: AuthRequest, res: Response) => {
  const { account_id, type, amount, channel, description } = req.body;
  const parsedAmount = parseFloat(amount);

  // Fetch current balance
  const { data: account } = await supabase.from('savings_accounts')
    .select('balance, status').eq('id', account_id).single();
  if (!account) return res.status(404).json({ error: 'Account not found' });
  if (account.status === 'frozen') return res.status(403).json({ error: 'Account frozen due to fraud alert' });

  const isDebit = ['withdrawal', 'fee', 'transfer_out'].includes(type);
  if (isDebit && account.balance < parsedAmount) return res.status(400).json({ error: 'Insufficient balance' });

  const newBalance = isDebit ? account.balance - parsedAmount : account.balance + parsedAmount;
  const refNo = `TXN-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

  const { data: txn, error } = await supabase.from('transactions').insert({
    account_id, type, amount: parsedAmount, balance_after: newBalance,
    channel: channel || 'branch', description,
    reference_no: refNo, processed_by: req.user!.id,
    ip_address: req.ip,
  }).select().single();

  if (error) return res.status(500).json({ error: error.message });

  // Update account balance and last transaction timestamp
  await supabase.from('savings_accounts').update({ balance: newBalance, last_txn_at: new Date() }).eq('id', account_id);

  // Run fraud detection
  const fraudResult = await runFraudDetection(txn, account_id);
  if (fraudResult.triggered) {
    await supabase.from('fraud_alerts').insert({
      transaction_id: txn.id,
      client_id: (await supabase.from('savings_accounts').select('client_id').eq('id', account_id).single()).data?.client_id,
      rule_triggered: fraudResult.rule,
      risk_score: fraudResult.riskScore,
      severity: fraudResult.severity,
      description: fraudResult.description,
    });

    // Auto-freeze account if high risk
    if (fraudResult.riskScore >= 70) {
      await supabase.from('savings_accounts').update({ status: 'frozen' }).eq('id', account_id);
    }
  }

  return res.status(201).json({ transaction: txn, fraudAlert: fraudResult.triggered ? fraudResult : null });
});

// ─────────────────────────────────────────────
// 10. FRAUD DETECTION ENGINE
// ─────────────────────────────────────────────

async function runFraudDetection(txn: any, accountId: string): Promise<FraudCheckResult> {
  const results: FraudCheckResult[] = [];

  // Rule 1: Duplicate transaction (same amount within 60 seconds)
  const sixtySecondsAgo = new Date(Date.now() - 60000).toISOString();
  const { data: duplicates } = await supabase.from('transactions')
    .select('id').eq('account_id', accountId).eq('amount', txn.amount)
    .gte('created_at', sixtySecondsAgo).neq('id', txn.id);

  if ((duplicates?.length || 0) > 0) {
    results.push({ triggered: true, rule: 'DUPLICATE_TRANSACTION', riskScore: 80,
      severity: 'high', description: `Duplicate ₱${txn.amount} transaction detected within 60 seconds` });
  }

  // Rule 2: Rapid fire (5+ transactions in 10 minutes)
  const tenMinutesAgo = new Date(Date.now() - 600000).toISOString();
  const { count: rapidCount } = await supabase.from('transactions')
    .select('id', { count: 'exact' }).eq('account_id', accountId).gte('created_at', tenMinutesAgo);

  if ((rapidCount || 0) >= 5) {
    results.push({ triggered: true, rule: 'RAPID_TRANSACTIONS', riskScore: 60,
      severity: 'medium', description: `${rapidCount} transactions in the last 10 minutes` });
  }

  // Rule 3: Large transaction (3× avg monthly)
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 3600000).toISOString();
  const { data: monthlyTxns } = await supabase.from('transactions')
    .select('amount').eq('account_id', accountId).gte('created_at', thirtyDaysAgo);

  if (monthlyTxns && monthlyTxns.length > 0) {
    const avgMonthly = monthlyTxns.reduce((s, t) => s + t.amount, 0) / monthlyTxns.length;
    if (txn.amount > avgMonthly * 3) {
      results.push({ triggered: true, rule: 'LARGE_TRANSACTION', riskScore: 50,
        severity: 'medium', description: `Transaction ₱${txn.amount} is ${(txn.amount / avgMonthly).toFixed(1)}× monthly average` });
    }
  }

  // Rule 4: Off-hours activity (10pm–5am)
  const hour = new Date().getHours();
  if (hour >= 22 || hour < 5) {
    results.push({ triggered: true, rule: 'OFF_HOURS_ACTIVITY', riskScore: 30,
      severity: 'low', description: `Transaction at ${new Date().toLocaleTimeString()} (off-hours)` });
  }

  // Return highest-risk result
  if (results.length === 0) return { triggered: false, rule: '', riskScore: 0, severity: 'low', description: '' };
  return results.sort((a, b) => b.riskScore - a.riskScore)[0];
}

async function checkLoanFraud(loanId: string, userId: string) {
  // Rule: Loan status changed to active within 1h by same officer who created it
  const { data: loan } = await supabase.from('loans').select('officer_id, disbursed_at, created_at').eq('id', loanId).single();
  if (!loan) return;

  const timeDiff = new Date(loan.disbursed_at).getTime() - new Date(loan.created_at).getTime();
  if (timeDiff < 3600000 && loan.officer_id === userId) {
    await supabase.from('fraud_alerts').insert({
      loan_id: loanId,
      rule_triggered: 'RAPID_LOAN_DISBURSEMENT',
      risk_score: 70,
      severity: 'high',
      description: 'Loan created and disbursed within 1 hour by the same officer',
    });
  }
}

// ─────────────────────────────────────────────
// 11. FRAUD MANAGEMENT ROUTES
// ─────────────────────────────────────────────

app.get('/api/fraud/alerts', authenticate, async (req: AuthRequest, res: Response) => {
  const { status, severity, page = '1' } = req.query;
  const limit = 20;
  const offset = (parseInt(page as string) - 1) * limit;

  let query = supabase
    .from('fraud_alerts')
    .select(`*, transactions(amount, type, channel), clients(full_name, client_code)`, { count: 'exact' })
    .range(offset, offset + limit - 1)
    .order('detected_at', { ascending: false });

  if (status) query = query.eq('status', status);
  if (severity) query = query.eq('severity', severity);

  const { data, error, count } = await query;
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ data, total: count });
});

app.put('/api/fraud/alerts/:id/resolve', authenticate, async (req: AuthRequest, res: Response) => {
  const { status, resolution_notes } = req.body;
  if (!['resolved', 'false_positive', 'investigating'].includes(status)) {
    return res.status(400).json({ error: 'Invalid resolution status' });
  }

  const { data, error } = await supabase.from('fraud_alerts').update({
    status, resolution_notes, resolved_by: req.user!.id, resolved_at: new Date().toISOString(),
  }).eq('id', req.params.id).select().single();

  if (error) return res.status(500).json({ error: error.message });

  // Unfreeze account if false positive
  if (status === 'false_positive' && data.transaction_id) {
    const { data: txn } = await supabase.from('transactions').select('account_id').eq('id', data.transaction_id).single();
    if (txn) await supabase.from('savings_accounts').update({ status: 'active' }).eq('id', txn.account_id);
  }

  return res.json(data);
});

// ─────────────────────────────────────────────
// 12. REPORTS ROUTES
// ─────────────────────────────────────────────

app.get('/api/reports/portfolio', authenticate, async (_req: AuthRequest, res: Response) => {
  const [loans, clients, savings, fraudAlerts] = await Promise.all([
    supabase.from('loans').select('status, principal, outstanding_balance'),
    supabase.from('clients').select('risk_level, kyc_status'),
    supabase.from('savings_accounts').select('balance, status'),
    supabase.from('fraud_alerts').select('severity, status').eq('status', 'open'),
  ]);

  const activeLoans = loans.data?.filter(l => l.status === 'active') || [];
  const totalPortfolio = activeLoans.reduce((s, l) => s + l.outstanding_balance, 0);
  const totalSavings = savings.data?.filter(s => s.status === 'active').reduce((sum, s) => sum + s.balance, 0) || 0;
  const openFraudAlerts = fraudAlerts.data?.length || 0;

  return res.json({
    summary: {
      totalClients: clients.data?.length || 0,
      activeLoans: activeLoans.length,
      totalPortfolio,
      totalSavings,
      openFraudAlerts,
      portfolioAtRisk: totalPortfolio > 0
        ? (activeLoans.filter(l => l.outstanding_balance > 0).length / activeLoans.length * 100).toFixed(2)
        : 0,
    },
    loansByStatus: Object.entries(
      (loans.data || []).reduce((acc, l) => ({ ...acc, [l.status]: (acc[l.status as string] || 0) + 1 }), {} as Record<string, number>)
    ),
    clientsByRisk: Object.entries(
      (clients.data || []).reduce((acc, c) => ({ ...acc, [c.risk_level]: (acc[c.risk_level] || 0) + 1 }), {} as Record<string, number>)
    ),
  });
});

// ─────────────────────────────────────────────
// 13. Global error handler
// ─────────────────────────────────────────────

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// ─────────────────────────────────────────────
// 14. Serve React frontend in production
// ─────────────────────────────────────────────
if (process.env.NODE_ENV === 'production') {
  const clientBuild = path.join(__dirname, '../../dist/public');
  app.use(express.static(clientBuild));
  app.get('*', (_req: Request, res: Response) => {
    res.sendFile(path.join(clientBuild, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`\n🏦  Microfinance System running!`);
  console.log(`   API  → http://localhost:${PORT}/api`);
  if (process.env.NODE_ENV !== 'production') {
    console.log(`   UI   → http://localhost:5173  (Vite dev server)`);
  } else {
    console.log(`   UI   → http://localhost:${PORT}`);
  }
  console.log('');
});

export default app;
