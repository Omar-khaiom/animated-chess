export type Color = 'white' | 'black';

export type RoomCredentials = {
  code: string;
  player_id: string;
  color: Color;
};

export type LastMove = {
  from: string;
  to: string;
  san: string;
};

export type GameState = {
  fen: string;
  move_number: number;
  turn: Color;
  phase: 'waiting' | 'playing' | 'finished';
  winner: Color | 'draw' | null;
  reason: string | null;
  in_check: boolean;
  last_move: LastMove | null;
  players: Record<Color, boolean>;
  connected: Record<Color, boolean>;
};
