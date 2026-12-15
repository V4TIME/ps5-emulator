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

export function validateBoard(board) {
  return freezeDeep(cloneJSON(board));
}

export function initialState(board) {
  return freezeDeep({
    planID: board.planID,
    runID: board.runID,
    revision: 0,
    analysis: { status: 'pending', results: {} },
    tasks: Object.fromEntries(board.tasks.map(task => [task.id, {
      phase: 'queued', status: 'pending', reviewResults: {},
    }])),
  });
}

export function reduceSupervisor(state, event) {
  if (event?.type !== 'load') throw new Error('unsupported supervisor event');
  if (state) return freezeDeep({ state, effects: [] });
  const initial = initialState(event.board, event.migration);
  return freezeDeep({ state: initial, effects: [{ type: 'persist-state', id: `${initial.planID}:${initial.runID}:seed` }] });
}

export function nextAssignments(state, board) {
  const task = board.tasks.find(candidate => state.tasks[candidate.id].status !== 'complete');
  return task ? freezeDeep([{ taskID: task.id, role: 'writer' }]) : freezeDeep([]);
}
