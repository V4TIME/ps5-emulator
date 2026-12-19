// Policy for the supervisor adapter: trust evaluation, child capabilities,
// runtime retention, catalog matching, event binding and bounded receipts.
// Nothing here writes files or talks to the network; verifyAction is the only
// process boundary and runs only board-declared argv with shell:false.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

export const TRUST_SCHEMA = 1;
export const CATALOG_SCHEMA = 1;
export const MAX_CATALOG_ROWS = 64;
export const MAX_VARIANTS = 16;
export const MAX_RECEIPT_ID = 128;
export const CATALOG_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_TRUST_AGE_MS = 30 * 24 * 60 * 60 * 1000;
export const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_RECEIPTS = 100;
export const MAX_CAPTURED = 64 * 1024;
export const MAX_WATERMARKS = 64;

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
    pluginDigest: Array.isArray(files.plugin) && files.plugin.every(item => typeof item === 'string')
      ? digest(files.plugin.join('\n')) : null,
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
  if (!Number.isSafeInteger(now)) return { mode: 'observe', reasons: ['clock-invalid'] };
  if (!trust || typeof trust !== 'object' || Array.isArray(trust)) return { mode: 'observe', reasons: ['trust-absent'] };
  const reasons = [];
  if (Object.keys(trust).length !== trustKeys.length || !trustKeys.every(key => Object.hasOwn(trust, key)) ||
      trust.schemaVersion !== TRUST_SCHEMA) reasons.push('trust-schema');
  if (!binding) reasons.push('binding-unavailable');
  else {
    const sha256 = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
    if (typeof binding.canonicalRoot !== 'string' || !binding.canonicalRoot ||
        typeof binding.projectID !== 'string' || !binding.projectID ||
        !sha256(binding.pluginDigest) || !sha256(binding.manifestDigest) || !sha256(binding.planDigest) ||
        !binding.briefDigests || typeof binding.briefDigests !== 'object' || Array.isArray(binding.briefDigests) ||
        !Object.keys(binding.briefDigests).length || !Object.values(binding.briefDigests).every(sha256)) {
      reasons.push('binding-incomplete');
    }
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

function validScopedPath(path) {
  if (typeof path !== 'string' || !path || path.length > 4096) return false;
  const parts = path.split('/');
  return parts.every(part => /^[.a-zA-Z0-9_][.a-zA-Z0-9_-]{0,254}$/.test(part) &&
    !['.', '..', '.git'].includes(part));
}

// Default deny. Only a writer gets edit capability, and only for the validated
// task paths handed in by the board's writeScope. No role gets a general shell,
// network, credentials or nested agents. Missing or invalid scope denies all
// edits rather than widening them.
export function capabilities(role, { writeScope } = {}) {
  const base = { edit: [], shell: false, network: false, credentials: false, agent: false };
  if (role !== 'writer' || !Array.isArray(writeScope) || !writeScope.length || writeScope.length > 64) {
    return Object.freeze(base);
  }
  const unique = [...new Set(writeScope)];
  if (unique.length !== writeScope.length || !unique.every(validScopedPath)) return Object.freeze(base);
  return Object.freeze({ ...base, edit: Object.freeze(unique) });
}

function bounded(value) {
  const text = typeof value === 'string' ? value : value == null ? '' : String(value);
  return text.length > MAX_CAPTURED ? `${text.slice(0, MAX_CAPTURED)}[truncated]` : text;
}

const NODE_ACTION_FLAGS = ['--check', '--disable-wasm-trap-handler'];
const CARGO_TEST_ARGV = Object.freeze(['cargo', 'test', '--offline', '--locked',
  '--manifest-path', 'crates/console-core/Cargo.toml']);

// Mirrors the board's fixed verification actions. Any other argv is refused
// here as well, so a malformed board cannot smuggle a general shell command.
export function sanitizeActionArgv(argv) {
  if (!Array.isArray(argv) || !argv.every(item => typeof item === 'string') || argv.length > 8) return null;
  const [program, ...rest] = argv;
  if (program === 'node' && rest.length === 2 && NODE_ACTION_FLAGS.includes(rest[0]) &&
      /^scripts\/[\w-]+\.mjs$/.test(rest[1])) return [...argv];
  if (program === 'cargo' && argv.length === CARGO_TEST_ARGV.length &&
      argv.every((value, i) => value === CARGO_TEST_ARGV[i])) return [...argv];
  return null;
}

// Runs only a named board action, never a model-supplied command line, and only
// when the host enforces the isolation the design requires. Execution uses the
// real spawnSync boundary with shell:false, a fixed timeout and a captured
// output cap; callers cannot inject a runner.
export function verifyAction({ actionID, board, hostIsolation }) {
  if (hostIsolation !== 'enforced') return { ran: false, reason: 'host-isolation-unverified' };
  if (!pathSafeID(actionID)) return { ran: false, reason: 'invalid-action-id' };
  if (!board || typeof board !== 'object' || !Array.isArray(board.verificationActions)) {
    return { ran: false, reason: 'board-invalid' };
  }
  const action = board.verificationActions.find(candidate =>
    candidate && typeof candidate === 'object' && !Array.isArray(candidate) && candidate.id === actionID);
  if (!action) return { ran: false, reason: 'unknown-action' };
  if (!Object.keys(action).every(key => ['id', 'argv'].includes(key))) return { ran: false, reason: 'invalid-action' };
  const argv = sanitizeActionArgv(action.argv);
  if (!argv) return { ran: false, reason: 'invalid-action-argv' };
  const [program, ...args] = argv;
  const result = spawnSync(program, args, {
    shell: false, timeout: 120000, maxBuffer: MAX_CAPTURED, encoding: 'utf8', windowsHide: true,
  });
  if (result.error) {
    return { ran: true, status: null, reason: result.error.code === 'ETIMEDOUT' ? 'timeout' : 'spawn-error',
      stdout: bounded(result.stdout), stderr: bounded(result.stderr) };
  }
  return { ran: true, status: Number.isInteger(result.status) ? result.status : null,
    stdout: bounded(result.stdout), stderr: bounded(result.stderr) };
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
  if (!Number.isSafeInteger(now)) return { rows: [], reason: 'catalog-clock' };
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
        !Array.isArray(row.variants) || row.variants.length > MAX_VARIANTS ||
        !row.variants.every(v => pathSafeID(v) === v) ||
        row.providerID !== pathSafeID(row.providerID) || row.modelID !== pathSafeID(row.modelID) ||
        !['active', 'disabled', 'beta'].includes(row.status) ||
        typeof row.enabled !== 'boolean') return { rows: [], reason: 'catalog-row' };
    const id = `${row.providerID}/${row.modelID}`;
    if (seen.has(id)) return { rows: [], reason: 'catalog-duplicate' };
    seen.add(id);
    rows.push({ providerID: row.providerID, modelID: row.modelID, variants: [...row.variants],
      status: row.status, enabled: row.enabled });
  }
  return { rows, reason: null };
}

