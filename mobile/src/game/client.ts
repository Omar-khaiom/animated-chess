import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { RoomCredentials } from './types';

const API_BASE_STORAGE_KEY = 'orbit-chess-api-base';

declare global {
  interface Window {
    orbitChessDesktop?: {
      apiBase: string;
    };
  }
}

const desktopApiBase =
  typeof window !== 'undefined' ? window.orbitChessDesktop?.apiBase : undefined;

export function getDefaultApiBase(): string {
  return (
    process.env.EXPO_PUBLIC_API_URL ??
    desktopApiBase ??
    (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000')
  ).replace(/\/+$/, '');
}

export function hasFixedApiBase(): boolean {
  return Boolean(process.env.EXPO_PUBLIC_API_URL || desktopApiBase);
}

export function normalizeApiBase(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('Enter a server address like http://192.168.1.25:8000.');
  }

  if (
    !['http:', 'https:'].includes(url.protocol) ||
    !url.hostname ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('Use an HTTP or HTTPS server address without a path.');
  }

  return url.origin;
}

export async function loadApiBase(): Promise<string> {
  const fixedApiBase = process.env.EXPO_PUBLIC_API_URL ?? desktopApiBase;
  if (fixedApiBase) return normalizeApiBase(fixedApiBase);
  const saved = await AsyncStorage.getItem(API_BASE_STORAGE_KEY);
  return normalizeApiBase(saved ?? getDefaultApiBase());
}

export async function saveApiBase(value: string): Promise<string> {
  const apiBase = normalizeApiBase(value);
  await AsyncStorage.setItem(API_BASE_STORAGE_KEY, apiBase);
  return apiBase;
}

async function requestRoom(apiBase: string, path: string): Promise<RoomCredentials> {
  let response: Response;
  try {
    response = await fetch(`${normalizeApiBase(apiBase)}${path}`, { method: 'POST' });
  } catch {
    throw new Error('Can’t reach the chess server. Check that it is running and reachable on this network.');
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof body.detail === 'string' ? body.detail : 'Could not open that room.');
  }
  return body as RoomCredentials;
}

export function createRoom(apiBase: string): Promise<RoomCredentials> {
  return requestRoom(apiBase, '/rooms');
}

export function joinRoom(apiBase: string, code: string): Promise<RoomCredentials> {
  return requestRoom(apiBase, `/rooms/${encodeURIComponent(code)}/join`);
}

export function roomSocketUrl(apiBase: string, credentials: RoomCredentials): string {
  const websocketBase = normalizeApiBase(apiBase).replace(/^http/, 'ws');
  return `${websocketBase}/ws/${credentials.code}/${credentials.player_id}`;
}
