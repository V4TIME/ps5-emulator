import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const { validateBoard, initialState, reduceSupervisor, nextAssignments } = await import(
  '../.opencode/plugins/agent-supervisor/state.js'
).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND') assert.fail('missing load transition: no initial supervisor state or persist intent');
  throw error;
});
const policy = await import('../.opencode/plugins/agent-supervisor/policy.js');

function minimal() {
  return {
    planID: 'sample', runID: 'sample-1', plan: 'reviews/sample.md',
    maxWritersPerWorktree: 1, maxParallelReadOnlySeats: 7, maxFixRounds: 5,
    maxWriterContinuations: 2, maxSeatContinuations: 2, escalationModel: null,
    verificationActions: [{ id: 'syntax', argv: ['node', '--check', 'scripts/sample.mjs'] }],
    seats: [], requiredResultJoins: [],
    tasks: [{ id: 'task-1', dependsOn: [],
      brief: '.superpowers/sdd/sample/task-1-brief.md', report: '.superpowers/sdd/sample/task-1-report.md',
      writeScope: ['scripts/sample.mjs', '.superpowers/sdd/sample/task-1-report.md'], verification: ['syntax'] }],
  };
}

function minimalBoardInitializesImmutableState() {
  const board = minimal();
  const event = { type: 'load', board: validateBoard(board, root), migration: null };
  const result = reduceSupervisor(undefined, event);
  const { state, effects } = result;
  assert.equal(state.tasks['task-1'].phase, 'queued');
  assert.deepEqual(state, initialState(event.board, event.migration));
  assert.deepEqual(effects, [{ type: 'persist-state', id: 'sample:sample-1:seed' }]);
  assert.deepEqual(result, JSON.parse(JSON.stringify(result)));
  assert.deepEqual(reduceSupervisor(undefined, event), result);
  assert.deepEqual(reduceSupervisor(state, event), { state, effects: [] });
  assert.throws(() => { state.tasks['task-1'].phase = 'complete'; }, TypeError);
  assert.throws(() => effects.push({}), TypeError);
  board.tasks[0].id = 'changed';
  assert.equal(event.board.tasks[0].id, 'task-1');
  assert.deepEqual(nextAssignments(state, event.board), [{ taskID: 'task-1', role: 'writer' }]);
}

function sevenSeats() {
  const board = minimal();
  const providers = ['xingchi3', 'keyruo', 'omniai', 'openminds2', 'xingchi', 'xingchi2', 'xingchi4'];
  board.seats = providers.map((provider, i) => ({
    id: `seat-${i + 1}`, model: `${provider}/gpt-6.3-astra#max`, role: 'analysis',
    scope: `surface-${i + 1}`, weight: 1,
  }));
  board.requiredResultJoins = board.seats.map(seat => seat.id);
  return board;
}

function reservation(n, overrides = {}) {
  return { type: 'reserve-analysis', assignment: {
    runID: 'sample-1', seatID: `seat-${n}`, assignmentID: `assignment-${n}`,
    sessionID: `ses_example${n}`, reportID: `report-${n}`, ...overrides,
  } };
}

function resultEvent(n, overrides = {}) {
  return { type: 'analysis-result', result: {
    ...reservation(n).assignment, outcome: 'PASS', disposition: 'resolved', ...overrides,
  } };
}

function reservedSeats(board) {
  let state = initialState(board);
  for (let i = 1; i <= 7; i++) state = reduceSupervisor(state, reservation(i)).state;
  return state;
}

function analysisRequiresCurrentReservation() {
  const board = validateBoard(sevenSeats(), root);
  const initial = initialState(board);
  const ignored = (state, event) => assert.deepEqual(reduceSupervisor(state, event), { state, effects: [] });
  ignored(initial, resultEvent(1));
  for (const change of [{ runID: undefined }, { runID: 'old-run' }, { sessionID: 'invalid' },
    { assignmentID: '' }, { reportID: null }, { seatID: 'seat-8' }]) ignored(initial, reservation(1, change));

  const event = reservation(1);
  const { state, effects } = reduceSupervisor(initial, event);
  assert.equal(effects.length, 1);
  assert.equal(effects[0].type, 'persist-state');
  event.assignment.sessionID = 'ses_changed';
  assert.throws(() => { state.analysis.assignments['seat-1'].sessionID = 'ses_changed'; }, TypeError);
  assert.equal(nextAssignments(initial, board).length, 7);
  assert.deepEqual(nextAssignments(state, board).map(p => p.seatID),
    ['seat-2', 'seat-3', 'seat-4', 'seat-5', 'seat-6', 'seat-7']);
  ignored(state, reservation(1));
  ignored(state, reservation(1, { assignmentID: 'replacement', sessionID: 'ses_replacement' }));
  for (const change of [{ assignmentID: 'assignment-1' }, { sessionID: 'ses_example1' }, { reportID: 'report-1' }]) {
    ignored(state, reservation(2, change));
  }

  const restored = reduceSupervisor(JSON.parse(JSON.stringify(state)), { type: 'load', board }).state;
  for (const change of [{ runID: undefined }, { runID: 'old-run' }, { seatID: 'seat-2' },
    { sessionID: undefined }, { sessionID: 'ses_foreign' }, { assignmentID: undefined },
    { assignmentID: 'stale-attempt' }, { reportID: undefined }, { reportID: 'another-report' }]) {
    ignored(restored, resultEvent(1, change));
  }
  const accepted = reduceSupervisor(restored, resultEvent(1));
  assert.deepEqual(Object.keys(accepted.state.analysis.results), ['seat-1']);
  assert.equal(accepted.state.analysis.results['seat-1'].outcome, 'PASS');
  assert.equal(accepted.effects.length, 1);
  assert.notEqual(accepted.effects[0].id, effects[0].id);
  ignored(accepted.state, resultEvent(1));
  ignored(accepted.state, resultEvent(1, { outcome: 'FAIL' }));
  ignored(accepted.state, reservation(2, { sessionID: 'ses_example1' }));
}

function unboundRestoredAnalysisCannotJoin() {
  const board = validateBoard(sevenSeats(), root);
  const restored = structuredClone(initialState(board));
  restored.analysis.status = 'complete';
  for (let n = 1; n <= 7; n++) restored.analysis.results[`seat-${n}`] = resultEvent(n).result;
  assert.deepEqual(nextAssignments(restored, board), []);
  let current = reservedSeats(board);
  for (let n = 1; n <= 7; n++) current = reduceSupervisor(current, resultEvent(n)).state;
  const stale = structuredClone(current);
  stale.analysis.results['seat-4'].assignmentID = 'stale';
  assert.deepEqual(nextAssignments(stale, board), []);
  const incomplete = structuredClone(current);
  delete incomplete.analysis.assignments['seat-4'].assignmentID;
  delete incomplete.analysis.results['seat-4'].assignmentID;
  assert.deepEqual(nextAssignments(incomplete, board), []);
}

