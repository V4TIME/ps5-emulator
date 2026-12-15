import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const { validateBoard, initialState, reduceSupervisor, nextAssignments } = await import(
  '../.opencode/plugins/agent-supervisor/state.js'
).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND') assert.fail('missing load transition: no initial supervisor state or persist intent');
  throw error;
});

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

const fixtures = {
  analysisRequiresCurrentReservation, unboundRestoredAnalysisCannotJoin,
  minimalBoardInitializesImmutableState, validBoardInitializesSevenSeatsOnce, manifestIsDeclarative,
  duplicateSeatBlocksMigration, missingDispositionBlocksMigration, absentOrInconsistentEvidencePauses,
  conflictingSeatFindingsStayOpen, invalidAnalysisDoesNotCount, task2SeedsReviewPending,
  dependencyCycleRejected, dependencyAndOwnershipGateProposals, boardPathSymlinkEscapeRejected,
  seatIdentitySurvivesReload, incompleteJoinNeverProposesWriter,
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
