import { initialStreamState, runStream, streamReducer, type StreamAction, type StreamEvent, type StreamState } from './stream-machine';

const one = () => 1; // no jitter: the whole backoff step
const types = (actions: readonly StreamAction[]) => actions.map((a) => a.type);
const after = (events: readonly StreamEvent[], from: StreamState = initialStreamState()) => runStream(from, events, one).state;

const signedIn: StreamEvent = { type: 'session', role: 'buyer', token: 't1' };
const open = after([signedIn, { type: 'opened' }]);

describe('notification stream machine', () => {
  it('connects, polls until ready and registers push when a session appears', () => {
    const step = streamReducer(initialStreamState(), signedIn, one);
    expect(step.state).toMatchObject({ phase: 'connecting', role: 'buyer', token: 't1', attempt: 0 });
    expect(step.actions).toEqual([
      { type: 'register-push', role: 'buyer' },
      { type: 'connect', role: 'buyer', token: 't1' },
      { type: 'start-polling', role: 'buyer' },
    ]);
  });

  it('stops polling once the stream is open', () => {
    const step = streamReducer(after([signedIn]), { type: 'opened' }, one);
    expect(step.state.phase).toBe('open');
    expect(step.actions).toEqual([{ type: 'stop-polling' }]);
  });

  it('does nothing for a guest and nothing when the same session is reported again', () => {
    expect(streamReducer(initialStreamState(), { type: 'session', role: 'buyer', token: null }, one)).toEqual({
      state: { ...initialStreamState(), role: 'buyer' },
      actions: [],
    });
    expect(streamReducer(open, signedIn, one).actions).toEqual([]);
  });

  it('backs off exponentially after failures and polls meanwhile', () => {
    let step = streamReducer(open, { type: 'failed' }, one);
    expect(step.state).toMatchObject({ phase: 'waiting', attempt: 1 });
    expect(step.actions).toEqual([{ type: 'disconnect' }, { type: 'schedule-retry', delayMs: 1000 }, { type: 'start-polling', role: 'buyer' }]);

    step = streamReducer(step.state, { type: 'retry-due' }, one);
    expect(step.state.phase).toBe('connecting');
    expect(step.actions).toEqual([{ type: 'connect', role: 'buyer', token: 't1' }]);

    step = streamReducer(step.state, { type: 'failed', status: 502 }, one);
    expect(step.actions[1]).toEqual({ type: 'schedule-retry', delayMs: 2000 });
    step = streamReducer(streamReducer(step.state, { type: 'retry-due' }, one).state, { type: 'failed', status: 429 }, one);
    expect(step.actions[1]).toEqual({ type: 'schedule-retry', delayMs: 4000 });
    expect(step.state.attempt).toBe(3);
  });

  it('keeps the failure count through a short-lived open and forgets it once the stream has settled', () => {
    const flapping = after([{ type: 'failed' }, { type: 'retry-due' }, { type: 'opened' }], open);
    expect(flapping).toMatchObject({ phase: 'open', attempt: 1 });
    expect(streamReducer(flapping, { type: 'failed' }, one).actions[1]).toEqual({ type: 'schedule-retry', delayMs: 2000 });
    expect(after([{ type: 'settled' }], flapping).attempt).toBe(0);
  });

  it('closes everything in the background and reopens in the foreground', () => {
    const hidden = streamReducer(open, { type: 'background' }, one);
    expect(hidden.state).toMatchObject({ phase: 'idle', foreground: false, token: 't1' });
    expect(types(hidden.actions)).toEqual(['disconnect', 'cancel-retry', 'stop-polling']);

    // a retry timer that fires late, or a late stream event, changes nothing while hidden
    expect(streamReducer(hidden.state, { type: 'retry-due' }, one).actions).toEqual([]);
    expect(streamReducer(hidden.state, { type: 'failed' }, one).actions).toEqual([]);

    const back = streamReducer(hidden.state, { type: 'foreground' }, one);
    expect(back.state).toMatchObject({ phase: 'connecting', foreground: true });
    expect(types(back.actions)).toEqual(['connect', 'start-polling']);
    expect(streamReducer(back.state, { type: 'foreground' }, one).actions).toEqual([]);
  });

  it('cancels a pending retry when the app goes to the background', () => {
    const waiting = after([{ type: 'failed' }], open);
    expect(types(streamReducer(waiting, { type: 'background' }, one).actions)).toContain('cancel-retry');
  });

  it('a session that appears in the background only registers push; the stream waits for the foreground', () => {
    const step = streamReducer(initialStreamState(false), signedIn, one);
    expect(step.state.phase).toBe('idle');
    expect(step.actions).toEqual([{ type: 'register-push', role: 'buyer' }]);
    expect(types(streamReducer(step.state, { type: 'foreground' }, one).actions)).toEqual(['connect', 'start-polling']);
  });

  it('revoke → probe; a healthy session reconnects after a backoff with the CURRENT token', () => {
    const revoked = streamReducer(open, { type: 'revoked' }, one);
    expect(revoked.state.phase).toBe('probing');
    expect(revoked.actions).toEqual([{ type: 'disconnect' }, { type: 'probe', role: 'buyer' }, { type: 'start-polling', role: 'buyer' }]);

    const ok = streamReducer(revoked.state, { type: 'probe-ok' }, one);
    expect(ok.state.phase).toBe('waiting');
    expect(ok.actions[0]).toEqual({ type: 'schedule-retry', delayMs: 1000 });
    expect(streamReducer(ok.state, { type: 'retry-due' }, one).actions).toEqual([{ type: 'connect', role: 'buyer', token: 't1' }]);
  });

  it('revoke → probe 401 → idle without a token (the API client signs the role out)', () => {
    const step = runStream(open, [{ type: 'revoked' }, { type: 'probe-unauthorized' }], one);
    expect(step.state).toMatchObject({ phase: 'idle', token: null });
    // the sign-out the client performs is then reported as a session without a token: nothing left to do
    expect(streamReducer(step.state, { type: 'session', role: 'buyer', token: null }, one).actions).toEqual([]);
  });

  it('a probe that cannot reach the server retries later', () => {
    const step = runStream(open, [{ type: 'revoked' }, { type: 'probe-failed' }], one);
    expect(step.state.phase).toBe('waiting');
    expect(types(step.actions)).toContain('schedule-retry');
  });

  it('a 401 while connecting is probed instead of retried blindly', () => {
    const step = streamReducer(after([signedIn]), { type: 'failed', status: 401 }, one);
    expect(step.state.phase).toBe('probing');
    expect(types(step.actions)).toEqual(['disconnect', 'probe', 'start-polling']);
  });

  it('a new token for the role tears the old stream down, reconnects and registers push again', () => {
    const step = streamReducer(open, { type: 'session', role: 'buyer', token: 't2' }, one);
    expect(step.state).toMatchObject({ phase: 'connecting', token: 't2', attempt: 0 });
    expect(step.actions).toEqual([
      { type: 'disconnect' },
      { type: 'cancel-retry' },
      { type: 'stop-polling' },
      { type: 'register-push', role: 'buyer' },
      { type: 'connect', role: 'buyer', token: 't2' },
      { type: 'start-polling', role: 'buyer' },
    ]);
  });

  it('switching mode moves the single stream to the other role', () => {
    const step = streamReducer(open, { type: 'session', role: 'seller', token: 's1' }, one);
    expect(step.state).toMatchObject({ phase: 'connecting', role: 'seller', token: 's1' });
    expect(step.actions).toContainEqual({ type: 'connect', role: 'seller', token: 's1' });
    expect(step.actions[0]).toEqual({ type: 'disconnect' });
  });

  it('signing out stops everything', () => {
    const step = streamReducer(open, { type: 'session', role: 'buyer', token: null }, one);
    expect(step.state).toMatchObject({ phase: 'idle', token: null });
    expect(types(step.actions)).toEqual(['disconnect', 'cancel-retry', 'stop-polling']);
  });

  it('ignores stream events that arrive in the wrong phase', () => {
    const idle = initialStreamState();
    for (const event of [{ type: 'opened' }, { type: 'failed' }, { type: 'revoked' }, { type: 'probe-ok' }, { type: 'retry-due' }, { type: 'settled' }] as StreamEvent[]) {
      expect(streamReducer(idle, event, one)).toEqual({ state: idle, actions: [] });
    }
    expect(streamReducer(open, { type: 'opened' }, one).actions).toEqual([]);
    expect(streamReducer(open, { type: 'probe-ok' }, one).actions).toEqual([]);
  });
});
