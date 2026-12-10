import { useLiveQuery } from 'dexie-react-hooks';
import { useSyncExternalStore } from 'react';
import { getSyncState, subscribeSync } from './controller';
import { pendingCount } from './engine';

export function useSync() {
  const state = useSyncExternalStore(subscribeSync, getSyncState, getSyncState);
  const pending = useLiveQuery(() => pendingCount(), [], 0) ?? 0;
  return { ...state, pending };
}