export function catalogStorageMetadata(snapshot, sanitized, root) {
  const valid = sanitized?.reason === null;
  return {
    root,
    capturedAt: valid && Number.isSafeInteger(snapshot?.capturedAt) ? snapshot.capturedAt : null,
    status: sanitized?.reason ?? 'catalog-ok',
    rows: Array.isArray(sanitized?.rows) ? sanitized.rows : [],
  };
}

// IDs end up in storage keys and status output; keep them to a safe shape.
export function pathSafeID(value) {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/.test(value) ? value : null;
}

export function sanitizeReceiptId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= MAX_RECEIPT_ID &&
    /^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(id) ? id : null;
}

const eventBindingKeys = ['projectID', 'canonicalRoot', 'runID', 'parentSessionID', 'sessionID',
  'taskID', 'role', 'model', 'generation'];
const sessionIDPattern = /^ses_[A-Za-z0-9]{2,64}$/;
const watermarkKeyPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,191}$/;

export function sanitizeWatermarks(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const entries = Object.entries(value).filter(([key, generation]) =>
    watermarkKeyPattern.test(key) && Number.isSafeInteger(generation) && generation > 0);
  return Object.fromEntries(entries.slice(-MAX_WATERMARKS));
}

export function advanceWatermarks(watermarks, tupleKey, generation) {
  const next = sanitizeWatermarks(watermarks);
  if (!watermarkKeyPattern.test(tupleKey ?? '') || !Number.isSafeInteger(generation) || generation < 1) return next;
  delete next[tupleKey];
  next[tupleKey] = generation;
  const keys = Object.keys(next);
  while (keys.length > MAX_WATERMARKS) delete next[keys.shift()];
  return next;
}

