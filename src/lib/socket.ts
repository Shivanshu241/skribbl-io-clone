import { io, type Socket } from 'socket.io-client';
import type { AvatarConfig } from '../shared/types';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io({
      path: '/socket.io/',
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 4000,
      timeout: 10000,
    });
  }
  return socketInstance;
}

const SESSION_KEY = 'inkguess_active_session';
const PROFILE_KEY = 'inkguess_player_profile';
const MUTE_KEY = 'inkguess_muted';

export interface SavedSession {
  code: string;
  playerId: string;
  sessionToken: string;
}

export interface SavedProfile {
  name: string;
  avatarColor: string;
  avatar?: AvatarConfig;
  language?: string;
}

export function saveSession(session: SavedSession): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function loadSession(): SavedSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSession>;
    if (
      typeof parsed.code === 'string' &&
      typeof parsed.playerId === 'string' &&
      typeof parsed.sessionToken === 'string'
    ) {
      return {
        code: parsed.code,
        playerId: parsed.playerId,
        sessionToken: parsed.sessionToken,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function saveProfile(profile: SavedProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore
  }
}

export function loadProfile(): SavedProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedProfile>;
    if (typeof parsed.name === 'string' && typeof parsed.avatarColor === 'string') {
      return {
        name: parsed.name,
        avatarColor: parsed.avatarColor,
        avatar: parsed.avatar,
        language: parsed.language,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore
  }
}
