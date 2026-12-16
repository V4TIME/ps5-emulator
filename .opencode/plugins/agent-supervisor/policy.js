// Pure, host-free policy for the supervisor adapter: trust evaluation, child
// capabilities, runtime retention, catalog matching and bounded receipts.
// Nothing here writes files, starts processes or talks to the host.
import { createHash } from 'node:crypto';
import { join } from 'node:path';

export const TRUST_SCHEMA = 1;
export const CATALOG_SCHEMA = 1;
export const MAX_CATALOG_ROWS = 64;
export const CATALOG_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_TRUST_AGE_MS = 30 * 24 * 60 * 60 * 1000;
export const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_RECEIPTS = 100;
export const MAX_CAPTURED = 64 * 1024;

const trustKeys = ['schemaVersion', 'canonicalRoot', 'projectID', 'pluginDigest', 'manifestDigest',
  'planDigest', 'briefDigests', 'mode', 'issuedAt', 'expiresAt'];

export function trustFile(home) {
  return join(home, '.config', 'opencode', 'agent-supervisor-trust.json');
}

export function digest(text) {
  return createHash('sha256').update(String(text)).digest('hex');
}

// Digests of the exact inputs an owner would authorize. Missing local text is
// represented as null, which can never match an owner digest.
export function trustBinding({ root, projectID, files = {} }) {
  const briefDigests = {};
  for (const [path, text] of Object.entries(files.briefs || {})
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    briefDigests[path] = typeof text === 'string' ? digest(text) : null;
  }
  return {
    canonicalRoot: root,
    projectID,
    pluginDigest: Array.isArray(files.plugin) ? digest(files.plugin.join('\n')) : null,
    manifestDigest: typeof files.manifest === 'string' ? digest(files.manifest) : null,
    planDigest: typeof files.plan === 'string' ? digest(files.plan) : null,
    briefDigests,
  };
}

function sameBriefs(a, b) {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) || Array.isArray(b)) return false;
  const left = Object.keys(a).sort();
  const right = Object.keys(b).sort();
  return left.length === right.length &&
    left.every((key, i) => key === right[i] && typeof a[key] === 'string' && a[key] === b[key]);
}

// The plugin only ever reads the owner trust record. Dispatch needs every
// binding to match, mode exactly "dispatch", a bounded issuance window and the
// separate installed-host evidence gate.
export function evaluateTrust({ trust, binding, now, hostEvidence = false }) {
  if (!trust || typeof trust !== 'object' || Array.isArray(trust)) return { mode: 'observe', reasons: ['trust-absent'] };
  const reasons = [];
  if (Object.keys(trust).length !== trustKeys.length || !trustKeys.every(key => Object.hasOwn(trust, key)) ||
      trust.schemaVersion !== TRUST_SCHEMA) reasons.push('trust-schema');
  if (!binding) reasons.push('binding-unavailable');
  else {
    if (trust.canonicalRoot !== binding.canonicalRoot) reasons.push('trust-root-mismatch');
    if (trust.projectID !== binding.projectID) reasons.push('trust-project-mismatch');
    if (trust.pluginDigest !== binding.pluginDigest) reasons.push('trust-plugin-mismatch');
    if (trust.manifestDigest !== binding.manifestDigest) reasons.push('trust-manifest-mismatch');
    if (trust.planDigest !== binding.planDigest) reasons.push('trust-plan-mismatch');
    if (!sameBriefs(trust.briefDigests, binding.briefDigests)) reasons.push('trust-brief-mismatch');
  }
  if (trust.mode !== 'observe' && trust.mode !== 'dispatch') reasons.push('trust-mode');
  const { issuedAt, expiresAt } = trust;
  if (!Number.isSafeInteger(issuedAt) || !Number.isSafeInteger(expiresAt)) reasons.push('trust-clock');
  else if (issuedAt > now) reasons.push('trust-not-yet-valid');
  else if (now >= expiresAt) reasons.push('trust-expired');
  else if (expiresAt - issuedAt > MAX_TRUST_AGE_MS) reasons.push('trust-too-long');
  if (reasons.length) return { mode: 'observe', reasons };
  if (trust.mode !== 'dispatch') return { mode: 'observe', reasons: ['trust-observe'] };
  if (hostEvidence !== true) return { mode: 'observe', reasons: ['host-evidence-unverified'] };
  return { mode: 'dispatch', reasons: [] };
}

// Active lineage is kept while the plan is active; terminal records are
// purged 30 days after completion or abandonment. An unknown terminal time is
// kept rather than guessed away.
export function retainRuntimeRecord(record, now) {
  if (!record || record.active === true) return true;
  if (!Number.isSafeInteger(record.terminalAt)) return true;
  return now - record.terminalAt < RETENTION_MS;
}