function validBoardInitializesSevenSeatsOnce() {
  const input = sevenSeats();
  input.seats.reverse();
  const board = validateBoard(input, root);
  let state = initialState(board);
  const proposals = nextAssignments(state, board);
  assert.equal(proposals.length, 7);
  assert.deepEqual(proposals[0], { seatID: 'seat-1', model: 'xingchi3/gpt-6.3-astra#max',
    role: 'analysis', scope: 'surface-1' });
  const receipts = new Set();
  for (const n of [6, 4, 5, 3, 1, 7, 2]) {
    state = reduceSupervisor(state, reservation(n)).state;
    const event = resultEvent(n);
    const step = reduceSupervisor(state, event);
    assert.equal(step.effects.length, 1);
    assert.equal(step.effects[0].type, 'persist-state');
    receipts.add(step.effects[0].id);
    state = step.state;
    assert.deepEqual(reduceSupervisor(state, event), { state, effects: [] });
    assert.equal(Object.keys(state.analysis.results).length, receipts.size);
    if (n !== 2) assert.ok(nextAssignments(state, board).every(p => p.role === 'analysis' && p.seatID !== event.result.seatID));
  }
  assert.equal(receipts.size, 7);
  assert.equal(state.analysis.status, 'complete');
  assert.deepEqual(nextAssignments(state, board), [{ taskID: 'task-1', role: 'writer' }]);

  for (const mutate of [
    b => b.seats.pop(), b => b.seats.push({ ...b.seats[0], id: 'seat-8' }),
    b => { b.seats[0].model = b.seats[1].model; }, b => { b.seats[1].weight = 2; },
    b => { b.seats[0].role = 'writer'; }, b => { b.seats[0].scope = ''; },
    b => b.requiredResultJoins.pop(), b => { b.requiredResultJoins[0] = 'seat-3'; },
  ]) {
    const invalid = sevenSeats();
    mutate(invalid);
    assert.throws(() => validateBoard(invalid, root), /seat|join/);
  }
}

function consoleBoard() {
  return JSON.parse(readFileSync(resolve(root, '.opencode/agent-supervisor.json'), 'utf8'));
}

function manifestIsDeclarative() {
  assert.throws(() => validateBoard({ ...minimal(), enabled: true }, root), /board/);
  const board = validateBoard(consoleBoard(), root);
  assert.equal(board.plan, 'reviews/console-2.2-plan.md');
  assert.equal(board.escalationModel, null);
  assert.deepEqual(board.tasks.map(task => task.dependsOn), [[], ['task-1'], ['task-1', 'task-2'], ['task-3']]);
  assert.equal(Object.hasOwn(board.tasks[0], 'report'), false);
  for (const task of board.tasks) {
    assert.equal(task.brief, `.superpowers/sdd/console-2.2-plan/${task.id}-brief.md`);
    if (task.id !== 'task-1') {
      assert.equal(task.report, `.superpowers/sdd/console-2.2-plan/${task.id}-report.md`);
      assert.ok(task.writeScope.includes(task.report));
    }
  }
  for (const change of [
    { enabled: true }, { mode: 'dispatch' }, { state: {} }, { maxWritersPerWorktree: 2 },
    { maxParallelReadOnlySeats: 8 }, { maxFixRounds: 6 }, { maxWriterContinuations: 3 },
    { maxSeatContinuations: 3 }, { escalationModel: 'unverified' },
  ]) assert.throws(() => validateBoard({ ...board, ...change }, root), /board/);
  for (const mutate of [
    b => { b.tasks[0].phase = 'complete'; }, b => { b.seats[1].enabled = true; },
    b => { b.tasks[1].verification = ['undeclared']; }, b => b.verificationActions.push(b.verificationActions[0]),
    b => { b.verificationActions[0].argv = ['sh', '-c', 'anything']; },
    b => { b.verificationActions[0].argv = ['cargo', 'test']; },
    b => { b.verificationActions[0].argv = ['node', '--check', '${input}']; },
    b => { b.tasks[0].report = 'invented.md'; }, b => { delete b.tasks[1].report; },
    b => { delete b.migration; }, b => { b.migration.acceptedCommits[1] = 'bad'; },
    b => { b.migration.implementationCommit = 'bad'; }, b => { b.migration.ledger = 'other.md'; },
    b => { b.seats = b.requiredResultJoins = []; },
  ]) {
    const invalid = consoleBoard();
    mutate(invalid);
    assert.throws(() => validateBoard(invalid, root));
  }
}