// Observation events are untrusted wakeups. Only an event carrying the exact
// project/root/run/parent/session/task/role/model tuple, using an allowlisted
// host model route and a strictly newer per-tuple generation, is recorded.
// Foreign, incomplete, unbound or stale events are dropped without a receipt.
export function bindEvent(event, { projectID, root, board, watermarks } = {}) {
  if (!event || typeof event !== 'object' || Array.isArray(event)) return { accepted: false, reason: 'event-invalid' };
  const id = sanitizeReceiptId(event.id);
  if (!id) return { accepted: false, reason: 'event-id-invalid' };
  if (typeof event.type !== 'string' || !/^(session|message|part)\.[a-z][a-z0-9._-]{0,47}$/.test(event.type)) {
    return { accepted: false, reason: 'event-type-invalid', id };
  }
  const data = event.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { accepted: false, reason: 'event-binding-missing', id };
  }
  if (!Object.keys(data).every(key => eventBindingKeys.includes(key))) {
    return { accepted: false, reason: 'event-binding-invalid', id };
  }
  if (!eventBindingKeys.every(key => Object.hasOwn(data, key))) {
    return { accepted: false, reason: 'event-binding-incomplete', id };
  }
  if (!board || typeof board !== 'object' || !Array.isArray(board.tasks) || !Array.isArray(board.seats)) {
    return { accepted: false, reason: 'event-board-unavailable', id };
  }
  if (typeof projectID !== 'string' || !projectID || data.projectID !== projectID) {
    return { accepted: false, reason: 'event-foreign-project', id };
  }
  if (typeof root !== 'string' || !root || data.canonicalRoot !== root) {
    return { accepted: false, reason: 'event-foreign-root', id };
  }
  if (data.runID !== board.runID) return { accepted: false, reason: 'event-stale-run', id };
  if (!sessionIDPattern.test(data.parentSessionID ?? '') || !sessionIDPattern.test(data.sessionID ?? '')) {
    return { accepted: false, reason: 'event-session-invalid', id };
  }
  if (!board.tasks.some(task => task?.id === data.taskID) || !pathSafeID(data.taskID)) {
    return { accepted: false, reason: 'event-foreign-task', id };
  }
  if (!['analysis', 'writer'].includes(data.role)) return { accepted: false, reason: 'event-foreign-role', id };
  const allowedModels = new Set(board.seats.map(seat => seat?.model).filter(model => typeof model === 'string'));
  if (!allowedModels.has(data.model) || typeof data.model !== 'string' ||
      !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}\/[A-Za-z0-9][A-Za-z0-9._-]{0,63}#[A-Za-z0-9._-]{1,32}$/.test(data.model)) {
    return { accepted: false, reason: 'event-foreign-model', id };
  }
  if (!Number.isSafeInteger(data.generation) || data.generation < 1) {
    return { accepted: false, reason: 'event-generation-invalid', id };
  }
  const tupleKey = `${data.taskID}:${data.role}:${data.sessionID}`;
  if (!watermarkKeyPattern.test(tupleKey)) return { accepted: false, reason: 'event-binding-invalid', id };
  const prior = sanitizeWatermarks(watermarks)[tupleKey] ?? 0;
  if (data.generation <= prior) return { accepted: false, reason: 'event-stale', id };
  return {
    accepted: true, id, tupleKey, generation: data.generation,
    tuple: { projectID: data.projectID, canonicalRoot: data.canonicalRoot, runID: data.runID,
      parentSessionID: data.parentSessionID, sessionID: data.sessionID, taskID: data.taskID,
      role: data.role, model: data.model },
  };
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
  const cap = Number.isSafeInteger(limit) ? Math.min(MAX_RECEIPTS, Math.max(1, limit)) : MAX_RECEIPTS;
  const next = Array.isArray(receipts)
    ? [...new Set(receipts.slice(-cap).map(sanitizeReceiptId).filter(item => item !== null))].filter(item => item !== id)
    : [];
  if (sanitizeReceiptId(id) !== null) next.push(id);
  return next.slice(-cap);
}