// Default deny. Only a writer gets task-scoped edit capability; no role gets a
// general shell, network, credentials or nested agents.
export function capabilities(role) {
  const base = { edit: [], shell: false, network: false, credentials: false, agent: false };
  if (role === 'writer') return Object.freeze({ ...base, edit: 'task-scope' });
  return Object.freeze(base);
}

function bounded(value) {
  const text = typeof value === 'string' ? value : value == null ? '' : String(value);
  return text.length > MAX_CAPTURED ? `${text.slice(0, MAX_CAPTURED)}[truncated]` : text;
}

// Runs only a named board action, never a model-supplied command line, and only
// when the host enforces the isolation the design requires.
export function verifyAction({ actionID, board, hostIsolation, run }) {
  if (hostIsolation !== 'enforced') return { ran: false, reason: 'host-isolation-unverified' };
  const action = board?.verificationActions?.find(candidate => candidate.id === actionID);
  if (!action) return { ran: false, reason: 'unknown-action' };
  if (typeof run !== 'function') return { ran: false, reason: 'runner-unavailable' };
  const [program, ...args] = action.argv;
  const result = run(program, args, { shell: false, timeout: 120000, maxBuffer: MAX_CAPTURED });
  return { ran: true, status: Number.isInteger(result?.status) ? result.status : null,
    stdout: bounded(result?.stdout), stderr: bounded(result?.stderr) };
}

// Catalog rows are metadata only: no credentials, quota, health or offline
// eligibility is implied by a matching route.
export function matchCatalog(rows, seats) {
  const routes = new Set();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (row?.enabled !== true || row.status !== 'active' || !Array.isArray(row.variants)) continue;
    for (const variant of row.variants) routes.add(`${row.providerID}/${row.modelID}#${variant}`);
  }
  const available = [];
  const missing = [];
  for (const seat of Array.isArray(seats) ? seats : []) (routes.has(seat.model) ? available : missing).push(seat.id);
  return { available, missing };
}

// A project catalog snapshot is optional metadata: it must target this root, be
// recent enough to be a plausible snapshot, and contain only allowlisted row
// fields. Invalid, duplicate or stale input is reported as unknown, never as an
// available route, and never authorizes a prompt.
export function sanitizeCatalog(snapshot, { root, now }) {
  const unknown = { rows: [], reason: 'catalog-absent' };
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return unknown;
  if (snapshot.schemaVersion !== CATALOG_SCHEMA) return { rows: [], reason: 'catalog-schema' };
  if (snapshot.root !== root) return { rows: [], reason: 'catalog-root-mismatch' };
  if (!Number.isSafeInteger(snapshot.capturedAt) || snapshot.capturedAt > now) return { rows: [], reason: 'catalog-clock' };
  if (now - snapshot.capturedAt > CATALOG_MAX_AGE_MS) return { rows: [], reason: 'catalog-stale' };
  if (!Array.isArray(snapshot.rows) || snapshot.rows.length > MAX_CATALOG_ROWS) return { rows: [], reason: 'catalog-bounds' };
  const seen = new Set();
  const rows = [];
  for (const row of snapshot.rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return { rows: [], reason: 'catalog-row' };
    const keys = ['providerID', 'modelID', 'variants', 'status', 'enabled'];
    if (!Object.keys(row).every(key => keys.includes(key))) return { rows: [], reason: 'catalog-row' };
    if (typeof row.providerID !== 'string' || typeof row.modelID !== 'string' ||
        !Array.isArray(row.variants) || !row.variants.every(v => typeof v === 'string') ||
        typeof row.status !== 'string' || typeof row.enabled !== 'boolean') return { rows: [], reason: 'catalog-row' };
    const id = `${row.providerID}/${row.modelID}`;
    if (seen.has(id)) return { rows: [], reason: 'catalog-duplicate' };
    seen.add(id);
    rows.push({ providerID: row.providerID, modelID: row.modelID, variants: [...row.variants],
      status: row.status, enabled: row.enabled });
  }
  return { rows, reason: null };
}

// Owner controls are denied unless the host itself proves a human caller.
// Status is read-only and always permitted.
export function ownerControl({ verb, caller, identityVerified }) {
  if (!['status', 'pause', 'resume', 'resolve'].includes(verb)) return { allowed: false, reason: 'unknown-verb' };
  if (verb === 'status') return { allowed: true, reason: null };
  if (identityVerified !== true || caller !== 'user') return { allowed: false, reason: 'caller-identity-unverified' };
  return { allowed: true, reason: null };
}

export function boundedReceipts(receipts, id, limit = MAX_RECEIPTS) {
  const next = Array.isArray(receipts) ? receipts.filter(item => item !== id) : [];
  if (typeof id === 'string' && id) next.push(id);
  return next.slice(-Math.max(1, limit));
}
