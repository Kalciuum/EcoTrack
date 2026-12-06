import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const AI_ATTEMPT_TIMEOUT_MS = 14000;
let primaryCooldownUntil = 0;

// Session signing key (prefers process.env, falls back to fresh in-memory key)
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

type AccountRole = 'superadmin' | 'officer' | 'admin' | 'vendor' | 'student';
type AccountStatus = 'Pending' | 'Approved' | 'Declined';

const ROLE_LABELS: Record<AccountRole, string> = {
  superadmin: 'Website Admin',
  admin: 'Campus Manager',
  officer: 'GreenTeam Leader',
  vendor: 'Shop Manager',
  student: 'Student / Staff',
};

const APPROVAL_REQUIRED_ROLES = new Set<AccountRole>(['admin', 'officer', 'vendor']);

interface StoredAccount {
  id: string;
  fullName: string;
  email: string;
  role: AccountRole;
  roleLabel: string;
  organization: string;
  applicationReason: string;
  status: AccountStatus;
  passwordHash: string;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewNotes?: string;
}

interface AccountsStore {
  accounts: StoredAccount[];
}

interface AuthTokenPayload {
  sub: string;
  email: string;
  role: AccountRole;
  roleLabel: string;
  fullName: string;
  organization: string;
  iat: number;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  authUser?: AuthTokenPayload;
}

const DATA_DIR = path.resolve(__dirname, 'data');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'accounts.json');

function ensureAccountsPathSafe(): string {
  const normalizedBase = DATA_DIR + path.sep;
  if (!ACCOUNTS_FILE.startsWith(normalizedBase)) {
    throw new Error('Invalid accounts storage path configuration.');
  }
  return ACCOUNTS_FILE;
}

function readAccountsStore(): AccountsStore {
  const target = ensureAccountsPathSafe();
  try {
    if (!fs.existsSync(target)) {
      return { accounts: [] };
    }
    const raw = fs.readFileSync(target, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AccountsStore>;
    if (parsed && Array.isArray(parsed.accounts)) {
      return {
        accounts: parsed.accounts.filter(
          (a): a is StoredAccount =>
            Boolean(a && typeof a === 'object' && typeof a.id === 'string' && typeof a.email === 'string')
        ),
      };
    }
  } catch (err) {
    console.error('[EcoTrack Auth Store Read Error]', err);
  }
  return { accounts: [] };
}

function writeAccountsStore(store: AccountsStore): void {
  const target = ensureAccountsPathSafe();
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = path.resolve(DATA_DIR, `accounts.${process.pid}.tmp`);
  if (!tempFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp file path.');
  }
  fs.writeFileSync(tempFile, JSON.stringify(store, null, 2), { mode: 0o600 });
  fs.renameSync(tempFile, target);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeSecretEqual(input: string, secret: string): boolean {
  const digestA = crypto.createHash('sha256').update(input).digest();
  const digestB = crypto.createHash('sha256').update(secret).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function isAdminConfigured(store: AccountsStore): boolean {
  if (getEnvAdminPasscode().length > 0) return true;
  return store.accounts.some(
    (a) => a.role === 'superadmin' && a.status === 'Approved'
  );
}

function signAuthToken(payload: Omit<AuthTokenPayload, 'iat' | 'exp'>): string {
  const now = Date.now();
  const fullPayload: AuthTokenPayload = {
    ...payload,
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifyAuthToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const bufA = Buffer.from(providedSig);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as AuthTokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function toPublicAccount(account: StoredAccount) {
  return {
    id: account.id,
    fullName: account.fullName,
    email: account.email,
    role: account.role,
    roleLabel: ROLE_LABELS[account.role] || account.roleLabel,
    organization: account.organization,
    applicationReason: account.applicationReason,
    status: account.status,
    createdAt: account.createdAt,
    reviewedAt: account.reviewedAt,
    reviewedBy: account.reviewedBy,
    reviewNotes: account.reviewNotes,
  };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Authentication required. Please sign in to continue.',
    });
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    return res.status(401).json({
      error: 'Your session is invalid or expired. Please sign in again.',
    });
  }

  if (payload.sub !== 'env-superadmin') {
    const store = readAccountsStore();
    const account = store.accounts.find((a) => a.id === payload.sub);
    if (!account || account.status !== 'Approved') {
      return res.status(401).json({
        error: 'This account is no longer active. Please sign in again.',
      });
    }
    req.authUser = {
      ...payload,
      role: account.role,
      roleLabel: ROLE_LABELS[account.role],
      fullName: account.fullName,
      email: account.email,
      organization: account.organization,
    };
  } else {
    if (getEnvAdminPasscode().length === 0) {
      return res.status(401).json({
        error: 'Session expired. Please sign in again.',
      });
    }
    req.authUser = payload;
  }

  return next();
}

function requireRole(...allowedRoles: AccountRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser || !allowedRoles.includes(req.authUser.role)) {
      return res.status(403).json({
        error: 'You do not have permission for this action.',
      });
    }
    return next();
  };
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw Object.assign(
      new Error('Gemini API key is not configured in Settings > Secrets.'),
      { statusCode: 500 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        Object.assign(new Error('AI request timed out. Please try again.'), {
          status: 504,
        })
      );
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function generateWithFallback<T>(
  runForModel: (model: string, thinkingLevel: ThinkingLevel) => Promise<T>
): Promise<T> {
  const usePrimary = Date.now() >= primaryCooldownUntil;
  const plan: Array<{ model: string; level: ThinkingLevel; delayMs: number }> = usePrimary
    ? [
        { model: PRIMARY_MODEL, level: ThinkingLevel.LOW, delayMs: 0 },
        { model: FALLBACK_MODEL, level: ThinkingLevel.MINIMAL, delayMs: 200 },
        { model: FALLBACK_MODEL, level: ThinkingLevel.MINIMAL, delayMs: 700 },
      ]
    : [
        { model: FALLBACK_MODEL, level: ThinkingLevel.MINIMAL, delayMs: 0 },
        { model: FALLBACK_MODEL, level: ThinkingLevel.MINIMAL, delayMs: 600 },
      ];

  let lastError: unknown;
  for (let i = 0; i < plan.length; i++) {
    const step = plan[i];
    if (step.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, step.delayMs));
    }
    try {
      return await withTimeout(
        runForModel(step.model, step.level),
        AI_ATTEMPT_TIMEOUT_MS
      );
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (step.model === PRIMARY_MODEL) {
        primaryCooldownUntil = Date.now() + 60_000;
      }
    }
  }
  throw lastError;
}

