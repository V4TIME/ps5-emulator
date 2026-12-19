// Observation-only supervisor adapter for the local V2 OpenCode service.
// It reads (never writes) the owner trust record, observes session events,
// persists only allowlisted operational metadata, and exposes read-only
// status. It never creates sessions, submits prompts, renews trust, executes
// approvals or enables dispatch: the installed-host evidence gate is a
// recorded local fact and is not assumed passed.
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  advanceWatermarks, bindEvent, boundedReceipts, catalogStorageMetadata, evaluateTrust, matchCatalog,
  ownerControl, sanitizeCatalog, sanitizeReceiptId, sanitizeWatermarks, trustBinding, trustFile,
  MAX_RECEIPTS,
} from './policy.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = realpathSync(join(here, '..', '..', '..'));
const MANIFEST = '.opencode/agent-supervisor.json';
const CATALOG = '.opencode/agent-supervisor-catalog.json';
const PLAN = 'reviews/agent-supervisor-plan.md';

function isWithinRoot(path) {
  if (typeof path !== 'string' || !path || isAbsolute(normalize(path))) return false;
  const relativePath = relative(root, resolve(root, path));
  return relativePath !== '' && !relativePath.startsWith(`..${sep}`) && !isAbsolute(relativePath);
}

// Reads are symlink-safe: the requested path must stay in-root both lexically
// and after resolving every link. Missing files return null, never throw.
function safeRead(path, maxBytes = 256 * 1024) {
  if (!isWithinRoot(path)) return null;
  try {
    const target = realpathSync(join(root, path));
    const relativeTarget = relative(root, target);
    if (relativeTarget === '' || relativeTarget.startsWith(`..${sep}`) || isAbsolute(relativeTarget)) return null;
    const stat = statSync(target);
    if (!stat.isFile() || stat.size > maxBytes) return null;
    return readFileSync(target, 'utf8');
  } catch {
    return null;
  }
}

function readBoard() {
  const board = JSON.parse(safeRead(MANIFEST) ?? 'null');
  if (!board || typeof board !== 'object') throw new Error('manifest unavailable');
  return board;
}

function currentBinding(board, projectID) {
  const briefs = {};
  let complete = Array.isArray(board?.tasks) && board.tasks.length > 0;
  for (const task of board?.tasks || []) {
    if (typeof task?.brief !== 'string' || !isWithinRoot(task.brief)) { complete = false; continue; }
    // Null marks an unreadable brief; trustBinding can never match it.
    briefs[task.brief] = safeRead(task.brief);
  }
  return trustBinding({
    root,
    projectID,
    files: {
      plugin: [safeRead('.opencode/plugins/agent-supervisor/index.js'),
        safeRead('.opencode/plugins/agent-supervisor/policy.js'),
        safeRead('.opencode/plugins/agent-supervisor/state.js')],
      manifest: safeRead(MANIFEST),
      plan: safeRead(PLAN),
      briefs: complete ? briefs : {},
    },
  });
}

function readCatalog() {
  const text = safeRead(CATALOG, 65_536);
  return text === null ? null : JSON.parse(text);
}

