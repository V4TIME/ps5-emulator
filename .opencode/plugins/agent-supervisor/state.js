import { createHash } from 'node:crypto';

function cloneJSON(value) {
  return JSON.parse(JSON.stringify(value));
}

function freezeDeep(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freezeDeep(child);
    Object.freeze(value);
  }
  return value;
}

const providers = {
  'seat-1': 'xingchi3', 'seat-2': 'keyruo', 'seat-3': 'omniai', 'seat-4': 'openminds2',
  'seat-5': 'xingchi', 'seat-6': 'xingchi2', 'seat-7': 'xingchi4',
};

const limits = {
  maxWritersPerWorktree: 1, maxParallelReadOnlySeats: 7, maxFixRounds: 5,
  maxWriterContinuations: 2, maxSeatContinuations: 2,
};

function check(condition, message = 'invalid supervisor board') {
  if (!condition) throw new Error(message);
}

function onlyKeys(object, keys) {
  check(Object.keys(object).every(key => keys.includes(key)));
}

function isID(value) {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9._-]{0,95}$/i.test(value);
}

function list(items) {
  return Array.isArray(items) && new Set(items).size === items.length;
}

function validateSeats({ seats, requiredResultJoins: joins }) {
  check(Array.isArray(seats) && Array.isArray(joins), 'invalid seat join');
  if (!seats.length && !joins.length) return;
  if (seats.length !== 7 || new Set(seats.map(s => s.id)).size !== 7 ||
      joins.length !== 7 || !list(joins)) throw new Error('invalid seven-seat join');
  for (const seat of seats) {
    onlyKeys(seat, ['id', 'model', 'role', 'scope', 'weight']);
    if (!Object.hasOwn(providers, seat.id) || !joins.includes(seat.id) ||
        seat.model !== `${providers[seat.id]}/gpt-6.3-astra#max` || seat.weight !== 1 ||
        seat.role !== 'analysis' || !isID(seat.scope)) throw new Error('invalid analysis seat');
  }
}

function validateActions(actions) {
  const ids = new Set();
  for (const action of actions) {
    onlyKeys(action, ['id', 'argv']);
    const { id, argv } = action;
    check(isID(id) && !ids.has(id) && Array.isArray(argv));
    ids.add(id);
    const [program, flag, script] = argv;
    const node = program === 'node' && argv.length === 3 &&
      ['--check', '--disable-wasm-trap-handler'].includes(flag) && /^scripts\/[\w-]+\.mjs$/.test(script);
    const cargo = ['cargo', 'test', '--offline', '--locked', '--manifest-path', 'crates/console-core/Cargo.toml'];
    check(node || (cargo.length === argv.length && cargo.every((value, i) => value === argv[i])));
  }
  return ids;
}

function validateConsole({ planID, plan, migration, seats, tasks }) {
  check(planID === 'console-2.2-plan' && plan === 'reviews/console-2.2-plan.md');
  check(migration && seats.length === 7 && tasks.length === 4);
  onlyKeys(migration, ['board', 'ledger', 'acceptedCommits', 'implementationCommit']);
  check(migration.board === 'reviews/console-2.2-seven-astra-board.md' &&
    migration.ledger === '.superpowers/sdd/console-2.2-plan/progress.md' &&
    JSON.stringify(migration.acceptedCommits) === '["485d046","6d0490f"]' && migration.implementationCommit === 'fbd4385');
  for (const [i, task] of tasks.entries()) {
    const prefix = `.superpowers/sdd/${planID}/task-${i + 1}`;
    check(task.id === `task-${i + 1}` && task.brief === `${prefix}-brief.md`);
    check(i === 0 ? !Object.hasOwn(task, 'report') : task.report === `${prefix}-report.md`);
  }
}

export function validateBoard(board) {
  onlyKeys(board, ['planID', 'runID', 'plan', 'migration', ...Object.keys(limits), 'escalationModel',
    'tasks', 'seats', 'requiredResultJoins', 'verificationActions']);
  check(isID(board.planID) && isID(board.runID) && board.escalationModel === null);
  check(Object.entries(limits).every(([key, value]) => board[key] === value));
  validateSeats(board);
  const actions = validateActions(board.verificationActions);
  check(Array.isArray(board.tasks) && board.tasks.length > 0);
  const consolePlan = board.planID === 'console-2.2-plan' || board.plan === 'reviews/console-2.2-plan.md';
  if (consolePlan || Object.hasOwn(board, 'migration')) validateConsole(board);
  for (const task of board.tasks) {
    onlyKeys(task, ['id', 'dependsOn', 'brief', 'report', 'writeScope', 'verification']);
    check(isID(task.id) && list(task.dependsOn) && list(task.writeScope) && task.writeScope.length > 0);
    check(consolePlan && task.id === 'task-1' || task.report && task.writeScope.includes(task.report));
    check(list(task.verification) && task.verification.length && task.verification.every(id => actions.has(id)));
  }
  return freezeDeep(cloneJSON(board));
}

function pause(state) {
  state.paused = true;
  state.blocked = 'owner-reconciliation';
}

// Verified snapshot at fbd4385. A new ledger or board needs reconciliation,
// not another interpretation of free-form prose or reads of /tmp reports.
const historyHashes = {
  board: '14c4e2b191f1a979511b3ab85a8249ef6a6e3b3db4d9006c97f87b33865ca793',
  ledger: 'a24430692f2a49b9191c267a4bf8c4dd20056a6da717673ddf78350cba0aa5c0',
};

