-- ============================================================
-- Smart Microfinance Management System - PostgreSQL Schema
-- Compatible with Supabase
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─────────────────────────────────────────────
-- ROLES: defines access control permissions
-- ─────────────────────────────────────────────
CREATE TABLE roles (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(50) NOT NULL UNIQUE,         -- e.g. admin, loan_officer, auditor
  permissions JSONB NOT NULL DEFAULT '{}',         -- {"loans.create": true, "reports.view": true}
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO roles (name, permissions) VALUES
  ('admin',        '{"*": true}'),
  ('loan_officer', '{"clients.*": true, "loans.*": true, "repayments.*": true, "savings.*": true, "reports.view": true}'),
  ('auditor',      '{"reports.*": true, "audit_logs.view": true, "fraud.*": true}'),
  ('teller',       '{"transactions.create": true, "savings.view": true, "repayments.create": true}');

-- ─────────────────────────────────────────────
-- USERS: system staff who operate the platform
-- ─────────────────────────────────────────────
CREATE TABLE users (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email               VARCHAR(255) NOT NULL UNIQUE,
  password_hash       TEXT NOT NULL,
  full_name           VARCHAR(255) NOT NULL,
  role_id             UUID NOT NULL REFERENCES roles(id),
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at       TIMESTAMPTZ,
  refresh_token_hash  TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role_id ON users(role_id);

-- ─────────────────────────────────────────────
-- CLIENTS: microfinance borrowers/savers (KYC)
-- ─────────────────────────────────────────────
CREATE TABLE clients (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_code     VARCHAR(20) NOT NULL UNIQUE,     -- e.g. CLT-0001
  full_name       VARCHAR(255) NOT NULL,
  national_id     VARCHAR(50) NOT NULL UNIQUE,
  date_of_birth   DATE,
  gender          VARCHAR(10),
  phone           VARCHAR(20) NOT NULL,
  email           VARCHAR(255),
  address         TEXT,
  barangay        VARCHAR(100),
  municipality    VARCHAR(100),
  province        VARCHAR(100),
  credit_score    SMALLINT NOT NULL DEFAULT 600     -- 300–850
                    CHECK (credit_score BETWEEN 300 AND 850),
  kyc_status      VARCHAR(20) NOT NULL DEFAULT 'pending'
                    CHECK (kyc_status IN ('pending','verified','rejected')),
  risk_level      VARCHAR(10) NOT NULL DEFAULT 'low'
                    CHECK (risk_level IN ('low','medium','high')),
  assigned_officer UUID REFERENCES users(id),
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_clients_national_id ON clients(national_id);
CREATE INDEX idx_clients_phone       ON clients(phone);
CREATE INDEX idx_clients_credit_score ON clients(credit_score);
CREATE INDEX idx_clients_risk_level  ON clients(risk_level);

-- ─────────────────────────────────────────────
-- LOANS: loan products issued to clients
-- ─────────────────────────────────────────────
CREATE TABLE loans (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  loan_code       VARCHAR(20) NOT NULL UNIQUE,     -- e.g. LN-2024-0001
  client_id       UUID NOT NULL REFERENCES clients(id),
  officer_id      UUID NOT NULL REFERENCES users(id),
  product_type    VARCHAR(50) NOT NULL DEFAULT 'regular'
                    CHECK (product_type IN ('regular','emergency','business','agricultural')),
  principal       NUMERIC(14,2) NOT NULL CHECK (principal > 0),
  interest_rate   NUMERIC(5,4) NOT NULL,           -- e.g. 0.0200 = 2% monthly
  term_months     SMALLINT NOT NULL CHECK (term_months > 0),
  payment_freq    VARCHAR(20) NOT NULL DEFAULT 'monthly'
                    CHECK (payment_freq IN ('weekly','bi-weekly','monthly')),
  status          VARCHAR(20) NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','approved','active','completed','defaulted','cancelled')),
  purpose         TEXT,
  total_payable   NUMERIC(14,2),                   -- computed on approval
  outstanding_balance NUMERIC(14,2),
  approved_by     UUID REFERENCES users(id),
  approved_at     TIMESTAMPTZ,
  disbursed_at    TIMESTAMPTZ,
  maturity_date   DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_loans_client_id  ON loans(client_id);
CREATE INDEX idx_loans_officer_id ON loans(officer_id);
CREATE INDEX idx_loans_status     ON loans(status);
CREATE INDEX idx_loans_disbursed  ON loans(disbursed_at);

-- ─────────────────────────────────────────────
-- REPAYMENTS: loan repayment schedule & history
-- ─────────────────────────────────────────────
CREATE TABLE repayments (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  loan_id         UUID NOT NULL REFERENCES loans(id),
  installment_no  SMALLINT NOT NULL,
  amount_due      NUMERIC(14,2) NOT NULL,
  principal_portion NUMERIC(14,2),
  interest_portion  NUMERIC(14,2),
  penalty_amount    NUMERIC(14,2) NOT NULL DEFAULT 0,
  amount_paid     NUMERIC(14,2) NOT NULL DEFAULT 0,
  due_date        DATE NOT NULL,
  paid_at         TIMESTAMPTZ,
  status          VARCHAR(20) NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','partial','paid','overdue','waived')),
  collected_by    UUID REFERENCES users(id),
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_repayments_loan_id  ON repayments(loan_id);
CREATE INDEX idx_repayments_due_date ON repayments(due_date);
CREATE INDEX idx_repayments_status   ON repayments(status);
CREATE UNIQUE INDEX idx_repayments_installment ON repayments(loan_id, installment_no);

-- ─────────────────────────────────────────────
-- SAVINGS_ACCOUNTS: voluntary savings products
-- ─────────────────────────────────────────────
CREATE TABLE savings_accounts (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_number  VARCHAR(20) NOT NULL UNIQUE,     -- e.g. SAV-0001
  client_id       UUID NOT NULL REFERENCES clients(id),
  account_type    VARCHAR(30) NOT NULL DEFAULT 'regular'
                    CHECK (account_type IN ('regular','time_deposit','emergency')),
  balance         NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
  interest_rate   NUMERIC(5,4) NOT NULL DEFAULT 0.0050,  -- 0.5% monthly
  status          VARCHAR(20) NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active','dormant','closed','frozen')),
  opened_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_txn_at     TIMESTAMPTZ,
  closed_at       TIMESTAMPTZ
);

CREATE INDEX idx_savings_client_id ON savings_accounts(client_id);
CREATE INDEX idx_savings_status    ON savings_accounts(status);

-- ─────────────────────────────────────────────
-- TRANSACTIONS: all money movements (deposits/withdrawals)
-- ─────────────────────────────────────────────
CREATE TABLE transactions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id      UUID NOT NULL REFERENCES savings_accounts(id),
  type            VARCHAR(20) NOT NULL
                    CHECK (type IN ('deposit','withdrawal','interest','fee','transfer_in','transfer_out')),
  amount          NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  balance_after   NUMERIC(14,2) NOT NULL,
  channel         VARCHAR(30) NOT NULL DEFAULT 'branch'
                    CHECK (channel IN ('branch','mobile','atm','online','agent')),
  reference_no    VARCHAR(50) UNIQUE,
  description     TEXT,
  processed_by    UUID REFERENCES users(id),
  ip_address      INET,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_transactions_account_id ON transactions(account_id);
CREATE INDEX idx_transactions_created_at ON transactions(created_at);
CREATE INDEX idx_transactions_type       ON transactions(type);
CREATE INDEX idx_transactions_channel    ON transactions(channel);

-- ─────────────────────────────────────────────
-- FRAUD_ALERTS: flagged suspicious activities
-- ─────────────────────────────────────────────
CREATE TABLE fraud_alerts (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id  UUID REFERENCES transactions(id),
  loan_id         UUID REFERENCES loans(id),
  client_id       UUID REFERENCES clients(id),
  rule_triggered  VARCHAR(100) NOT NULL,           -- e.g. DUPLICATE_TRANSACTION
  risk_score      SMALLINT NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
  severity        VARCHAR(10) NOT NULL
                    CHECK (severity IN ('low','medium','high','critical')),
  status          VARCHAR(20) NOT NULL DEFAULT 'open'
                    CHECK (status IN ('open','investigating','resolved','false_positive')),
  description     TEXT,
  detected_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at     TIMESTAMPTZ,
  resolved_by     UUID REFERENCES users(id),
  resolution_notes TEXT
);

CREATE INDEX idx_fraud_transaction_id ON fraud_alerts(transaction_id);
CREATE INDEX idx_fraud_client_id      ON fraud_alerts(client_id);
CREATE INDEX idx_fraud_status         ON fraud_alerts(status);
CREATE INDEX idx_fraud_detected_at    ON fraud_alerts(detected_at);
CREATE INDEX idx_fraud_severity       ON fraud_alerts(severity);

-- ─────────────────────────────────────────────
-- AUDIT_LOGS: immutable change history
-- ─────────────────────────────────────────────
CREATE TABLE audit_logs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES users(id),
  action      VARCHAR(50) NOT NULL,                -- e.g. CREATE, UPDATE, DELETE, LOGIN
  table_name  VARCHAR(50),
  record_id   UUID,
  old_values  JSONB,
  new_values  JSONB,
  ip_address  INET,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_user_id    ON audit_logs(user_id);
CREATE INDEX idx_audit_table_name ON audit_logs(table_name);
CREATE INDEX idx_audit_record_id  ON audit_logs(record_id);
CREATE INDEX idx_audit_created_at ON audit_logs(created_at);

-- ─────────────────────────────────────────────
-- TRIGGERS: auto-update updated_at timestamps
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated_at    BEFORE UPDATE ON users    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER clients_updated_at  BEFORE UPDATE ON clients  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER loans_updated_at    BEFORE UPDATE ON loans    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─────────────────────────────────────────────
-- TRIGGER: auto-create audit log on loan changes
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION audit_loan_changes()
RETURNS TRIGGER AS $$
BEGIN
  IF (TG_OP = 'UPDATE') THEN
    INSERT INTO audit_logs(action, table_name, record_id, old_values, new_values)
    VALUES('UPDATE', 'loans', NEW.id, row_to_json(OLD)::jsonb, row_to_json(NEW)::jsonb);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER loans_audit AFTER UPDATE ON loans FOR EACH ROW EXECUTE FUNCTION audit_loan_changes();

-- ─────────────────────────────────────────────
-- ROW LEVEL SECURITY (Supabase)
-- ─────────────────────────────────────────────
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE loans   ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

-- Policy: loan officers see only their assigned clients
CREATE POLICY officer_sees_own_clients ON clients
  USING (assigned_officer = auth.uid() OR
         EXISTS (SELECT 1 FROM users u JOIN roles r ON u.role_id = r.id
                 WHERE u.id = auth.uid() AND r.name IN ('admin','auditor')));
