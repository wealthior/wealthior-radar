import { type Dispatch, useEffect, useReducer } from 'react';
import type { TimeWindow } from '../domain/metrics';
import {
  fromFragment,
  type RadarAction,
  type RadarState,
  radarReducer,
  toFragment,
} from './radarState';

/** The reducer, kept in step with the URL fragment in both directions. */
export function useRadarState(defaultWindow: TimeWindow): [RadarState, Dispatch<RadarAction>] {
  const [state, dispatch] = useReducer(radarReducer, undefined, () =>
    fromFragment(location.hash, defaultWindow),
  );

  useEffect(() => {
    const fragment = toFragment(state, defaultWindow);
    if (fragment === location.hash.replace(/^#/, '')) return;
    history.replaceState(null, '', fragment ? `#${fragment}` : location.pathname + location.search);
  }, [state, defaultWindow]);

  useEffect(() => {
    // Fires when the visitor edits the address or follows a link within the page.
    const restore = () =>
      dispatch({ type: 'restore', state: fromFragment(location.hash, defaultWindow) });
    window.addEventListener('hashchange', restore);
    return () => window.removeEventListener('hashchange', restore);
  }, [defaultWindow]);

  return [state, dispatch];
}