function readTrust(home) {
  try {
    const value = JSON.parse(readFileSync(trustFile(home), 'utf8'));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

// Allowlisted metadata only: identifiers, hashes, phases, counters, receipts.
const lineKeys = ['planID', 'runID', 'revision', 'observedAt', 'trustMode', 'trustReasons',
  'hostEvidence', 'paused', 'blocked', 'analysisStatus', 'openFindings', 'tasks', 'seats'];
const short = value => typeof value === 'string' &&
  /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/.test(value);
const phase = value => typeof value === 'string' && /^[a-z][a-z-]{0,31}$/.test(value);
const idObject = (value, check) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length <= 64 && Object.entries(value).every(([id, entry]) =>
    /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(id) && check(entry));
// Nested fields are validated too: top-level allowlisting alone would let raw
// report text round-trip through storage and status.
function sanitizeLine(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (!Object.keys(value).every(key => lineKeys.includes(key))) return null;
  const line = {};
  if (value.planID !== undefined) { if (!short(value.planID)) return null; line.planID = value.planID; }
  if (value.runID !== undefined) { if (!short(value.runID)) return null; line.runID = value.runID; }
  if (value.revision !== undefined) { if (!Number.isSafeInteger(value.revision) || value.revision < 0) return null; line.revision = value.revision; }
  if (value.observedAt !== undefined) { if (!Number.isSafeInteger(value.observedAt)) return null; line.observedAt = value.observedAt; }
  if (value.trustMode !== undefined) { if (!['observe', 'dispatch'].includes(value.trustMode)) return null; line.trustMode = value.trustMode; }
  if (value.trustReasons !== undefined) {
    if (!Array.isArray(value.trustReasons) || value.trustReasons.length > 32 || !value.trustReasons.every(short)) return null;
    line.trustReasons = [...value.trustReasons];
  }
  if (value.hostEvidence !== undefined) { if (typeof value.hostEvidence !== 'boolean') return null; line.hostEvidence = value.hostEvidence; }
  if (value.paused !== undefined) { if (typeof value.paused !== 'boolean') return null; line.paused = value.paused; }
  if (value.blocked !== undefined) {
    if (value.blocked !== null && !short(value.blocked)) return null;
    line.blocked = value.blocked;
  }
  if (value.analysisStatus !== undefined) {
    if (!['unknown', 'pending', 'running', 'complete', 'unresolved', 'paused'].includes(value.analysisStatus)) return null;
    line.analysisStatus = value.analysisStatus;
  }
  if (value.openFindings !== undefined) {
    if (!Array.isArray(value.openFindings) || value.openFindings.length > 64 || !value.openFindings.every(short)) return null;
    line.openFindings = [...value.openFindings];
  }
  if (value.tasks !== undefined) { if (!idObject(value.tasks, phase)) return null; line.tasks = { ...value.tasks }; }
  if (value.seats !== undefined) {
    if (!idObject(value.seats, seat => seat && typeof seat === 'object' && !Array.isArray(seat) &&
        Object.keys(seat).every(key => ['role', 'scope'].includes(key)) && short(seat.role) && short(seat.scope))) return null;
    line.seats = Object.fromEntries(Object.entries(value.seats).map(([id, seat]) => [id, { role: seat.role, scope: seat.scope }]));
  }
  return line;
}

const MAX_STATUS_CHARS = 2048;

function statusText(line, { trustMode, hostEvidence, catalog } = {}) {
  const seats = Object.entries(line?.seats || {}).map(([id, seat]) =>
    `${id}:${seat?.role ?? '?'}:${seat?.scope ?? '?'}`).join(',') || 'none';
  const tasks = Object.entries(line?.tasks || {}).map(([id, phase]) => `${id}:${phase ?? '?'}`).join(',') || 'none';
  const paused = typeof line?.paused === 'boolean' ? line.paused : 'unknown';
  const blocked = line && Object.hasOwn(line, 'blocked') ? (line.blocked ?? 'none') : 'unknown';
  const text = `supervisor ${line?.planID ?? 'unknown'}/${line?.runID ?? 'unknown'} rev ${line?.revision ?? 0} ` +
    `trust=${trustMode} hostEvidence=${hostEvidence === true} paused=${paused} ` +
    `blocked=${blocked} analysis=${line?.analysisStatus ?? 'unknown'} ` +
    `openFindings=${(line?.openFindings || []).join(',') || 'none'} seats[${seats}] tasks[${tasks}] ` +
    `catalogAvailable=${catalog?.available?.join(',') || 'none'} catalogMissing=${catalog?.missing?.join(',') || 'none'} ` +
    `catalogStatus=${catalog?.status ?? 'catalog-absent'}`;
  return text.length > MAX_STATUS_CHARS ? `${text.slice(0, MAX_STATUS_CHARS - 11)}[truncated]` : text;
}

export default {
  id: 'agent-supervisor',
  async setup(ctx) {
    const controller = new AbortController();
    const projectID = ctx.location?.project?.id ?? basename(root);
    const key = (name) => `${projectID}:${root}:${name}`;
    const lineKey = key('line');
    const receiptKey = key('receipts');
    const watermarkKey = key('event-watermarks');
    const evidenceKey = key('host-evidence');
    const catalogKey = key('catalog');
    let commandDispose = null;
    let pumpError = null;

    const board = (() => { try { return readBoard(); } catch { return null; } })();
    const trust = readTrust(process.env.HOME || '/');
    let hostEvidence = false;
    let line = null;
    let catalogStatus = 'catalog-absent';
    let priorReceipts = [];
    let watermarks = {};
    try {
      hostEvidence = (await ctx.storage.get(evidenceKey))?.task6Gate === true;
      line = sanitizeLine(await ctx.storage.get(lineKey));
      const stored = await ctx.storage.get(receiptKey);
      priorReceipts = Array.isArray(stored)
        ? stored.map(sanitizeReceiptId).filter(id => id !== null).slice(-MAX_RECEIPTS) : [];
      watermarks = sanitizeWatermarks(await ctx.storage.get(watermarkKey));
    } catch {
      // Storage unavailable: status degrades, no control changes.
    }
    // Read-only project catalog: sanitized, bounded metadata only. Absent or
    // invalid input is a visible unknown, not route availability. The file is
    // re-read at every setup; storage holds only the sanitized projection.
    let catalog = { available: [], missing: [], status: 'catalog-absent' };
    try {
      const snapshot = readCatalog();
      const sanitized = sanitizeCatalog(snapshot, { root, now: Date.now() });
      catalogStatus = sanitized.reason ?? 'catalog-ok';
      catalog = { status: catalogStatus, rows: sanitized.rows,
        ...matchCatalog(sanitized.rows, board?.seats || []) };
      await ctx.storage.set(catalogKey, catalogStorageMetadata(snapshot, sanitized, root));
    } catch (error) {
      catalogStatus = 'catalog-unreadable';
      catalog.status = catalogStatus;
    }
    const trustState = evaluateTrust({
      trust, binding: board ? currentBinding(board, projectID) : null, now: Date.now(), hostEvidence,
    });

    const seen = new Set(priorReceipts);
    const receipts = [...priorReceipts];
    let pump = null;
    try {
      const events = ctx.event.subscribe({ signal: controller.signal });
      pump = (async () => {
        for await (const event of events) {
          if (controller.signal.aborted) break;
          // Unverified, foreign or stale events are dropped before persistence.
          const bound = bindEvent(event, { projectID, root, board, watermarks });
          if (!bound.accepted || seen.has(bound.id)) continue;
          seen.add(bound.id);
          watermarks = advanceWatermarks(watermarks, bound.tupleKey, bound.generation);
          const next = boundedReceipts([...receipts], bound.id);
          receipts.splice(0, receipts.length, ...next);
          // The dedup set stays bounded: receipts are the durable record.
          if (seen.size > MAX_RECEIPTS * 4) {
            seen.clear();
            for (const receipt of receipts) seen.add(receipt);
          }
          try {
            await ctx.storage.set(receiptKey, receipts);
            await ctx.storage.set(watermarkKey, watermarks);
          } catch { /* metadata loss never grants authority */ }
        }
      })().catch(error => {
        if (!controller.signal.aborted) pumpError = error;
      });
    } catch (error) {
      pumpError = error;
    }

    try {
      const next = sanitizeLine({
        planID: board?.planID ?? projectID, runID: board?.runID ?? 'unknown',
        revision: line?.revision ?? 0, observedAt: Date.now(),
        trustMode: trustState.mode, trustReasons: trustState.reasons,
        hostEvidence, paused: line?.paused ?? false, blocked: line?.blocked ?? null,
        analysisStatus: line?.analysisStatus ?? 'unknown',
        openFindings: line?.openFindings ?? [], tasks: line?.tasks ?? {},
        seats: line?.seats ?? {},
      });
      await ctx.storage.set(lineKey, next);
      line = next;
    } catch { /* storage absence is an unsupported capability */ }

    // Read-only status command. Mutating owner controls are never registered:
    // the executor's sessionID does not prove a human caller and the installed
    // host supplies no independent caller identity.
    try {
      if (ctx.command?.transform) {
        const dispose = ctx.command.transform(editor => editor.add({
          name: 'supervisor',
          execute: async ({ prompt } = {}) => {
            const tokens = String(prompt || '').trim().split(/\s+/).filter(Boolean);
            if (tokens[0]?.toLowerCase() === 'supervisor') tokens.shift();
            const verb = tokens[0] || 'status';
            const decision = ownerControl({ verb, caller: 'child', identityVerified: false });
            if (!decision.allowed) return `supervisor: ${verb} denied (${decision.reason}); only status is available.`;
            return statusText(line, { trustMode: trustState.mode, hostEvidence, catalog });
          },
        }));
        if (typeof dispose === 'function') commandDispose = dispose;
      }
    } catch {
      // Registration is optional; absence keeps the plugin observation-only.
    }

    return async () => {
      controller.abort();
      if (pump) await pump;
      if (commandDispose) {
        try { await commandDispose(); } catch { /* best effort */ }
      }
      if (pumpError && !controller.signal.aborted) console.error('agent-supervisor subscription:', pumpError);
    };
  },
};

// Exported for focused local filesystem-boundary fixtures; not a command or
// host capability exposed through the plugin API.
export { safeRead };