function handleAiError(res: Response, err: unknown, fallbackMessage: string) {
  const errorObj = err as { status?: number; statusCode?: number; message?: string };
  let rawMessage = errorObj?.message || fallbackMessage;
  if (rawMessage.trim().startsWith('{')) {
    try {
      const parsedErr = JSON.parse(rawMessage) as {
        error?: { message?: string };
      };
      if (parsedErr?.error?.message) {
        rawMessage = parsedErr.error.message;
      }
    } catch {
      // keep rawMessage
    }
  }
  const status = errorObj?.statusCode || errorObj?.status || 500;

  let friendlyMessage = rawMessage;
  if (
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('API key not valid')
  ) {
    friendlyMessage =
      'Invalid Gemini API key. Verify your Gemini API key in Settings > Secrets.';
  } else if (rawMessage.includes('PERMISSION_DENIED') || status === 403) {
    friendlyMessage =
      'Permission denied by Gemini API. Check your API key in Settings > Secrets.';
  } else if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    friendlyMessage =
      'AI rate limit or quota reached. Please wait a moment and try again.';
  } else if (status === 503 || status === 504 || rawMessage.includes('high demand')) {
    friendlyMessage =
      'The AI service is temporarily busy. Please try again in a few seconds.';
  } else if (status === 400 && !errorObj?.statusCode) {
    friendlyMessage =
      'Unable to process the submitted packaging input or image. Try a JPG/PNG photo or add a short description.';
  }

  console.error('[EcoTrack AI Error]', status, rawMessage);
  return res.status(status >= 400 && status < 600 ? status : 500).json({
    error: friendlyMessage,
  });
}

function parseAiJson(rawText: string | undefined): Record<string, unknown> {
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error('AI returned an empty response. Please try again.');
  }
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    }
  }
  throw new Error('AI returned an unexpected format. Please try again.');
}

function normalizeComplianceStatus(
  value: unknown
): 'Compliant' | 'Transitioning' | 'Non-Compliant' {
  if (value === 'Compliant' || value === 'Transitioning' || value === 'Non-Compliant') {
    return value;
  }
  return 'Non-Compliant';
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.map((v) => String(v ?? '').trim()).filter(Boolean)
    : [];
}

const app = express();
app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'EcoTrack API' });
});

// Auth Status (safe public metadata only — no user PII)
app.get('/api/auth/status', (_req: Request, res: Response) => {
  const store = readAccountsStore();
  const envPasscodeActive = getEnvAdminPasscode().length > 0;
  res.json({
    adminConfigured: isAdminConfigured(store),
    envPasscodeActive,
    roleLabels: ROLE_LABELS,
  });
});

// First-Run Website Admin Setup / Claim (locks permanently once claimed or ADMIN_PASSCODE is set)
app.post('/api/auth/bootstrap-admin', (req: Request, res: Response) => {
  try {
    const store = readAccountsStore();
    if (isAdminConfigured(store)) {
      return res.status(409).json({
        error: 'The Website Admin account has already been configured. Sign in instead.',
      });
    }

    const { fullName, email, password } = req.body as {
      fullName?: string;
      email?: string;
      password?: string;
    };

    const trimmedName = typeof fullName === 'string' ? fullName.trim() : '';
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';

    if (trimmedName.length < 2) {
      return res.status(400).json({
        error: 'Enter the Website Admin name (at least 2 characters).',
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        error: 'Enter a valid email address for the Website Admin.',
      });
    }
    if (rawPassword.length < 8) {
      return res.status(400).json({
        error: 'Choose a strong Website Admin password (at least 8 characters).',
      });
    }

    const existingEmail = store.accounts.find((a) => a.email === normalizedEmail);
    if (existingEmail) {
      return res.status(409).json({
        error: 'An account with this email already exists.',
      });
    }

    const now = new Date().toISOString();
    const adminAccount: StoredAccount = {
      id: `acc-admin-${Date.now()}`,
      fullName: trimmedName,
      email: normalizedEmail,
      role: 'superadmin',
      roleLabel: ROLE_LABELS.superadmin,
      organization: 'EcoTrack Administration',
      applicationReason: 'Primary Website Admin',
      status: 'Approved',
      passwordHash: hashPassword(rawPassword),
      createdAt: now,
      reviewedAt: now,
      reviewedBy: 'System Bootstrap',
      reviewNotes: 'First-run Website Admin account claimed',
    };

    store.accounts.push(adminAccount);
    writeAccountsStore(store);

    const token = signAuthToken({
      sub: adminAccount.id,
      email: adminAccount.email,
      role: adminAccount.role,
      roleLabel: adminAccount.roleLabel,
      fullName: adminAccount.fullName,
      organization: adminAccount.organization,
    });

    return res.status(201).json({
      token,
      user: toPublicAccount(adminAccount),
    });
  } catch (err) {
    console.error('[EcoTrack Bootstrap Admin Error]', err);
    return res.status(500).json({
      error: 'Failed to initialize Website Admin account.',
    });
  }
});