// The ignored ledger may legitimately be absent in a fresh checkout.
function localEvidence() {
  const read = path => {
    try {
      return readFileSync(resolve(root, path), 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return null;
    }
  };
  return {
    board: read('reviews/console-2.2-seven-astra-board.md'),
    ledger: read('.superpowers/sdd/console-2.2-plan/progress.md'),
  };
}

function assertReconciliation(board, migration) {
  const state = initialState(board, migration);
  assert.equal(state.paused, true);
  assert.equal(state.blocked, 'owner-reconciliation');
  assert.deepEqual(nextAssignments(state, board), []);
  assert.notEqual(state.tasks['task-1'].status, 'complete');
  assert.deepEqual(state.analysis.results, {});
}

function duplicateSeatBlocksMigration() {
  const input = consoleBoard();
  const board = validateBoard(input, root);
  const source = localEvidence();
  assertReconciliation(board, { ...source, board: source.board?.replace('**Seat 2', '**Seat 1') });
  assertReconciliation(board, { ...source, board: source.board?.replace(
    'ses_d884dd249ffe94tSyzeiyVFefT', 'ses_d884dd294ffeqnUx3YWQSf3MxE') });
  input.seats[1] = input.seats[0];
  assert.throws(() => validateBoard(input, root), /seat/);
}

function missingDispositionBlocksMigration() {
  const board = validateBoard(consoleBoard(), root);
  const source = localEvidence();
  assertReconciliation(board, { ...source, board: source.board?.replace('FAIL recommendation', '') });
  assertReconciliation(board, { ...source, ledger: source.ledger?.replace(/^Seat 5 report.*$/m, '') });
  assertReconciliation(board, { ...source, ledger: source.ledger?.replace('Scoped re-review: ADDRESSED', '') });
}

function absentOrInconsistentEvidencePauses() {
  const board = validateBoard(consoleBoard(), root);
  const source = localEvidence();
  for (const migration of [
    undefined, null, {}, { ...source, board: null }, { ...source, ledger: null },
    { ...source, board: source.board?.replace('ses_d884dd1efffeupeNWQRyfdR2lK', '') },
    { ...source, ledger: source.ledger?.replace('485d046', '0000000') },
    { ...source, ledger: source.ledger?.replace('Task 1 complete', 'Task 1 incomplete') },
    { ...source, ledger: source.ledger?.replace('fbd4385', 'badhead') },
    { ...source, ledger: source.ledger?.replace('task-2-report.md', 'task-3-report.md') },
    { ...source, ledger: `${source.ledger}\nContradictory later status` },
    { ...source, board: 'x'.repeat(65537) },
  ]) assertReconciliation(board, migration);
}

function conflictingSeatFindingsStayOpen() {
  const board = validateBoard(sevenSeats(), root);
  let state = reservedSeats(board);
  for (let i = 1; i <= 7; i++) {
    const event = resultEvent(i, { findingID: 'checkpoint', recommendation: i === 4 ? 'remove' : 'retain' });
    state = reduceSupervisor(state, event).state;
  }
  assert.equal(state.analysis.status, 'unresolved');
  assert.deepEqual(state.analysis.openFindings, ['checkpoint']);
  assert.equal(state.analysis.results['seat-4'].recommendation, 'remove');
  assert.equal(state.analysis.results['seat-5'].recommendation, 'retain');
  assert.deepEqual(nextAssignments(state, board), []);
  assert.deepEqual(reduceSupervisor(state, resultEvent(4)), { state, effects: [] });
}

function invalidAnalysisDoesNotCount() {
  const board = validateBoard(sevenSeats(), root);
  const { state } = reduceSupervisor(reservedSeats(board), resultEvent(1));
  for (const change of [
    { disposition: null }, { disposition: 'assumed' }, { outcome: 'unknown' }, { findingID: 'incomplete' },
  ]) {
    const step = reduceSupervisor(state, resultEvent(2, change));
    assert.equal(step.state.paused, true);
    assert.deepEqual(Object.keys(step.state.analysis.results), ['seat-1']);
    assert.deepEqual(nextAssignments(step.state, board), []);
  }
  const open = resultEvent(2, { disposition: 'open', findingID: 'unresolved', recommendation: 'keep' });
  let current = reduceSupervisor(state, open).state;
  for (let n = 3; n <= 7; n++) current = reduceSupervisor(current, resultEvent(n)).state;
  assert.equal(current.analysis.status, 'unresolved');
  assert.deepEqual(nextAssignments(current, board), []);
}

function task2SeedsReviewPending() {
  const input = consoleBoard();
  input.seats.reverse();
  const board = validateBoard(input, root);
  const migration = localEvidence();
  if (!migration.board || !migration.ledger) {
    assertReconciliation(board, migration);
    console.log('Local history absent; verified reconciliation pause only');
    return;
  }
  const event = { type: 'load', board, migration };
  const { state, effects } = reduceSupervisor(null, event);
  assert.equal(state.tasks['task-2'].phase, 'review');
  assert.equal(state.tasks['task-2'].status, 'pending');
  assert.deepEqual(state.tasks['task-2'].implementation, {
    status: 'done', commit: 'fbd4385', report: '.superpowers/sdd/console-2.2-plan/task-2-report.md',
  });
  assert.deepEqual(state.tasks['task-2'].reviewResults, {});
  assert.equal(state.tasks['task-1'].status, 'complete');
  assert.deepEqual(state.tasks['task-1'].acceptedCommits, ['485d046', '6d0490f']);
  assert.equal(state.tasks['task-1'].acceptedBy, 'ses_d886e0063ffeob6etORFECm1uf');
  assert.ok(!Object.hasOwn(state.tasks['task-1'], 'report'));
  assert.equal(effects.length, 1);
  assert.equal(effects[0].type, 'persist-state');
  assert.equal(state.analysis.status, 'complete');
  const expected = [
    ['ses_d886e0063ffeob6etORFECm1uf', 'PASS', 'resolved', 'task-1'],
    ['ses_d884dd483ffe7BeHNAc4uddJAg', 'FAIL', 'deferred', 'task-2'],
    ['ses_d884dd294ffeqnUx3YWQSf3MxE', 'BLOCKED', 'deferred', 'task-2'],
    ['ses_d884dd249ffe94tSyzeiyVFefT', 'FINDINGS', 'deferred', 'task-2'],
    ['ses_d884dd227ffeJlobzYAhS9P56E', 'FINDINGS', 'deferred', 'task-3'],
    ['ses_d884dd220ffeUmEgRu2eqwGE24', 'SECURITY_PASS', 'deferred', 'task-4'],
    ['ses_d884dd1efffeupeNWQRyfdR2lK', 'P0', 'deferred', 'task-4'],
  ];
  const ids = new Set();
  for (const { id, scope, model, role } of input.seats) {
    const result = state.analysis.results[id];
    const { sessionID, outcome, disposition, taskID, reportID } = result;
    assert.deepEqual([sessionID, outcome, disposition, taskID], expected[Number(id.slice(-1)) - 1]);
    assert.deepEqual(state.analysis.seats[id], { scope, model, role });
    assert.ok(reportID);
    ids.add(reportID);
  }
  assert.equal(ids.size, 7);
  assert.doesNotMatch(JSON.stringify(state), /\/tmp\/|malformed-scan|Task 1 initial review|activeWriter/);
  assert.deepEqual(nextAssignments(state, board), []);
  assert.deepEqual(reduceSupervisor(state, { ...event, migration: null }), { state, effects: [] });
  const restored = JSON.parse(JSON.stringify(state));
  restored.tasks['task-2'].phase = 'fixing';
  restored.tasks['task-2'].fixRound = 1;
  restored.revision = 8;
  const reload = reduceSupervisor(restored, event);
  assert.deepEqual(reload, { state: restored, effects: [] });
  assert.ok(!Object.isFrozen(restored.tasks));
  assert.throws(() => { reload.state.tasks['task-1'].status = 'pending'; }, TypeError);
  assert.deepEqual(nextAssignments(reload.state, board), []);
}

function twoTasks() {
  const input = minimal();
  const report = '.superpowers/sdd/sample/task-2-report.md';
  input.tasks.unshift({
    id: 'task-2', dependsOn: ['task-1'], brief: '.superpowers/sdd/sample/task-2-brief.md',
    report, writeScope: ['scripts/second.mjs', report], verification: ['syntax'],
  });
  return input;
}

function dependencyCycleRejected() {
  const input = twoTasks();
  for (const edges of [['task-2'], ['task-1'], ['not-a-task'], ['task-2', 'task-2']]) {
    input.tasks[1].dependsOn = edges;
    assert.throws(() => validateBoard(input, root), /dependenc|cycle/);
  }
  input.tasks[1].dependsOn = [];
  input.tasks[0].id = 'task-1';
  assert.throws(() => validateBoard(input, root), /task/);
  const consoleInput = consoleBoard();
  consoleInput.tasks[2].dependsOn = ['task-1'];
  assert.throws(() => validateBoard(consoleInput, root), /dependenc/);
}

function dependencyAndOwnershipGateProposals() {
  const board = validateBoard(twoTasks(), root);
  const state = initialState(board);
  assert.deepEqual(nextAssignments(state, board), [{ role: 'writer', taskID: 'task-1' }]);
  for (const phase of ['writing', 'review', 'fixing']) {
    const active = structuredClone(state);
    active.tasks['task-1'].phase = phase;
    assert.deepEqual(nextAssignments(active, board), []);
  }
  for (const gate of [{ paused: true }, { blocked: 'unknown' }, { activeWriter: 'ses_live' },
    { runID: 'different' }, { planID: 'different' }]) {
    assert.deepEqual(nextAssignments({ ...state, ...gate }, board), []);
  }
  const accepted = structuredClone(state);
  Object.assign(accepted.tasks['task-1'], { phase: 'complete', status: 'complete' });
  assert.deepEqual(nextAssignments(accepted, board), [{ role: 'writer', taskID: 'task-2' }]);
}

function boardPathSymlinkEscapeRejected() {
  // Existing Linux links provide an escaping directory and dangling suffix, without writes.
  const proc = realpathSync('/proc/self');
  assert.equal(realpathSync(`${proc}/cwd`), process.cwd());
  assert.doesNotThrow(() => validateBoard(minimal(), proc));
  for (const field of ['plan', 'brief', 'report', 'writeScope']) {
    const input = minimal();
    const unsafe = 'cwd/not-created-yet/note.md';
    if (field === 'plan') input.plan = unsafe;
    if (field === 'brief') input.tasks[0].brief = unsafe;
    if (field === 'report') input.tasks[0].report = unsafe;
    if (field === 'report' || field === 'writeScope') input.tasks[0].writeScope.push(unsafe);
    assert.throws(() => validateBoard(input, proc), /path|symlink/);
  }
  assert.throws(() => validateBoard(minimal(), `${proc}/cwd`), /root/);
  assert.throws(() => validateBoard(minimal(), '.'), /root/);
  for (const plan of ['../escape', 'a/../../escape', 'a/./b', '/absolute', 'C:\\x', 'foo//file',
    'src/*', 'scripts', 'package.json/nested', 'not-yet-created/../escape', '.git/config', '\0', '']) {
    assert.throws(() => validateBoard({ ...minimal(), plan }, root), /path/);
  }
  const input = minimal();
  input.verificationActions[0].argv[2] = 'scripts/../../other.mjs';
  assert.throws(() => validateBoard(input, root));
}

function seatIdentitySurvivesReload() {
  const simple = validateBoard(minimal(), root);
  const board = validateBoard(sevenSeats(), root);
  const original = initialState(simple);
  const loaded = reduceSupervisor(original, { type: 'load', board });
  assert.deepEqual(loaded, { state: original, effects: [] });
  assert.deepEqual(nextAssignments(loaded.state, board), []);

  const active = initialState(board);
  const changed = sevenSeats();
  changed.seats[1].scope = 'different';
  assert.deepEqual(nextAssignments(active, validateBoard(changed, root)), []);
  const malformed = resultEvent(1, { seatID: ['seat-1'] });
  assert.deepEqual(reduceSupervisor(active, malformed), { state: active, effects: [] });

  const input = consoleBoard();
  [input.seats[1].scope, input.seats[2].scope] = [input.seats[2].scope, input.seats[1].scope];
  assert.throws(() => validateBoard(input, root), /scope/);
  changed.seats[1].scope = changed.seats[0].scope;
  assert.throws(() => validateBoard(changed, root), /scope/);
}

function incompleteJoinNeverProposesWriter() {
  const board = validateBoard(sevenSeats(), root);
  const restored = structuredClone(initialState(board));
  restored.analysis.status = 'complete';
  assert.deepEqual(nextAssignments(restored, board), []);
  let state = reservedSeats(board);
  for (let i = 1; i <= 7; i++) state = reduceSupervisor(state, resultEvent(i)).state;
  const inconsistent = structuredClone(state);
  inconsistent.analysis.openFindings.push('pending-ruling');
  assert.deepEqual(nextAssignments(inconsistent, board), []);
  const missing = structuredClone(state);
  delete missing.analysis.results['seat-1'].disposition;
  assert.deepEqual(nextAssignments(missing, board), []);
}

// --- Task 2 policy and adapter fixtures (host-free) ---

function fakeTrust(overrides = {}) {
  const binding = fakeBinding();
  const base = {
    schemaVersion: 1, canonicalRoot: root, projectID: 'gta6-prank',
    ...binding,
    mode: 'dispatch', issuedAt: Date.now() - 1000, expiresAt: Date.now() + 1000 * 60 * 60 * 24,
  };
  return { ...base, ...overrides };
}
const fakeBinding = () => ({ canonicalRoot: root, projectID: 'gta6-prank',
  pluginDigest: policy.digest('plugin'), manifestDigest: policy.digest('manifest'), planDigest: policy.digest('plan'),
  briefDigests: { '.superpowers/sdd/sample/task-1-brief.md': policy.digest('brief') } });

function repoBoardCannotActivateWithoutOwnerTrust() {
  assert.equal(policy.evaluateTrust({ trust: null, binding: null, now: Date.now() }).mode, 'observe');
  assert.equal(policy.evaluateTrust({ trust: {}, binding: null, now: Date.now() }).mode, 'observe');
  // A checked-in board alone can never dispatch: no trust, no host evidence.
  const board = validateBoard(sevenSeats(), root);
  assert.deepEqual(policy.evaluateTrust({ trust: null, binding: fakeBinding(), now: Date.now() }), {
    mode: 'observe', reasons: ['trust-absent'] });
  // Even a matching dispatch trust without the Task 6 host gate stays observed.
  assert.equal(policy.evaluateTrust({ trust: fakeTrust(), binding: fakeBinding(), now: Date.now(), hostEvidence: false }).mode, 'observe');
  assert.equal(Object.hasOwn(board, 'mode'), false);
  assert.equal(Object.hasOwn(board, 'enabled'), false);
}

function trustRootMismatchBlocks() {
  const trust = fakeTrust({ canonicalRoot: '/elsewhere' });
  const result = policy.evaluateTrust({ trust, binding: fakeBinding(), now: Date.now(), hostEvidence: true });
  assert.equal(result.mode, 'observe');
  assert.ok(result.reasons.includes('trust-root-mismatch'));
}

function trustDigestMismatchBlocks() {
  for (const [key, value] of [['pluginDigest', 'z'], ['manifestDigest', 'z'], ['planDigest', 'z']]) {
    const trust = fakeTrust({ [key]: value });
    const result = policy.evaluateTrust({ trust, binding: fakeBinding(), now: Date.now(), hostEvidence: true });
    assert.equal(result.mode, 'observe', key);
  }
  const trust = fakeTrust({ briefDigests: { '.superpowers/sdd/sample/task-1-brief.md': 'w' } });
  assert.equal(policy.evaluateTrust({ trust, binding: fakeBinding(), now: Date.now(), hostEvidence: true }).mode, 'observe');
}

function incompleteTrustBindingStaysObserved() {
  const binding = policy.trustBinding({
    root, projectID: 'gta6-prank',
    files: { plugin: ['plugin', 'policy', 'state'], manifest: '{}', plan: null,
      briefs: { '.superpowers/sdd/sample/task-1-brief.md': 'brief' } },
  });
  const result = policy.evaluateTrust({ trust: fakeTrust(binding), binding, now: Date.now(), hostEvidence: true });
  assert.equal(result.mode, 'observe');
  assert.ok(result.reasons.includes('binding-incomplete'));
  // Missing/unreadable briefs are represented as null digests and never match,
  // and a completely empty brief map is rejected rather than treated as complete.
  const missingBrief = policy.trustBinding({
    root, projectID: 'gta6-prank',
    files: { plugin: ['plugin', 'policy', 'state'], manifest: '{}', plan: 'plan',
      briefs: { '.superpowers/sdd/sample/task-1-brief.md': null } },
  });
  assert.equal(missingBrief.briefDigests['.superpowers/sdd/sample/task-1-brief.md'], null);
  assert.ok(policy.evaluateTrust({ trust: fakeTrust(missingBrief), binding: missingBrief, now: Date.now(), hostEvidence: true })
    .reasons.includes('binding-incomplete'));
  const emptyBriefs = policy.trustBinding({
    root, projectID: 'gta6-prank',
    files: { plugin: ['plugin', 'policy', 'state'], manifest: '{}', plan: 'plan', briefs: {} },
  });
  const emptyTrust = fakeTrust({ ...emptyBriefs, briefDigests: {} });
  assert.equal(policy.evaluateTrust({ trust: emptyTrust, binding: emptyBriefs, now: Date.now(), hostEvidence: true }).mode, 'observe');
  assert.ok(policy.evaluateTrust({ trust: emptyTrust, binding: emptyBriefs, now: Date.now(), hostEvidence: true })
    .reasons.includes('binding-incomplete'));
}

function untrustedCheckoutStaysObserved() {
  const trust = fakeTrust({ projectID: 'other-project' });
  let result = policy.evaluateTrust({ trust, binding: fakeBinding(), now: Date.now(), hostEvidence: true });
  assert.equal(result.mode, 'observe');
  assert.ok(result.reasons.includes('trust-project-mismatch'));
  const mismatch = fakeTrust({ canonicalRoot: root + '-clone' });
  result = policy.evaluateTrust({ trust: mismatch, binding: fakeBinding(), now: Date.now(), hostEvidence: true });
  assert.equal(result.mode, 'observe');
}

function missingOrExpiredTrustStaysObserved() {
  const now = Date.now();
  const expired = fakeTrust({ issuedAt: now - 1000 * 60 * 60 * 24 * 31, expiresAt: now - 1000 });
  assert.equal(policy.evaluateTrust({ trust: expired, binding: fakeBinding(), now, hostEvidence: true }).mode, 'observe');
  const overlong = fakeTrust({ issuedAt: now - 1000, expiresAt: now + 1000 * 60 * 60 * 24 * 31 });
  assert.equal(policy.evaluateTrust({ trust: overlong, binding: fakeBinding(), now, hostEvidence: true }).mode, 'observe');
  const future = fakeTrust({ issuedAt: now + 1000 * 60 * 60 });
  assert.equal(policy.evaluateTrust({ trust: future, binding: fakeBinding(), now, hostEvidence: true }).mode, 'observe');
  // A valid 30-day dispatch trust WITH the host gate is the only dispatch case.
  assert.equal(policy.evaluateTrust({ trust: fakeTrust(), binding: fakeBinding(), now, hostEvidence: true }).mode, 'dispatch');
  assert.equal(policy.evaluateTrust({ trust: fakeTrust({ mode: 'observe' }), binding: fakeBinding(), now, hostEvidence: true }).mode, 'observe');
  for (const invalidNow of [undefined, NaN, Infinity, 'now']) {
    assert.equal(policy.evaluateTrust({ trust: fakeTrust(), binding: fakeBinding(), now: invalidNow, hostEvidence: true }).mode, 'observe');
  }
}

async function pluginCannotWriteTrust() {
  // The plugin exposes no trust-writing operation; policy only evaluates.
  const exported = Object.keys(policy).sort();
  assert.ok(!exported.some(name => /write.*trust|trust.*write/i.test(name)), 'no trust writer exported');
  const plugin = (await import('../.opencode/plugins/agent-supervisor/index.js')).default;
  const savedHome = process.env.HOME;
  const home = mkdtempSync(join('/tmp/opencode', 'supervisor-trust-test-'));
  const emptyHome = mkdtempSync(join('/tmp/opencode', 'supervisor-trust-empty-'));
  try {
    assert.equal(policy.trustFile(home).endsWith('.config/opencode/agent-supervisor-trust.json'), true);
    mkdirSync(join(home, '.config', 'opencode'), { recursive: true });
    writeFileSync(policy.trustFile(home), '{"sentinel":"owner-owned"}');
    const beforeText = readFileSync(policy.trustFile(home), 'utf8');
    const beforeStat = statSync(policy.trustFile(home));
    // Run real plugin setup under an isolated HOME holding a sentinel trust
    // file, then prove the file and directory are byte-for-byte untouched.
    const setup = async (dir) => {
      process.env.HOME = dir;
      const store = new Map();
      const dispose = await plugin.setup({
        location: { project: { id: 'fixture-project' }, directory: root },
        storage: {
          get: async (key) => structuredClone(store.get(key)),
          set: async (key, value) => { store.set(key, structuredClone(value)); },
        },
        event: {
          subscribe({ signal }) {
            return (async function* () {
              await new Promise((resolve) => {
                if (signal.aborted) resolve();
                else signal.addEventListener('abort', resolve, { once: true });
              });
            })();
          },
        },
      });
      assert.equal(typeof dispose, 'function');
      return dispose;
    };
    const dispose = await setup(home);
    await dispose();
    assert.equal(readFileSync(policy.trustFile(home), 'utf8'), beforeText);
    const afterStat = statSync(policy.trustFile(home));
    assert.equal(afterStat.size, beforeStat.size);
    assert.equal(afterStat.mtimeMs, beforeStat.mtimeMs);
    assert.equal(afterStat.ino, beforeStat.ino);
    assert.deepEqual(readdirSync(join(home, '.config', 'opencode')), ['agent-supervisor-trust.json']);
    // An absent trust path also stays absent after setup in an empty home.
    const disposeEmpty = await setup(emptyHome);
    await disposeEmpty();
    assert.equal(existsSync(policy.trustFile(emptyHome)), false);
    assert.equal(existsSync(join(emptyHome, '.config')), false);
  } finally {
    if (savedHome === undefined) delete process.env.HOME; else process.env.HOME = savedHome;
    rmSync(home, { recursive: true, force: true });
    rmSync(emptyHome, { recursive: true, force: true });
  }
}

function childCannotInvokeOwnerControls() {
  for (const verb of ['pause', 'resume', 'resolve', 'status', 'unknown']) {
    const decision = policy.ownerControl({ verb, caller: 'child', identityVerified: false });
    if (verb === 'status') assert.equal(decision.allowed, true);
    else assert.equal(decision.allowed, false, verb);
  }
  assert.equal(policy.ownerControl({ verb: 'pause', caller: 'user', identityVerified: true }).allowed, true);
}

function pauseSurvivesReloadWithoutChangingPhase() {
  const board = validateBoard(twoTasks(), root);
  let state = initialState(board);
  state = reduceSupervisor(state, reservation(1)).state;
  let paused = structuredClone(state);
  paused.paused = true;
  const reloaded = reduceSupervisor(paused, { type: 'load', board });
  assert.equal(reloaded.state.paused, true);
  assert.equal(reloaded.state.tasks['task-1'].phase, 'queued');
  assert.deepEqual(nextAssignments(reloaded.state, board), []);
  // Pause never changes phase: a running writer keeps its phase across reload.
  paused = structuredClone(state);
  paused.paused = true;
  paused.tasks['task-1'].phase = 'writing';
  const reloadedWriting = reduceSupervisor(paused, { type: 'load', board });
  assert.equal(reloadedWriting.state.tasks['task-1'].phase, 'writing');
}

function retentionPurgesOnlyTerminal() {
  const now = Date.now();
  assert.equal(policy.retainRuntimeRecord({ active: true }, now), true);
  const old = policy.retainRuntimeRecord({ active: false, terminalAt: now - policy.RETENTION_MS - 1 }, now);
  assert.equal(old, false);
  assert.equal(policy.retainRuntimeRecord({ active: false, terminalAt: now - 1000 }, now), true);
  assert.equal(policy.retainRuntimeRecord({ terminalAt: now - 1000 }, now), true);
  assert.equal(policy.retainRuntimeRecord(null, now), true);
}

function boundedReceiptsAndCapabilities() {
  const none = { edit: [], shell: false, network: false, credentials: false, agent: false };
  assert.deepEqual(policy.capabilities('reviewer'), none);
  assert.deepEqual(policy.capabilities('writer'), none);
  assert.deepEqual(policy.capabilities('writer', { writeScope: [] }), none);
  const scope = ['scripts/sample.mjs', '.superpowers/sdd/sample/task-1-report.md'];
  const writer = policy.capabilities('writer', { writeScope: scope });
  assert.deepEqual(writer, { ...none, edit: scope });
  assert.equal(Object.isFrozen(writer.edit), true);
  assert.equal(writer.shell, false);
  for (const badScope of [['/etc/passwd'], ['../escape'], ['scripts/ok.mjs', '../escape'],
    ['scripts//x.mjs'], ['.git/config'], ['scripts/x.mjs', 'scripts/x.mjs'], ['a\\b.js']]) {
    assert.deepEqual(policy.capabilities('writer', { writeScope: badScope }), none, JSON.stringify(badScope));
  }
  const list = policy.boundedReceipts(policy.boundedReceipts([], 'a'), 'b');
  assert.deepEqual(list, ['a', 'b']);
  assert.deepEqual(policy.boundedReceipts(['a', 'b'], 'a'), ['b', 'a']);
  // Cap stays bounded.
  let receipts = [];
  for (let i = 0; i < 200; i++) receipts = policy.boundedReceipts(receipts, `e${i}`);
  assert.ok(receipts.length <= 100);
  assert.deepEqual(policy.boundedReceipts([], 'x'.repeat(100_000)), []);
  assert.deepEqual(policy.boundedReceipts([], 'raw report content'), []);
}

function catalogMatchIsMetadataOnly() {
  const rows = [
    { providerID: 'xingchi', modelID: 'gpt-6.3-astra', variants: ['max'], status: 'active', enabled: true },
    { providerID: 'keyruo', modelID: 'gpt-6.3-astra', variants: ['max'], status: 'active', enabled: false },
  ];
  const seats = [{ id: 'a', model: 'xingchi/gpt-6.3-astra#max' }, { id: 'b', model: 'keyruo/gpt-6.3-astra#max' }];
  const result = policy.matchCatalog(rows, seats);
  assert.deepEqual(result.available, ['a']);
  assert.deepEqual(result.missing, ['b']);
  // Disabled or non-active rows never mark a route available.
  assert.deepEqual(policy.matchCatalog(rows.slice(1), seats).available, []);
}

function catalogObserverReadOnlyMetadata() {
  const now = 1797423743982; // fixed clock after the snapshot's capturedAt
  const fixture = JSON.parse(readFileSync(join(root, '.superpowers/sdd/agent-supervisor-plan/astra-catalog-fixture.json'), 'utf8'));
  const sanitized = policy.sanitizeCatalog(fixture, { root, now });
  assert.equal(sanitized.reason, null);
  assert.equal(sanitized.rows.length, 11);
  // Ten current 6.3 routes plus one older 6 route; only exact max routes match.
  const seats = fixture.rows.map(row => ({ id: `${row.providerID}-seat`, model: `${row.providerID}/${row.modelID}#max` }));
  const matched = policy.matchCatalog(sanitized.rows, seats);
  assert.equal(matched.available.length, 11);
  assert.deepEqual(matched.missing, []);
  const sixThree = sanitized.rows.filter(row => row.modelID === 'gpt-6.3-astra').map(row => row.providerID);
  assert.equal(sixThree.length, 10);
  // A missing or disabled exact seat route never falls back to another provider or variant.
  const noKeyruo = sanitized.rows.map(row => row.providerID === 'keyruo' ? { ...row, enabled: false } : row);
  const noKeyruoMatch = policy.matchCatalog(noKeyruo, [{ id: 'k', model: 'keyruo/gpt-6.3-astra#max' }]);
  assert.deepEqual(noKeyruoMatch.available, []);
  assert.deepEqual(noKeyruoMatch.missing, ['k']);
  // max variant removed but other variants present: exact max stays unavailable.
  const noKeyruoMax = sanitized.rows.map(row =>
    row.providerID === 'keyruo' ? { ...row, variants: row.variants.filter(v => v !== 'max') } : row);
  assert.deepEqual(policy.matchCatalog(noKeyruoMax, [{ id: 'h', model: 'keyruo/gpt-6.3-astra#high' }]).available, ['h']);
  assert.deepEqual(policy.matchCatalog(noKeyruoMax, [{ id: 'm', model: 'keyruo/gpt-6.3-astra#max' }]).available, []);
  // Duplicate, invalid or stale input stays unknown, never promoting a route.
  const duplicate = { ...fixture, rows: [...fixture.rows, fixture.rows[0]] };
  assert.equal(policy.sanitizeCatalog(duplicate, { root, now }).reason, 'catalog-duplicate');
  assert.deepEqual(policy.sanitizeCatalog(duplicate, { root, now }).rows, []);
  const extraField = { ...fixture, rows: [{ ...fixture.rows[0], token: 'secret' }] };
  assert.equal(policy.sanitizeCatalog(extraField, { root, now }).reason, 'catalog-row');
  assert.equal(policy.sanitizeCatalog({ ...fixture, rows: [{ ...fixture.rows[0], enabled: 'yes' }] }, { root, now }).reason, 'catalog-row');
  assert.equal(policy.sanitizeCatalog({ ...fixture, root: '/elsewhere' }, { root, now }).reason, 'catalog-root-mismatch');
  assert.equal(policy.sanitizeCatalog(fixture, { root, now: fixture.capturedAt + policy.CATALOG_MAX_AGE_MS + 1 }).reason, 'catalog-stale');
  assert.equal(policy.sanitizeCatalog({ ...fixture, capturedAt: now + 1 }, { root, now }).reason, 'catalog-clock');
  assert.equal(policy.sanitizeCatalog(null, { root, now }).reason, 'catalog-absent');
  for (const invalidNow of [undefined, NaN, Infinity, 'now']) {
    assert.equal(policy.sanitizeCatalog(fixture, { root, now: invalidNow }).reason, 'catalog-clock');
  }
  assert.equal(policy.sanitizeCatalog({ ...fixture, rows: [{ ...fixture.rows[0], modelID: 'x'.repeat(100_000) }] }, { root, now }).reason, 'catalog-row');
  assert.equal(policy.sanitizeCatalog({ ...fixture, rows: [{ ...fixture.rows[0], variants: Array(100).fill('max') }] }, { root, now }).reason, 'catalog-row');
  const invalidTimestamp = { ...fixture, capturedAt: 'raw catalog metadata'.repeat(1000) };
  const invalidTimestampResult = policy.sanitizeCatalog(invalidTimestamp, { root, now });
  assert.deepEqual(policy.catalogStorageMetadata(invalidTimestamp, invalidTimestampResult, root), {
    root, capturedAt: null, status: 'catalog-clock', rows: [],
  });
  // A valid snapshot cannot authorize prompts: it only yields metadata.
  const board = validateBoard(minimal(), root);
  assert.equal(Object.hasOwn(board, 'mode'), false);
  assert.equal(policy.evaluateTrust({ trust: null, binding: fakeBinding(), now, hostEvidence: true }).mode, 'observe');
}

function verifyActionRefusesWithoutHostIsolation() {
  const board = validateBoard(minimal(), root);
  assert.equal(policy.verifyAction({ actionID: 'syntax', board, hostIsolation: 'unknown' }).ran, false);
  assert.equal(policy.verifyAction({ actionID: 'missing', board, hostIsolation: 'enforced' }).ran, false);
  // Malformed boards and argv are refused before any process is spawned.
  assert.equal(policy.verifyAction({ actionID: 'syntax', board: null, hostIsolation: 'enforced' }).reason, 'board-invalid');
  assert.equal(policy.verifyAction({ actionID: '../escape', board, hostIsolation: 'enforced' }).reason, 'invalid-action-id');
  for (const argv of [['sh', '-c', 'id'], ['node', '--check', 'scripts/../x.mjs'],
    ['cargo', 'test'], ['node', '--check', 'scripts/sample.mjs', 'extra']]) {
    const result = policy.verifyAction({ actionID: 'syntax', board: { verificationActions: [{ id: 'syntax', argv }] }, hostIsolation: 'enforced' });
    assert.equal(result.ran, false, JSON.stringify(argv));
    assert.equal(result.reason, 'invalid-action-argv');
  }
  assert.equal(policy.verifyAction({ actionID: 'syntax', board: { verificationActions: [{ id: 'syntax', argv: ['node', '--check', 'scripts/sample.mjs'], env: {} }] }, hostIsolation: 'enforced' }).reason, 'invalid-action');
  // The verifier itself runs the real spawn boundary (no injectable runner).
  assert.equal('run' in policy.verifyAction, false);
  const real = { verificationActions: [{ id: 'syntax', argv: ['node', '--check', 'scripts/check-agent-supervisor.mjs'] }] };
  const result = policy.verifyAction({ actionID: 'syntax', board: real, hostIsolation: 'enforced' });
  assert.equal(result.ran, true);
  assert.equal(result.status, 0);
  const failing = policy.verifyAction({ actionID: 'syntax',
    board: { verificationActions: [{ id: 'syntax', argv: ['node', '--check', 'scripts/does-not-exist.mjs'] }] },
    hostIsolation: 'enforced' });
  assert.equal(failing.ran, true);
  assert.notEqual(failing.status, 0);
}

function sessionEventsRequireExactTupleAndFreshGeneration() {
  const board = consoleBoard();
  const model = board.seats[0].model;
  const data = (overrides = {}) => ({
    projectID: 'fixture-project', canonicalRoot: root, runID: board.runID,
    parentSessionID: 'ses_parent1', sessionID: 'ses_child1',
    taskID: 'task-1', role: 'analysis', model, generation: 4, ...overrides,
  });
  const context = { projectID: 'fixture-project', root, board };
  const event = { id: 'event:4', type: 'session.idle', data: data() };
  const accepted = policy.bindEvent(event, context);
  assert.equal(accepted.accepted, true);
  const { generation, ...expectedTuple } = data();
  assert.deepEqual(accepted.tuple, expectedTuple);
  assert.equal(accepted.id, 'event:4');
  const watermarks = policy.advanceWatermarks({}, accepted.tupleKey, accepted.generation);
  assert.equal(policy.bindEvent({ ...event, id: 'event:5', data: data({ generation: 3 }) }, { ...context, watermarks }).reason, 'event-stale');
  assert.equal(policy.bindEvent({ ...event, id: 'event:6', data: data({ generation: 4 }) }, { ...context, watermarks }).reason, 'event-stale');
  assert.equal(policy.bindEvent({ ...event, id: 'event:7', data: data({ generation: 5 }) }, { ...context, watermarks }).accepted, true);
  const { generation: omittedGeneration, ...incompleteData } = data();
  const rejects = [
    [{ ...event, id: 'bad id' }, 'event-id-invalid'],
    [{ ...event, id: undefined }, 'event-id-invalid'],
    [{ ...event, type: 'raw.prompt' }, 'event-type-invalid'],
    [{ ...event, data: null }, 'event-binding-missing'],
    [{ ...event, data: { ...data(), text: 'raw' } }, 'event-binding-invalid'],
    [{ ...event, data: incompleteData }, 'event-binding-incomplete'],
    [{ ...event, data: data({ projectID: 'other' }) }, 'event-foreign-project'],
    [{ ...event, data: data({ canonicalRoot: root + '-clone' }) }, 'event-foreign-root'],
    [{ ...event, data: data({ runID: 'old-run' }) }, 'event-stale-run'],
    [{ ...event, data: data({ sessionID: 'x' }) }, 'event-session-invalid'],
    [{ ...event, data: data({ parentSessionID: 'ses_bad id' }) }, 'event-session-invalid'],
    [{ ...event, data: data({ taskID: 'task-99' }) }, 'event-foreign-task'],
    [{ ...event, data: data({ role: 'owner' }) }, 'event-foreign-role'],
    [{ ...event, data: data({ model: 'other/gpt-6.3-astra#max' }) }, 'event-foreign-model'],
    [{ ...event, data: data({ generation: 0 }) }, 'event-generation-invalid'],
    [{ ...event, data: data({ generation: 1.5 }) }, 'event-generation-invalid'],
  ];
  for (const [candidate, reason] of rejects) {
    assert.equal(policy.bindEvent(candidate, context).reason, reason, JSON.stringify(candidate.data ?? candidate.type));
  }
  assert.equal(policy.bindEvent(event, { ...context, board: null }).reason, 'event-board-unavailable');
  // Writer events also need an allowlisted route model.
  assert.equal(policy.bindEvent({ ...event, data: data({ role: 'writer', model: 'other/gpt-6.3-astra#max' }) }, context).reason, 'event-foreign-model');
  assert.equal(policy.bindEvent({ ...event, data: data({ role: 'writer' }) }, context).accepted, true);
  let marks = {};
  for (let i = 0; i < 200; i++) marks = policy.advanceWatermarks(marks, `task-${i}:analysis:ses_child${i}`, i + 1);
  assert.ok(Object.keys(marks).length <= policy.MAX_WATERMARKS);
  assert.deepEqual(policy.sanitizeWatermarks({ 'bad key': 1, ok: 2, neg: -1, str: '3' }), { ok: 2 });
}

async function observerLifecycleNeedsNoModelOrNetwork() {
  const { mkdtempSync, rmdirSync, symlinkSync, unlinkSync, writeFileSync } = await import('node:fs');
  const http = await import('node:http');
  const https = await import('node:https');
  const net = await import('node:net');
  const tls = await import('node:tls');
  const { syncBuiltinESMExports } = await import('node:module');
  const home = mkdtempSync('/tmp/opencode/supervisor-fixture-');
  const savedHome = process.env.HOME;
  const savedConfig = process.env.XDG_CONFIG_HOME;
  const forbidden = [];
  const deny = (name) => () => { forbidden.push(name); throw new Error(`unexpected ${name}`); };
  const guards = [
    [globalThis, 'fetch'], [http.default, 'request'], [http.default, 'get'], [https.default, 'request'],
    [https.default, 'get'], [net.default, 'connect'], [net.default, 'createConnection'], [tls.default, 'connect'],
  ].map(([target, key]) => {
    const original = target[key];
    target[key] = deny(key);
    return () => { target[key] = original; };
  });
  syncBuiltinESMExports();
  process.env.HOME = home;
  process.env.XDG_CONFIG_HOME = home;
  const store = new Map();
  const lineKey = `fixture-project:${root}:line`;
  const receiptKey = `fixture-project:${root}:receipts`;
  store.set(lineKey, {
    planID: 'console-2.2-plan', runID: 'console-2.2-fbd4385', revision: 0,
    observedAt: Date.now(), trustMode: 'observe', trustReasons: [], hostEvidence: false,
    paused: true, blocked: 'owner-reconciliation',
    analysisStatus: 'unknown', openFindings: ['valid-finding'],
    tasks: { 'task-1': 'writing' }, seats: {},
  });
  store.set(receiptKey, ['valid:old', 'x'.repeat(100_000)]);
  const stopFixture = new AbortController();
  let signal, ended = 0, transformCalls = 0, dispose, registered = null, disposedCommand = false;
  let waiting = null;
  const queue = [];
  const outside = mkdtempSync('/tmp/opencode/supervisor-outside-');
  const outsideFile = join(outside, 'secret.txt');
  const symlink = `.opencode/plugins/agent-supervisor/.escape-test-${process.pid}`;
  const boundedFile = '.opencode/plugins/agent-supervisor/.bounded-test.tmp';
  const deliver = (event) => {
    if (waiting) { const resolve = waiting; waiting = null; resolve({ value: event, done: false }); }
    else queue.push(event);
  };
  try {
    const plugin = (await import('../.opencode/plugins/agent-supervisor/index.js')).default;
    assert.equal(plugin.id, 'agent-supervisor');
    const { safeRead } = await import('../.opencode/plugins/agent-supervisor/index.js');
    writeFileSync(outsideFile, 'outside secret');
    symlinkSync(outsideFile, symlink);
    assert.equal(safeRead(symlink), null, 'in-root symlink to outside must not be read');
    writeFileSync(boundedFile, 'x'.repeat(70_000));
    assert.equal(safeRead(boundedFile, 65_536), null, 'oversized input must be rejected before parsing');
    unlinkSync(symlink);
    unlinkSync(boundedFile);
    dispose = await plugin.setup({
      location: { project: { id: 'fixture-project' }, directory: root },
      storage: {
        get: async (key) => structuredClone(store.get(key)),
        set: async (key, value) => { store.set(key, structuredClone(value)); },
      },
      event: {
        subscribe({ signal: subscriptionSignal }) {
          assert.equal(signal, undefined, 'only one subscription');
          assert.ok(subscriptionSignal instanceof AbortSignal);
          signal = subscriptionSignal;
          signal.addEventListener('abort', () => {
            ended++;
            if (waiting) { const resolve = waiting; waiting = null; resolve({ done: true }); }
          }, { once: true });
          return { [Symbol.asyncIterator]() { return this; }, next() {
            if (stopFixture.signal.aborted || signal.aborted) return Promise.resolve({ done: true });
            if (queue.length) return Promise.resolve({ value: queue.shift(), done: false });
            return new Promise((resolve) => { waiting = resolve; });
          } };
        },
      },
      command: {
        // The plugin hands transform a callback that mutates an editor; the
        // host's real editor shape is not in evidence, so the fixture supplies
        // a minimal one and returns a dispose function.
        transform(callback) {
          transformCalls++;
          const editor = { add: (command) => { registered = command; return command; } };
          const result = callback(editor);
          assert.equal(typeof registered?.execute, 'function');
          return async () => { disposedCommand = true; return result; };
        },
      },
      session: new Proxy({}, { get: (_, key) => deny(`session.${String(key)}`) }),
    });
    assert.equal(typeof dispose, 'function');
    assert.equal(transformCalls, 1, 'command surface attempted once');
    assert.equal(registered?.name, 'supervisor');
    for (const verb of ['pause', 'resume', 'resolve']) {
      assert.match(await registered.execute({ prompt: `supervisor ${verb}` }), /denied \(caller-identity-unverified\)/);
    }
    assert.match(await registered.execute({ prompt: 'pause' }), /pause denied \(caller-identity-unverified\)/);
    assert.match(await registered.execute({ prompt: 'SUPERVISOR pause' }), /pause denied \(caller-identity-unverified\)/);
    const status = await registered.execute({ prompt: 'supervisor status' });
    assert.match(status, /supervisor console-2\.2-plan\/console-2\.2-fbd4385 /);
    assert.match(status, /trust=observe hostEvidence=false/);
    assert.match(status, /paused=true blocked=owner-reconciliation/);
    assert.ok(status.length <= 2048);
    // Persisted pause/blocked state survives reload instead of printing defaults.
    assert.equal(store.get(lineKey)?.paused, true);
    assert.equal(store.get(lineKey)?.blocked, 'owner-reconciliation');
    // Only verified, current, non-stale events are recorded as receipts.
    const board = consoleBoard();
    const eventData = (overrides = {}) => ({
      projectID: 'fixture-project', canonicalRoot: root, runID: board.runID,
      parentSessionID: 'ses_parent1', sessionID: 'ses_child1',
      taskID: 'task-1', role: 'analysis', model: board.seats[0].model, generation: 1, ...overrides,
    });
    deliver({ id: 'event:1', type: 'session.idle', data: eventData() });
    deliver({ id: 'event:1', type: 'session.idle', data: eventData() });
    deliver({ id: 'event:2', type: 'session.idle', data: eventData({ generation: 2, projectID: 'foreign' }) });
    deliver({ id: 'event:3', type: 'session.idle', data: eventData({ generation: 1 }) });
    deliver({ id: 'event:4', type: 'session.idle', data: eventData({ generation: 2 }) });
    deliver({ type: 'session.idle', data: eventData({ generation: 3 }) });
    deliver({ id: 'event:5', type: 'raw.prompt', data: eventData({ generation: 3 }) });
    deliver({ id: 'event:6', type: 'session.idle', data: { ...eventData({ generation: 3 }), text: 'raw secret report content' } });
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
    const receiptStore = [...store.entries()].find(([key]) => key.endsWith(':receipts'));
    assert.deepEqual(receiptStore?.[1], ['valid:old', 'event:1', 'event:4']);
    const watermarkStore = [...store.entries()].find(([key]) => key.endsWith(':event-watermarks'));
    assert.deepEqual(watermarkStore?.[1], { 'task-1:analysis:ses_child1': 2 });
    // Stored metadata is allowlisted and bounded, never raw content.
    const stored = [...store.values()].flatMap(value => Array.isArray(value) ? value : [value]);
    assert.ok(JSON.stringify(stored).length < 8192);
    assert.doesNotMatch(JSON.stringify(stored), /raw secret report content/);
    assert.doesNotMatch(status, /raw secret report content/);
    assert.equal(disposedCommand, false);
    await dispose();
    dispose = undefined;
    assert.equal(disposedCommand, true, 'cleanup disposes the command registration');
    assert.equal(signal?.aborted, true, 'cleanup aborts observation');
    assert.equal(ended, 1, 'cleanup awaits the observation iterator');
    assert.deepEqual(forbidden, []);
    // Raw report content already in storage is discarded by sanitizeLine and
    // replaced by the sanitized projection, never retained or surfaced.
    store.set(lineKey, {
      planID: 'console-2.2-plan', runID: 'console-2.2-fbd4385', revision: 0,
      observedAt: Date.now(), trustMode: 'observe', trustReasons: [], hostEvidence: false,
      analysisStatus: 'unknown', openFindings: ['raw secret report content'],
      tasks: { 'task-1': 'writing' }, seats: {},
    });
    const disposeRaw = await plugin.setup({
      location: { project: { id: 'fixture-project' }, directory: root },
      storage: {
        get: async (key) => structuredClone(store.get(key)),
        set: async (key, value) => { store.set(key, structuredClone(value)); },
      },
      event: { subscribe() { return (async function* () {})(); } },
    });
    assert.doesNotMatch(JSON.stringify(store.get(lineKey)), /raw secret report content/);
    assert.ok(JSON.stringify(store.get(lineKey)).length < 2048);
    await disposeRaw();
  } finally {
    stopFixture.abort();
    if (typeof dispose === 'function') await dispose();
    for (const restore of guards.reverse()) restore();
    syncBuiltinESMExports();
    if (savedHome === undefined) delete process.env.HOME; else process.env.HOME = savedHome;
    if (savedConfig === undefined) delete process.env.XDG_CONFIG_HOME; else process.env.XDG_CONFIG_HOME = savedConfig;
    rmdirSync(home); // Only remove the empty isolated fixture home.
    try { unlinkSync(symlink); } catch {}
    try { unlinkSync(boundedFile); } catch {}
    rmSync(outside, { recursive: true, force: true });
  }
}

const fixtures = {
  analysisRequiresCurrentReservation, unboundRestoredAnalysisCannotJoin,
  minimalBoardInitializesImmutableState, validBoardInitializesSevenSeatsOnce, manifestIsDeclarative,
  duplicateSeatBlocksMigration, missingDispositionBlocksMigration, absentOrInconsistentEvidencePauses,
  conflictingSeatFindingsStayOpen, invalidAnalysisDoesNotCount, task2SeedsReviewPending,
  dependencyCycleRejected, dependencyAndOwnershipGateProposals, boardPathSymlinkEscapeRejected,
  seatIdentitySurvivesReload, incompleteJoinNeverProposesWriter,
  repoBoardCannotActivateWithoutOwnerTrust, trustRootMismatchBlocks, trustDigestMismatchBlocks,
  incompleteTrustBindingStaysObserved, untrustedCheckoutStaysObserved, missingOrExpiredTrustStaysObserved, pluginCannotWriteTrust,
  childCannotInvokeOwnerControls, pauseSurvivesReloadWithoutChangingPhase, retentionPurgesOnlyTerminal,
  boundedReceiptsAndCapabilities, catalogMatchIsMetadataOnly, verifyActionRefusesWithoutHostIsolation,
  sessionEventsRequireExactTupleAndFreshGeneration,
  observerLifecycleNeedsNoModelOrNetwork,
  catalogObserverReadOnlyMetadata,
};
const selected = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(fixtures);
let failures = 0;
for (const name of selected) {
  try {
    assert.ok(Object.hasOwn(fixtures, name), 'unknown fixture');
    await fixtures[name]();
    console.log(`PASS ${name}`);
  } catch (error) {
    failures++;
    console.error(`FAIL ${name}`, error);
  }
}
console.log(`${selected.length - failures}/${selected.length} supervisor fixtures passed`);
if (failures) process.exitCode = 1;