// Dispositions follow the board's integration order and the ledger's rulings.
const history = {
  'seat-1': ['PASS', 'resolved', 'task-1'],
  'seat-2': ['FAIL', 'deferred', 'task-2'],
  'seat-3': ['BLOCKED', 'deferred', 'task-2'],
  'seat-4': ['FINDINGS', 'deferred', 'task-2'],
  'seat-5': ['FINDINGS', 'deferred', 'task-3'],
  'seat-6': ['SECURITY_PASS', 'deferred', 'task-4'],
  'seat-7': ['P0', 'deferred', 'task-4'],
};

function seedConsole(state, board, evidence) {
  for (const [key, expected] of Object.entries(historyHashes)) {
    const text = evidence?.[key];
    if (typeof text !== 'string' || Buffer.byteLength(text) > 65536 ||
        createHash('sha256').update(text).digest('hex') !== expected) return pause(state);
  }
  const results = {};
  const row = /^- \[x\] \*\*Seat (\d) .*? · `([^`]+)` · `(ses_\w+)` · .+$/gm;
  for (const [, number, model, sessionID] of evidence.board.matchAll(row)) {
    const id = `seat-${number}`;
    if (state.analysis.seats[id]?.model !== model || results[id]) return pause(state);
    const [outcome, disposition, taskID] = history[id];
    results[id] = { sessionID, outcome, disposition, taskID, reportID: `${historyHashes.board}:${id}` };
  }
  if (new Set(Object.values(results).map(r => r.sessionID)).size !== 7) return pause(state);
  state.migration = { ...historyHashes };
  state.analysis.results = results;
  state.analysis.status = 'complete';
  Object.assign(state.tasks['task-1'], {
    phase: 'complete', status: 'complete', acceptedBy: results['seat-1'].sessionID,
    acceptedCommits: [...board.migration.acceptedCommits],
  });
  Object.assign(state.tasks['task-2'], {
    phase: 'review',
    implementation: { status: 'done', commit: board.migration.implementationCommit, report: board.tasks[1].report },
  });
}

export function initialState(board, migration) {
  const seats = Object.fromEntries(board.seats.map(({ id, model, role, scope }) => [id, { model, role, scope }]));
  const state = {
    planID: board.planID,
    runID: board.runID,
    revision: 0,
    paused: false,
    blocked: null,
    analysis: { status: board.seats.length ? 'pending' : 'complete', seats, results: {}, openFindings: [] },
    tasks: Object.fromEntries(board.tasks.map(task => [task.id, {
      phase: 'queued', status: 'pending', reviewResults: {},
    }])),
  };
  if (board.migration) seedConsole(state, board, migration);
  return freezeDeep(state);
}

function collectResult(analysis, result) {
  const { seatID, sessionID, reportID, outcome, disposition, findingID, recommendation } = result;
  const prior = Object.values(analysis.results);
  if (!isID(sessionID) || !sessionID.startsWith('ses_') || !isID(reportID) ||
      prior.some(r => r.sessionID === sessionID || r.reportID === reportID) ||
      !['PASS', 'FAIL', 'BLOCKED', 'FINDINGS'].includes(outcome) ||
      !['resolved', 'deferred', 'open'].includes(disposition)) return false;
  const receipt = { sessionID, reportID, outcome, disposition };
  if (findingID !== undefined || recommendation !== undefined || disposition === 'open') {
    if (!isID(findingID) || !isID(recommendation)) return false;
    Object.assign(receipt, { findingID, recommendation });
    const conflict = prior.some(r => r.findingID === findingID && r.recommendation !== recommendation);
    if ((conflict || disposition === 'open') && !analysis.openFindings.includes(findingID)) {
      analysis.openFindings.push(findingID);
    }
  }
  analysis.results[seatID] = receipt;
  if (prior.length === 6) analysis.status = analysis.openFindings.length ? 'unresolved' : 'complete';
  return true;
}

function transition(state, key) {
  const effects = key ? [{ type: 'persist-state', id: `${state.planID}:${state.runID}:${key}` }] : [];
  return freezeDeep({ state, effects });
}

export function reduceSupervisor(state, event) {
  if (event?.type === 'load') {
    if (state) return transition(cloneJSON(state));
    return transition(initialState(event.board, event.migration), 'seed');
  }
  if (event?.type === 'analysis-result') {
    const next = cloneJSON(state);
    const { seatID } = event.result;
    if (next.paused || next.blocked || next.analysis.status !== 'pending' ||
        !Object.hasOwn(next.analysis.seats, seatID) || next.analysis.results[seatID]) {
      return transition(next);
    }
    if (!collectResult(next.analysis, event.result)) pause(next);
    next.revision++;
    return transition(next, seatID);
  }
  throw new Error('unsupported supervisor event');
}

export function nextAssignments(state, board) {
  if (state.paused || state.blocked) return freezeDeep([]);
  if (state.analysis.status !== 'complete') {
    return freezeDeep(board.requiredResultJoins.filter(id => !state.analysis.results[id]).map(seatID => {
      const { model, role, scope } = board.seats.find(seat => seat.id === seatID);
      return { seatID, model, role, scope };
    }));
  }
  const task = board.tasks.find(candidate => state.tasks[candidate.id].status !== 'complete');
  return task && state.tasks[task.id].phase === 'queued' ? freezeDeep([{ taskID: task.id, role: 'writer' }]) : freezeDeep([]);
}
