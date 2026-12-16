// Observation-only supervisor adapter for the local V2 OpenCode service.
// It reads (never writes) the owner trust record, observes session events,
// persists only allowlisted operational metadata, and exposes read-only
// status. It never creates sessions, submits prompts, renews trust, executes
// approvals or enables dispatch: the installed-host evidence gate is a
// recorded local fact and is not assumed passed.
import { readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  boundedReceipts, evaluateTrust, matchCatalog, ownerControl,
  sanitizeCatalog, trustBinding, trustFile,
} from './policy.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = realpathSync(join(here, '..', '..', '..'));
const MANIFEST = '.opencode/agent-supervisor.json';
const CATALOG = '.opencode/agent-supervisor-catalog.json';
const PLAN = 'reviews/agent-supervisor-plan.md';

function readText(path) {
  return readFileSync(join(root, path), 'utf8');
}

function isWithinRoot(path) {
  if (typeof path !== 'string' || !path || isAbsolute(normalize(path))) return false;
  const relativePath = relative(root, resolve(root, path));
  return relativePath !== '' && !relativePath.startsWith(`..${sep}`) && !isAbsolute(relativePath);
}

function safeRead(path) {
  try { return isWithinRoot(path) ? readText(path) : null; } catch { return null; }
}

function readBoard() {
  const board = JSON.parse(readText(MANIFEST));
  const briefs = {};
  for (const task of board.tasks || []) {
    if (safeRead(task?.brief) !== null) briefs[task.brief] = safeRead(task.brief);
  }
  return board;
}

function currentBinding(board, projectID) {
  const briefs = {};
  for (const task of board.tasks || []) {
    const text = safeRead(task?.brief);
    if (text !== null) briefs[task.brief] = text;
  }
  return trustBinding({
    root,
    projectID,
    files: {
      plugin: [readText('.opencode/plugins/agent-supervisor/index.js'),
        readText('.opencode/plugins/agent-supervisor/policy.js'),
        readText('.opencode/plugins/agent-supervisor/state.js')],
      manifest: readText(MANIFEST),
      plan: readText(PLAN),
      briefs,
    },
  });
}

function readCatalog() {
  const text = safeRead(CATALOG);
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
  'hostEvidence', 'analysisStatus', 'openFindings', 'tasks', 'seats'];
function sanitizeLine(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (!Object.keys(value).every(key => lineKeys.includes(key))) return null;
  return JSON.parse(JSON.stringify(value));
}

function statusText(line, { trustMode, hostEvidence, catalog } = {}) {
  const seats = Object.entries(line?.seats || {}).map(([id, seat]) =>
    `${id}:${seat?.role ?? '?'}:${seat?.scope ?? '?'}`).join(',') || 'none';
  const tasks = Object.entries(line?.tasks || {}).map(([id, phase]) => `${id}:${phase ?? '?'}`).join(',') || 'none';
  return `supervisor ${line?.planID ?? 'unknown'}/${line?.runID ?? 'unknown'} rev ${line?.revision ?? 0} ` +
    `trust=${trustMode} hostEvidence=${hostEvidence === true} paused=${line?.paused === true} ` +
    `blocked=${line?.blocked ?? 'none'} analysis=${line?.analysisStatus ?? 'unknown'} ` +
    `openFindings=${(line?.openFindings || []).join(',') || 'none'} seats[${seats}] tasks[${tasks}] ` +
    `catalogAvailable=${catalog?.available?.join(',') || 'none'} catalogMissing=${catalog?.missing?.join(',') || 'none'} ` +
    `catalogStatus=${catalog?.status ?? 'catalog-absent'}`;
}

export default {
  id: 'agent-supervisor',
  async setup(ctx) {
    const controller = new AbortController();
    const projectID = ctx.location?.project?.id ?? basename(root);
    const key = (name) => `${projectID}:${root}:${name}`;
    const lineKey = key('line');
    const receiptKey = key('receipts');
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
    try {
      hostEvidence = (await ctx.storage.get(evidenceKey))?.task6Gate === true;
      line = sanitizeLine(await ctx.storage.get(lineKey));
      const stored = await ctx.storage.get(receiptKey);
      priorReceipts = Array.isArray(stored) ? stored.filter(id => typeof id === 'string') : [];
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
      await ctx.storage.set(catalogKey, {
        root, capturedAt: snapshot?.capturedAt ?? null, status: catalogStatus, rows: sanitized.rows,
      });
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
          const id = typeof event?.id === 'string' ? event.id : null;
          if (!id || seen.has(id)) continue;
          seen.add(id);
          const next = boundedReceipts([...receipts], id);
          receipts.splice(0, receipts.length, ...next);
          try {
            await ctx.storage.set(receiptKey, receipts);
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
        hostEvidence, analysisStatus: line?.analysisStatus ?? 'unknown',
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
            const verb = String(prompt || '').trim().split(/\s+/)[1] || 'status';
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