// Account Registration / Application
app.post('/api/auth/register', (req: Request, res: Response) => {
  try {
    const { fullName, email, password, role, organization, applicationReason } =
      req.body as {
        fullName?: string;
        email?: string;
        password?: string;
        role?: string;
        organization?: string;
        applicationReason?: string;
      };

    const trimmedName = typeof fullName === 'string' ? fullName.trim() : '';
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const rawPassword = typeof password === 'string' ? password : '';
    const requestedRole = role as AccountRole;
    const trimmedOrg = typeof organization === 'string' ? organization.trim() : '';
    const trimmedReason =
      typeof applicationReason === 'string' ? applicationReason.trim() : '';

    if (
      requestedRole !== 'student' &&
      requestedRole !== 'vendor' &&
      requestedRole !== 'admin' &&
      requestedRole !== 'officer'
    ) {
      return res.status(403).json({
        error: 'Only Student / Staff, Shop Manager, Campus Manager, or GreenTeam Leader accounts can be requested here.',
      });
    }

    if (trimmedName.length < 2) {
      return res.status(400).json({
        error: 'Enter your full name (at least 2 characters).',
      });
    }
    if (trimmedName.toLowerCase() === 'admin' || normalizedEmail === 'admin@ecotrack.edu') {
      return res.status(403).json({
        error: 'The ADMIN name and admin email are reserved for the Website Admin.',
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        error: 'Enter a valid campus email address.',
      });
    }
    if (rawPassword.length < 8) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters long to protect your account.',
      });
    }
    if (APPROVAL_REQUIRED_ROLES.has(requestedRole) && trimmedOrg.length < 2) {
      return res.status(400).json({
        error: `Please enter your shop, team, or department name for your ${ROLE_LABELS[requestedRole]} application.`,
      });
    }

    const store = readAccountsStore();
    const existing = store.accounts.find((a) => a.email === normalizedEmail);
    if (existing) {
      if (existing.status === 'Pending') {
        return res.status(409).json({
          error: `An application for ${normalizedEmail} (${existing.roleLabel}) is already waiting for Website Admin approval.`,
        });
      }
      if (existing.status === 'Approved') {
        return res.status(409).json({
          error: 'An account with this email already exists. Please sign in instead.',
        });
      }
      // Allow re-application if previously declined
      store.accounts = store.accounts.filter((a) => a.id !== existing.id);
    }

    const requiresApproval = APPROVAL_REQUIRED_ROLES.has(requestedRole);
    const now = new Date().toISOString();
    const account: StoredAccount = {
      id: `acc-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      fullName: trimmedName,
      email: normalizedEmail,
      role: requestedRole,
      roleLabel: ROLE_LABELS[requestedRole],
      organization:
        trimmedOrg || (requestedRole === 'student' ? 'Campus Community' : ''),
      applicationReason: trimmedReason,
      status: requiresApproval ? 'Pending' : 'Approved',
      passwordHash: hashPassword(rawPassword),
      createdAt: now,
      ...(requiresApproval
        ? {}
        : {
            reviewedAt: now,
            reviewedBy: 'Automatic (Student / Staff Access)',
          }),
    };

    store.accounts.push(account);
    writeAccountsStore(store);

    if (requiresApproval) {
      return res.status(201).json({
        status: 'Pending',
        message: `Your ${account.roleLabel} application was submitted. Sign in once the Website Admin accepts your account.`,
        account: toPublicAccount(account),
      });
    }

    const token = signAuthToken({
      sub: account.id,
      email: account.email,
      role: account.role,
      roleLabel: account.roleLabel,
      fullName: account.fullName,
      organization: account.organization,
    });

    return res.status(201).json({
      status: 'Approved',
      message: `${account.roleLabel} account created and signed in.`,
      token,
      user: toPublicAccount(account),
    });
  } catch (err) {
    console.error('[EcoTrack Register Error]', err);
    return res.status(500).json({
      error: 'Failed to submit account registration.',
    });
  }
});

// Password-Protected Account Sign In (supports Name or Email + Role Lock)
app.post('/api/auth/login', (req: Request, res: Response) => {
  try {
    const { identifier, email, password, expectedRole, loginAsAdmin } = req.body as {
      identifier?: string;
      email?: string;
      password?: string;
      expectedRole?: AccountRole;
      loginAsAdmin?: boolean;
    };

    const rawIdent =
      typeof identifier === 'string' && identifier.trim()
        ? identifier.trim()
        : typeof email === 'string'
          ? email.trim()
          : '';
    const normalized = rawIdent.toLowerCase();
    const rawPassword = typeof password === 'string' ? password : '';
    const targetRole: AccountRole | undefined =
      expectedRole || (loginAsAdmin ? 'superadmin' : undefined);

    if (!rawPassword) {
      return res.status(400).json({
        error: 'Enter your password.',
      });
    }

    const store = readAccountsStore();
    const envPasscode = getEnvAdminPasscode();

    // If ADMIN_PASSCODE secret is set in environment, it always overrides fallback hashes for Website Admin login
    if (
      envPasscode.length > 0 &&
      (targetRole === 'superadmin' || normalized === 'admin' || normalized === 'admin@ecotrack.edu')
    ) {
      if (targetRole && targetRole !== 'superadmin') {
        return res.status(403).json({
          error: 'Use the Website Admin option to sign in as ADMIN.',
        });
      }
      if (
        normalized &&
        normalized !== 'admin' &&
        normalized !== 'admin@ecotrack.edu'
      ) {
        return res.status(403).json({
          error: 'Website Admin login is locked to the ADMIN account.',
        });
      }
      if (!timingSafeSecretEqual(rawPassword, envPasscode)) {
        return res.status(401).json({
          error: 'Invalid Website Admin password.',
        });
      }
      const adminEmail =
        normalized && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)
          ? normalized
          : 'admin@ecotrack.edu';
      const token = signAuthToken({
        sub: 'env-superadmin',
        email: adminEmail,
        role: 'superadmin',
        roleLabel: ROLE_LABELS.superadmin,
        fullName: 'ADMIN',
        organization: 'EcoTrack Administration',
      });
      return res.json({
        token,
        user: {
          id: 'env-superadmin',
          fullName: 'ADMIN',
          email: adminEmail,
          role: 'superadmin' as AccountRole,
          roleLabel: ROLE_LABELS.superadmin,
          organization: 'EcoTrack Administration',
          applicationReason: 'Configured Admin Secret',
          status: 'Approved' as AccountStatus,
          createdAt: new Date().toISOString(),
        },
      });
    }

    if (!normalized) {
      return res.status(400).json({
        error:
          targetRole === 'superadmin'
            ? 'Enter the ADMIN name and password.'
            : 'Enter your name or email.',
      });
    }

    if (
      targetRole === 'superadmin' &&
      normalized !== 'admin' &&
      normalized !== 'admin@ecotrack.edu'
    ) {
      return res.status(403).json({
        error: 'Website Admin login is locked to the ADMIN account.',
      });
    }

    let account = store.accounts.find((a) => a.email === normalized);
    if (!account) {
      const nameMatches = store.accounts.filter(
        (a) => a.fullName.toLowerCase() === normalized
      );
      if (nameMatches.length > 1) {
        return res.status(400).json({
          error: 'Multiple accounts share that name. Enter your email instead.',
        });
      }
      account = nameMatches[0];
    }

    if (!account) {
      return res.status(401).json({
        error: 'Invalid name/email or password.',
      });
    }

    // If ADMIN_PASSCODE is set and user signs in with the stored superadmin account, verify against envPasscode
    if (account.role === 'superadmin' && envPasscode.length > 0) {
      if (!timingSafeSecretEqual(rawPassword, envPasscode)) {
        return res.status(401).json({
          error: 'Invalid Website Admin password.',
        });
      }
    } else if (!verifyPassword(rawPassword, account.passwordHash)) {
      return res.status(401).json({
        error: 'Invalid name/email or password.',
      });
    }

    if (targetRole === 'superadmin' && account.role !== 'superadmin') {
      return res.status(403).json({
        error: 'Website Admin login is locked to the ADMIN account.',
      });
    }

    if (targetRole && targetRole !== 'superadmin' && account.role !== targetRole) {
      if (account.role === 'superadmin') {
        return res.status(403).json({
          error: 'Use the Website Admin option to sign in as ADMIN.',
        });
      }
      return res.status(403).json({
        error: `This account is a ${account.roleLabel}, not ${ROLE_LABELS[targetRole]}.`,
      });
    }

    if (account.status === 'Pending') {
      return res.status(403).json({
        error: `Your ${account.roleLabel} application is pending approval from the Website Admin.`,
      });
    }
    if (account.status === 'Declined') {
      return res.status(403).json({
        error: `Your ${account.roleLabel} application was declined${
          account.reviewNotes ? `: ${account.reviewNotes}` : '.'
        }`,
      });
    }

    const token = signAuthToken({
      sub: account.id,
      email: account.email,
      role: account.role,
      roleLabel: ROLE_LABELS[account.role],
      fullName: account.fullName,
      organization: account.organization,
    });

    return res.json({
      token,
      user: toPublicAccount(account),
    });
  } catch (err) {
    console.error('[EcoTrack Login Error]', err);
    return res.status(500).json({
      error: 'Unable to sign in right now.',
    });
  }
});

// Current Signed-In Account Verification
app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  return res.json({ user: req.authUser });
});

// Website Admin Only: List All Labeled Accounts & Applications
app.get(
  '/api/admin/accounts',
  requireAuth,
  requireRole('superadmin'),
  (_req: AuthenticatedRequest, res: Response) => {
    const store = readAccountsStore();
    const sorted = [...store.accounts]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toPublicAccount);
    return res.json({ accounts: sorted });
  }
);

// Website Admin Only: Accept or Decline Campus Manager / GreenTeam Leader / Shop Manager Accounts
app.post(
  '/api/admin/accounts/:id/review',
  requireAuth,
  requireRole('superadmin'),
  (req: AuthenticatedRequest, res: Response) => {
    const accountId = req.params.id;
    const { decision, reviewNotes } = req.body as {
      decision?: string;
      reviewNotes?: string;
    };

    if (decision !== 'Approved' && decision !== 'Declined') {
      return res.status(400).json({
        error: 'Decision must be Approved or Declined.',
      });
    }

    const store = readAccountsStore();
    const targetIndex = store.accounts.findIndex((a) => a.id === accountId);
    if (targetIndex === -1) {
      return res.status(404).json({ error: 'Account application not found.' });
    }

    const target = store.accounts[targetIndex];
    if (target.role === 'superadmin') {
      return res.status(400).json({
        error: 'The primary Website Admin account cannot be modified here.',
      });
    }

    const updated: StoredAccount = {
      ...target,
      status: decision,
      reviewedAt: new Date().toISOString(),
      reviewedBy: req.authUser?.fullName || 'Website Admin',
      reviewNotes:
        typeof reviewNotes === 'string' && reviewNotes.trim()
          ? reviewNotes.trim()
          : undefined,
    };

    store.accounts[targetIndex] = updated;
    writeAccountsStore(store);

    return res.json({ account: toPublicAccount(updated) });
  }
);

// Website Admin Only: Remove a non-admin account
app.delete(
  '/api/admin/accounts/:id',
  requireAuth,
  requireRole('superadmin'),
  (req: AuthenticatedRequest, res: Response) => {
    const accountId = req.params.id;
    const store = readAccountsStore();
    const target = store.accounts.find((a) => a.id === accountId);
    if (!target) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    if (target.role === 'superadmin') {
      return res.status(400).json({
        error: 'Cannot delete the Website Admin account.',
      });
    }
    store.accounts = store.accounts.filter((a) => a.id !== accountId);
    writeAccountsStore(store);
    return res.json({ deleted: true, id: accountId });
  }
);

// 1. AI Plastic & Packaging Scanner (Multimodal Image + Text)
app.post('/api/ai/scan-product', requireAuth, async (req: Request, res: Response) => {
  try {
    const { imageBase64, mimeType, description, vendorName } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      description?: string;
      vendorName?: string;
    };

    const trimmedDesc = typeof description === 'string' ? description.trim() : '';
    const rawBase64 = typeof imageBase64 === 'string' ? imageBase64.trim() : '';
    const cleanBase64 = rawBase64.includes(',') ? rawBase64.split(',')[1] || '' : rawBase64;
    const hasImage = cleanBase64.length > 32;

    if (!hasImage && trimmedDesc.length < 3) {
      return res.status(400).json({
        error: 'Provide either a packaging photo or a product description (at least 3 characters).',
      });
    }

    const allowedImageMimes = new Set([
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
    ]);
    const normalizedMime =
      typeof mimeType === 'string' && allowedImageMimes.has(mimeType.toLowerCase())
        ? mimeType.toLowerCase()
        : 'image/jpeg';

    const ai = getAiClient();

    const parts: Array<
      | { inlineData: { mimeType: string; data: string } }
      | { text: string }
    > = [];

    if (hasImage) {
      parts.push({
        inlineData: {
          mimeType: normalizedMime,
          data: cleanBase64,
        },
      });
    }

    const promptText = `You are a helpful campus sustainability helper evaluating food and drink packaging so anyone (students, cooks, shop owners, staff) can easily understand it.
Analyze the ${hasImage ? 'uploaded product image' : 'product description'}${
      trimmedDesc ? ` (Additional description: "${trimmedDesc}")` : ''
    }${vendorName ? ` for campus shop "${vendorName}"` : ''}.

IMPORTANT LANGUAGE RULE:
- Write EVERY user-facing field (productName, detectedMaterial, resinCode, policyAnalysis, and recommendations) in simple, everyday English!
- Avoid scientific or technical chemical jargon (do NOT write long chemical terms like "Expanded Polystyrene" or "Polyethylene Terephthalate" without plain words — instead say "Styrofoam (white foam)", "Styro cup", "Clear disposable plastic cup", "Hard plastic", "Thin plastic bag", "Plastic cling wrap", "Compostable sugarcane fiber", "Paper with plant lining", "Wooden utensils").
- If there is a recycling triangle number (#1–#7), keep it simple like "Styrofoam (#6)" or "Clear plastic (#1)".

Campus plastic rules:
- Rule #1 (No Styrofoam): Styro cups, white foam bowls, and foam takeout boxes are banned (Non-Compliant).
- Rule #2 (No Plastic Utensils/Straws): Throwaway plastic straws, stirrers, forks, knives, and spoons are banned (Non-Compliant).
- Rule #3 (Switch Cold Plastic Cups & Lids): Clear plastic cold drink cups and dome lids must be swapped out (Non-Compliant unless reusable or compostable fiber/paper).
- Rule #4 (No Thin Plastic Bags): Thin plastic shopping and carryout bags are banned (Non-Compliant).
- Rule #5 (Switch Sauce Packets): Individual plastic-and-foil sauce packets are phasing out (Transitioning or Non-Compliant).
- Compostable plant fiber (sugarcane fiber, wheat straw), paper with plant lining, wood, bamboo, glass, or reusable stainless steel is Compliant.

Return an accurate, easy-to-understand analysis and 3 practical eco-friendly replacement options. Estimate unit costs in Philippine Pesos (₱ / PHP) and put short ₱ pricing notes in costDeltaNote.`;

    parts.push({ text: promptText });

    const parsed = await generateWithFallback(async (model, thinkingLevel) => {
      const response = await ai.models.generateContent({
        model,
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              productName: { type: Type.STRING },
              detectedMaterial: { type: Type.STRING },
              resinCode: { type: Type.STRING },
              isSingleUsePlastic: { type: Type.BOOLEAN },
              complianceStatus: {
                type: Type.STRING,
                description: 'One of: Compliant, Transitioning, Non-Compliant',
              },
              confidence: { type: Type.INTEGER },
              policyAnalysis: { type: Type.STRING },
              estimatedPlasticGramsPerUnit: { type: Type.NUMBER },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    material: { type: Type.STRING },
                    estimatedUnitCostUsd: { type: Type.NUMBER },
                    costDeltaNote: { type: Type.STRING },
                    certification: { type: Type.STRING },
                    environmentalBenefit: { type: Type.STRING },
                  },
                  required: [
                    'name',
                    'material',
                    'estimatedUnitCostUsd',
                    'costDeltaNote',
                    'certification',
                    'environmentalBenefit',
                  ],
                },
              },
            },
            required: [
              'productName',
              'detectedMaterial',
              'resinCode',
              'isSingleUsePlastic',
              'complianceStatus',
              'confidence',
              'policyAnalysis',
              'estimatedPlasticGramsPerUnit',
              'recommendations',
            ],
          },
        },
      });
      return parseAiJson(response.text);
    });
    const rawRecs = Array.isArray(parsed.recommendations) ? parsed.recommendations : [];
    const recommendations = rawRecs
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
      .map((rec) => ({
        name: String(rec.name || 'Compostable Plant-Fiber Alternative'),
        material: String(rec.material || 'Natural plant fiber'),
        estimatedUnitCostUsd: toFiniteNumber(rec.estimatedUnitCostUsd, 4.5),
        costDeltaNote: String(rec.costDeltaNote || 'Affordable campus option'),
        certification: String(rec.certification || 'Certified Compostable'),
        environmentalBenefit: String(
          rec.environmentalBenefit || 'Replaces single-use plastic with compostable material.'
        ),
      }));

    return res.json({
      productName: String(parsed.productName || trimmedDesc || 'Packaging Item'),
      detectedMaterial: String(parsed.detectedMaterial || 'Everyday packaging material'),
      resinCode: String(parsed.resinCode || 'Not marked'),
      isSingleUsePlastic:
        typeof parsed.isSingleUsePlastic === 'boolean' ? parsed.isSingleUsePlastic : true,
      complianceStatus: normalizeComplianceStatus(parsed.complianceStatus),
      confidence: Math.max(0, Math.min(100, Math.round(toFiniteNumber(parsed.confidence, 85)))),
      policyAnalysis: String(
        parsed.policyAnalysis ||
          'Checked against Campus Plastic Rules #1 through #5.'
      ),
      estimatedPlasticGramsPerUnit: toFiniteNumber(
        parsed.estimatedPlasticGramsPerUnit,
        10
      ),
      recommendations,
    });
  } catch (err) {
    return handleAiError(res, err, 'Failed to analyze item with AI.');
  }
});

// 2. AI Inventory Waste & Plastic Risk Audit
app.post('/api/ai/analyze-inventory', requireAuth, async (req: Request, res: Response) => {
  try {
    const { scopeLabel, items } = req.body as {
      scopeLabel?: string;
      items?: Array<{
        name: string;
        category: string;
        material: string;
        resinCode: string;
        monthlyUnits: number;
        unitWeightGrams: number;
        unitCostUsd: number;
        complianceStatus: string;
      }>;
    };

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        error: 'Add at least one item before running an AI check.',
      });
    }

    const ai = getAiClient();
    const compactInventory = items.slice(0, 30).map((it) => ({
      name: it.name,
      category: it.category,
      material: it.material,
      resinCode: it.resinCode,
      monthlyUnits: it.monthlyUnits,
      monthlyKg: Number(((it.monthlyUnits * it.unitWeightGrams) / 1000).toFixed(1)),
      unitCostUsd: it.unitCostUsd,
      status: it.complianceStatus,
    }));

    const parsed = await generateWithFallback(async (model, thinkingLevel) => {
      const response = await ai.models.generateContent({
        model,
        contents: `Review the following campus shop supply list for "${
          scopeLabel || 'All Campus Shops'
        }" to help remove single-use plastics.
Supply list JSON:
${JSON.stringify(compactInventory, null, 2)}

Write everything in clear, everyday English that anyone can understand (avoid technical jargon; call foam "styrofoam" / "styro cups", avoid complex chemical names). Identify the biggest plastic items, banned items like styrofoam or plastic straws, easy quick swaps, and realistic monthly plastic savings in kg.`,
        config: {
          thinkingConfig: { thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallSummary: { type: Type.STRING },
              priorityRisks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemName: { type: Type.STRING },
                    issue: { type: Type.STRING },
                    severity: {
                      type: Type.STRING,
                      description: 'High, Medium, or Low',
                    },
                    recommendedAction: { type: Type.STRING },
                  },
                  required: ['itemName', 'issue', 'severity', 'recommendedAction'],
                },
              },
              quickWins: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              projectedMonthlyPlasticReductionKg: { type: Type.NUMBER },
              projectedAnnualCostNote: { type: Type.STRING },
            },
            required: [
              'overallSummary',
              'priorityRisks',
              'quickWins',
              'projectedMonthlyPlasticReductionKg',
              'projectedAnnualCostNote',
            ],
          },
        },
      });
      return parseAiJson(response.text);
    });
    const rawRisks = Array.isArray(parsed.priorityRisks) ? parsed.priorityRisks : [];
    const priorityRisks = rawRisks
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
      .map((risk) => ({
        itemName: String(risk.itemName || 'Packaging Item'),
        issue: String(risk.issue || 'Uses single-use plastic that needs swapping'),
        severity:
          risk.severity === 'High' || risk.severity === 'Medium' || risk.severity === 'Low'
            ? risk.severity
            : 'Medium',
        recommendedAction: String(
          risk.recommendedAction || 'Switch to a certified plastic-free option'
        ),
      }));

    return res.json({
      overallSummary: String(
        parsed.overallSummary ||
          'Supply check completed against campus plastic rules.'
      ),
      priorityRisks,
      quickWins: toStringArray(parsed.quickWins),
      projectedMonthlyPlasticReductionKg: toFiniteNumber(
        parsed.projectedMonthlyPlasticReductionKg,
        0
      ),
      projectedAnnualCostNote: String(
        parsed.projectedAnnualCostNote || 'Yearly cost estimate not available.'
      ),
    });
  } catch (err) {
    return handleAiError(res, err, 'Failed to run supply list review.');
  }
});

// 3. AI Compliance Checker
app.post('/api/ai/check-compliance', requireAuth, async (req: Request, res: Response) => {
  try {
    const { itemName, material, resinCode, category, vendorName, usageContext } =
      req.body as {
        itemName?: string;
        material?: string;
        resinCode?: string;
        category?: string;
        vendorName?: string;
        usageContext?: string;
      };

    if (!itemName?.trim() || !material?.trim()) {
      return res.status(400).json({
        error: 'Enter both the item name and what it is made of.',
      });
    }

    const ai = getAiClient();

    const parsed = await generateWithFallback(async (model, thinkingLevel) => {
      const response = await ai.models.generateContent({
        model,
        contents: `Check this item against our simple Campus Plastic Rules in plain, everyday English (no technical polymer jargon):
- Rule #1: No styro cups, white foam bowls, or foam takeout boxes (Effective 2026-09-01, Banned)
- Rule #2: No single-use plastic straws, stirrers, forks, knives, or spoons (Effective 2026-10-15, Banned)
- Rule #3: Switch clear plastic cold drink cups and plastic lids (Effective 2027-01-01, Phase-Out Goal)
- Rule #4: No thin plastic shopping or carryout bags (Effective 2026-11-01, Banned)
- Rule #5: Switch single-use sauce and ketchup packets to refill pumps (Effective 2027-02-01, Phase-Out Goal)

Status rules:
- Use "Non-Compliant" (Needs Swap) for any throwaway plastic item breaking Rules #1–#5 (such as styrofoam / styro cups, clear plastic cold cups/lids, black plastic bowls, plastic straws, thin plastic bags) unless notes say a replacement is already ordered/in progress.
- Use "Transitioning" (Switching Soon) only when notes say a swap or equipment order is already underway.
- Use "Compliant" (Plastic-Free) only for verified plastic-free paper, compostable plant fiber, natural wood/bamboo, or reusable cups/bowls.
- In violatedPolicies and passedPolicies, use friendly rule names like "Rule #1: No Styrofoam Cups, Bowls, or Boxes".
- Write remediationSteps and deadlineGuidance in short, clear everyday sentences anyone can follow.

Item to Check:
- Name: ${itemName.trim()}
- Type: ${category || 'Food Packaging'}
- Made of: ${material.trim()}
- Stamp or Label: ${resinCode || 'Not marked'}
- Shop: ${vendorName || 'Campus Shop'}
- How it is used: ${usageContext || 'Normal campus food service'}`,
        config: {
          thinkingConfig: { thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              status: {
                type: Type.STRING,
                description: 'Compliant, Transitioning, or Non-Compliant',
              },
              violatedPolicies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              passedPolicies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              remediationSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              deadlineGuidance: { type: Type.STRING },
            },
            required: [
              'status',
              'violatedPolicies',
              'passedPolicies',
              'remediationSteps',
              'deadlineGuidance',
            ],
          },
        },
      });
      return parseAiJson(response.text);
    });
    return res.json({
      status: normalizeComplianceStatus(parsed.status),
      violatedPolicies: toStringArray(parsed.violatedPolicies),
      passedPolicies: toStringArray(parsed.passedPolicies),
      remediationSteps: toStringArray(parsed.remediationSteps),
      deadlineGuidance: String(
        parsed.deadlineGuidance || 'Check the target swap date with the Campus Green Team.'
      ),
    });
  } catch (err) {
    return handleAiError(res, err, 'Failed to check campus rules.');
  }
});

// 4. AI Sustainable Alternatives Recommender
app.post('/api/ai/recommend-alternatives', requireAuth, async (req: Request, res: Response) => {
  try {
    const { itemName, currentMaterial, monthlyUnits, currentUnitCost, budgetPriority } =
      req.body as {
        itemName?: string;
        currentMaterial?: string;
        monthlyUnits?: number;
        currentUnitCost?: number;
        budgetPriority?: string;
      };

    if (!itemName?.trim() || !currentMaterial?.trim()) {
      return res.status(400).json({
        error: 'Item name and material are required to find greener swaps.',
      });
    }

    const units = Number(monthlyUnits) > 0 ? Number(monthlyUnits) : 5000;
    const unitCost = Number(currentUnitCost) >= 0 ? Number(currentUnitCost) : 4.5;

    const ai = getAiClient();

    const parsed = await generateWithFallback(async (model, thinkingLevel) => {
      const response = await ai.models.generateContent({
        model,
        contents: `Suggest 3 practical, plastic-free campus swaps in simple everyday English (avoid scientific jargon):
- Current Item: ${itemName.trim()}
- Currently Made Of: ${currentMaterial.trim()}
- Monthly Amount: ${units} items/month
- Current Cost Each: ₱${unitCost.toFixed(2)} (Philippine Pesos)
- Goal: ${budgetPriority || 'Good balance of low cost and zero plastic'}

Provide realistic price per item in Philippine Pesos (₱ / PHP), plain eco label (e.g., Certified Compostable, Reusable Stainless Steel, Natural Wood), monthly cost difference in Philippine Pesos (PHP), monthly plastic saved in kg, and how long it takes to switch.`,
        config: {
          thinkingConfig: { thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              analysisSummary: { type: Type.STRING },
              alternatives: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    material: { type: Type.STRING },
                    certification: { type: Type.STRING },
                    estimatedUnitCostUsd: { type: Type.NUMBER },
                    monthlyCostDifferenceUsd: { type: Type.NUMBER },
                    monthlyPlasticEliminatedKg: { type: Type.NUMBER },
                    transitionTimeline: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                  },
                  required: [
                    'name',
                    'material',
                    'certification',
                    'estimatedUnitCostUsd',
                    'monthlyCostDifferenceUsd',
                    'monthlyPlasticEliminatedKg',
                    'transitionTimeline',
                    'rationale',
                  ],
                },
              },
            },
            required: ['analysisSummary', 'alternatives'],
          },
        },
      });
      return parseAiJson(response.text);
    });
    const rawAlts = Array.isArray(parsed.alternatives) ? parsed.alternatives : [];
    const alternatives = rawAlts
      .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
      .map((alt) => ({
        name: String(alt.name || 'Plastic-Free Replacement'),
        material: String(alt.material || 'Compostable or reusable material'),
        certification: String(alt.certification || 'Certified Compostable'),
        estimatedUnitCostUsd: toFiniteNumber(alt.estimatedUnitCostUsd, unitCost),
        monthlyCostDifferenceUsd: toFiniteNumber(alt.monthlyCostDifferenceUsd, 0),
        monthlyPlasticEliminatedKg: toFiniteNumber(alt.monthlyPlasticEliminatedKg, 0),
        transitionTimeline: String(alt.transitionTimeline || '2-4 weeks'),
        rationale: String(
          alt.rationale || 'Removes single-use plastic while working great for daily service.'
        ),
      }));

    return res.json({
      analysisSummary: String(
        parsed.analysisSummary ||
          'Found 3 plastic-free swaps for the selected item.'
      ),
      alternatives,
    });
  } catch (err) {
    return handleAiError(res, err, 'Failed to find greener swaps.');
  }
});

// 5. AI Sustainability Brief & Analytics Report Generator
app.post('/api/ai/generate-report', requireAuth, async (req: Request, res: Response) => {
  try {
    const { timeframe, focusArea, metrics } = req.body as {
      timeframe?: string;
      focusArea?: string;
      metrics?: Record<string, unknown>;
    };

    const ai = getAiClient();

    const parsed = await generateWithFallback(async (model, thinkingLevel) => {
      const response = await ai.models.generateContent({
        model,
        contents: `Write a clear, easy-to-read campus sustainability summary for EcoTrack using plain everyday English (no technical jargon).
Period: ${timeframe || 'Q4 2026'}
Focus: ${focusArea || 'Cutting Down Single-Use Plastics on Campus'}
Campus Numbers:
${JSON.stringify(metrics || {}, null, 2)}

Keep sentences short, friendly, and grounded in the numbers provided.`,
        config: {
          thinkingConfig: { thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: { type: Type.STRING },
              keyAchievements: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              criticalBottlenecks: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              nextQuarterTargets: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'executiveSummary',
              'keyAchievements',
              'criticalBottlenecks',
              'nextQuarterTargets',
            ],
          },
        },
      });
      return parseAiJson(response.text);
    });
    return res.json({
      executiveSummary: String(
        parsed.executiveSummary || 'Campus sustainability summary ready.'
      ),
      keyAchievements: toStringArray(parsed.keyAchievements),
      criticalBottlenecks: toStringArray(parsed.criticalBottlenecks),
      nextQuarterTargets: toStringArray(parsed.nextQuarterTargets),
    });
  } catch (err) {
    return handleAiError(res, err, 'Failed to write sustainability summary.');
  }
});

// 6. AI Sustainability Assistant Chat
app.post('/api/ai/assistant', requireAuth, async (req: Request, res: Response) => {
  try {
    const { message, history, campusContext } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'model'; text: string }>;
      campusContext?: string;
    };

    if (!message || message.trim().length < 2) {
      return res.status(400).json({
        error: 'Please enter a question (at least 2 characters).',
      });
    }

    const ai = getAiClient();

    const conversationLines = Array.isArray(history)
      ? history
          .slice(-8)
          .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
          .join('\n')
      : '';

    const prompt = `${
      conversationLines ? `Previous conversation:\n${conversationLines}\n\n` : ''
    }User question: ${message.trim()}`;

    const response = await generateWithFallback((model, thinkingLevel) =>
      ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel },
          systemInstruction: `You are the friendly EcoTrack Campus Helper assisting students, campus shop owners, dining staff, and sustainability coordinators reduce throwaway plastics.
Always explain things in simple, everyday English without confusing scientific or industry jargon (say "styro cups" or "styrofoam bowls" instead of "expanded polystyrene", say "clear plastic cups" instead of "virgin PET", say "sugarcane fiber boxes" instead of "molded bagasse", and refer to Campus Plastic Rules #1 through #5 clearly).
${campusContext ? `Live campus snapshot:\n${campusContext}` : ''}`,
        },
      })
    );

    return res.json({
      reply:
        response.text?.trim() ||
        'I could not generate an answer for that question. Please try rephrasing.',
    });
  } catch (err) {
    return handleAiError(res, err, 'EcoTrack Helper failed to respond.');
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EcoTrack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EcoTrack server:', err);
  process.exit(1);
});
