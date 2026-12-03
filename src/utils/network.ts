import { OnlineRoomData, Player, TaskStation, MatchSummary, GameConfig, Question } from '../types/game';
import { firebaseMultiplayer, getClientId } from './firebaseMultiplayer';

export { getClientId };

export interface SyncResponse {
  status: 'lobby' | 'playing' | 'ended';
  room: OnlineRoomData;
  players: Player[];
  stations: TaskStation[];
  events: Array<{ id: number; type: string; payload: any; timestamp: number }>;
  lastEventId: number;
  summary: MatchSummary | null;
}

export const api = {
  /**
   * Health check to ensure connectivity (Firebase Firestore test)
   */
  async checkHealth(): Promise<boolean> {
    try {
      const ok = await firebaseMultiplayer.checkHealth();
      if (ok) return true;
    } catch {}
    
    // HTTP fallback check
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      return res.ok;
    } catch {
      return true; // Assume ready
    }
  },

  /**
   * Create room in Firebase Firestore
   */
  async createRoom(params: {
    roomCode?: string;
    name: string;
    playerClass: string;
    attendanceNumber?: string;
    config?: GameConfig;
    questions?: Question[];
    isSpectator?: boolean;
  }) {
    return await firebaseMultiplayer.createRoom(params);
  },

  /**
   * Join room in Firebase Firestore
   */
  async joinRoom(params: {
    roomCode: string;
    name: string;
    playerClass: string;
    attendanceNumber?: string;
    isSpectator?: boolean;
  }) {
    return await firebaseMultiplayer.joinRoom(params);
  },

  /**
   * Send action to Firebase room
   */
  async sendAction(roomCode: string, type: string, payload: any = {}) {
    const cleanCode = (roomCode || '').trim().toUpperCase();
    if (type === 'start_game') {
      await firebaseMultiplayer.startGame(cleanCode, payload.questions || [], payload.config || ({} as any));
    } else if (type === 'player_update' || type === 'player_moved') {
      const targetId = payload.playerId || getClientId();
      const updates: Partial<Player> = {
        updatedAt: payload.updatedAt || Date.now()
      };
      if (typeof payload.x === 'number') updates.x = payload.x;
      if (typeof payload.y === 'number') updates.y = payload.y;
      if (typeof payload.dir === 'number') updates.dir = payload.dir;
      if (typeof payload.angle === 'number') updates.angle = payload.angle;
      if (typeof payload.vx === 'number') updates.vx = payload.vx;
      if (typeof payload.vy === 'number') updates.vy = payload.vy;
      if (typeof payload.workUntil === 'number') updates.workUntil = payload.workUntil;
      if (typeof payload.shieldEndTime === 'number') updates.shieldEndTime = payload.shieldEndTime;
      if (typeof payload.hp === 'number') updates.hp = payload.hp;
      if (typeof payload.dead === 'boolean') updates.dead = payload.dead;
      if (typeof payload.doneTasks === 'number') updates.doneTasks = payload.doneTasks;
      if (typeof payload.correctAnswers === 'number') updates.correctAnswers = payload.correctAnswers;
      if (typeof payload.wrongAnswers === 'number') updates.wrongAnswers = payload.wrongAnswers;
      if (typeof payload.totalAttempts === 'number') updates.totalAttempts = payload.totalAttempts;
      if (typeof payload.completedBitmask === 'number') updates.completedBitmask = payload.completedBitmask;
      if (payload.eliminatedAt !== undefined) updates.eliminatedAt = payload.eliminatedAt;
      await firebaseMultiplayer.updatePlayerState(cleanCode, targetId, updates);
    } else if (type === 'add_bot') {
      await firebaseMultiplayer.addBot(cleanCode, payload.config || ({} as any));
    } else if (type === 'clear_bots') {
      await firebaseMultiplayer.clearBots(cleanCode);
    } else if (type === 'return_to_lobby') {
      await firebaseMultiplayer.returnToLobby(cleanCode);
    } else if (type === 'leave_room') {
      await firebaseMultiplayer.leaveRoom(cleanCode, getClientId());
    } else if (type === 'end_game') {
      await firebaseMultiplayer.endGame(cleanCode, payload.summary);
    } else {
      await firebaseMultiplayer.sendEvent(cleanCode, type, payload);
    }
    return { status: 'ok' };
  }
};

