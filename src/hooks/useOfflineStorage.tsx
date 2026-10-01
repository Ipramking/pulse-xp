import { useState, useEffect, useCallback } from 'react';

const DB_NAME = 'pulse-offline-db';
const DB_VERSION = 1;
const WORKOUT_STORE = 'workouts';
const PENDING_SYNC_STORE = 'pending-sync';

interface CachedWorkout {
  id: string;
  data: unknown;
  cachedAt: number;
}

interface PendingSync {
  id: string;
  type: 'workout_complete';
  data: unknown;
  createdAt: number;
}

const openDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      
      if (!db.objectStoreNames.contains(WORKOUT_STORE)) {
        db.createObjectStore(WORKOUT_STORE, { keyPath: 'id' });
      }
      
      if (!db.objectStoreNames.contains(PENDING_SYNC_STORE)) {
        db.createObjectStore(PENDING_SYNC_STORE, { keyPath: 'id' });
      }
    };
  });
};

export const useOfflineStorage = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    openDB().then(() => setIsReady(true)).catch(console.error);
  }, []);

  const cacheWorkout = useCallback(async (workout: { id: string } & Record<string, unknown>) => {
    try {
      const db = await openDB();
      const tx = db.transaction(WORKOUT_STORE, 'readwrite');
      const store = tx.objectStore(WORKOUT_STORE);
      
      const cachedWorkout: CachedWorkout = {
        id: workout.id,
        data: workout,
        cachedAt: Date.now(),
      };
      
      store.put(cachedWorkout);
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      
      return true;
    } catch (error) {
      console.error('Failed to cache workout:', error);
      return false;
    }
  }, []);

  const getCachedWorkout = useCallback(async (id: string): Promise<unknown | null> => {
    try {
      const db = await openDB();
      const tx = db.transaction(WORKOUT_STORE, 'readonly');
      const store = tx.objectStore(WORKOUT_STORE);
      
      return new Promise((resolve, reject) => {
        const request = store.get(id);
        request.onsuccess = () => resolve(request.result?.data || null);
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.error('Failed to get cached workout:', error);
      return null;
    }
  }, []);

  const getAllCachedWorkouts = useCallback(async (): Promise<unknown[]> => {
    try {
      const db = await openDB();
      const tx = db.transaction(WORKOUT_STORE, 'readonly');
      const store = tx.objectStore(WORKOUT_STORE);
      
      return new Promise((resolve, reject) => {
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result.map(r => r.data));
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.error('Failed to get all cached workouts:', error);
      return [];
    }
  }, []);

  const addPendingSync = useCallback(async (type: 'workout_complete', data: unknown) => {
    try {
      const db = await openDB();
      const tx = db.transaction(PENDING_SYNC_STORE, 'readwrite');
      const store = tx.objectStore(PENDING_SYNC_STORE);
      
      const pending: PendingSync = {
        id: `${type}-${Date.now()}`,
        type,
        data,
        createdAt: Date.now(),
      };
      
      store.put(pending);
      return true;
    } catch (error) {
      console.error('Failed to add pending sync:', error);
      return false;
    }
  }, []);

  const getPendingSyncs = useCallback(async (): Promise<PendingSync[]> => {
    try {
      const db = await openDB();
      const tx = db.transaction(PENDING_SYNC_STORE, 'readonly');
      const store = tx.objectStore(PENDING_SYNC_STORE);
      
      return new Promise((resolve, reject) => {
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.error('Failed to get pending syncs:', error);
      return [];
    }
  }, []);

  const clearPendingSync = useCallback(async (id: string) => {
    try {
      const db = await openDB();
      const tx = db.transaction(PENDING_SYNC_STORE, 'readwrite');
      const store = tx.objectStore(PENDING_SYNC_STORE);
      store.delete(id);
      return true;
    } catch (error) {
      console.error('Failed to clear pending sync:', error);
      return false;
    }
  }, []);

  return {
    isReady,
    cacheWorkout,
    getCachedWorkout,
    getAllCachedWorkouts,
    addPendingSync,
    getPendingSyncs,
    clearPendingSync,
  };
};
