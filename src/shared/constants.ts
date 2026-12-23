export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;

export const ROOM_LIMITS = {
  MIN_PLAYERS: 2,
  MAX_PLAYERS: 20,
  MIN_ROUNDS: 2,
  MAX_ROUNDS: 10,
  MIN_DRAW_TIME: 15,
  MAX_DRAW_TIME: 240,
  MIN_WORD_CHOICES: 1,
  MAX_WORD_CHOICES: 5,
  MAX_NAME_LENGTH: 20,
  MIN_NAME_LENGTH: 2,
  MAX_CHAT_LENGTH: 160,
  MAX_CUSTOM_WORDS_CHARS: 4000,
  WORD_SELECT_SECONDS: 15,
  ROUND_END_SECONDS: 5,
  RECONNECT_GRACE_MS: 60_000,
  MAX_STROKES_PER_TURN: 600,
  MAX_POINTS_PER_STROKE: 2_500,
  MAX_ROOMS: 200,
  MAX_JOIN_ATTEMPTS_PER_10S: 15,
  MAX_DRAW_POINTS_PER_SECOND: 60,
  MAX_DRAW_ACTIONS_PER_SECOND: 15,
  MAX_CHAT_MESSAGES_PER_10S: 12,
  MAX_SPECTATORS_PER_ROOM: 20,
  MAX_REPORTS_PER_ROOM: 50,
  MAX_REPORT_DETAILS_LENGTH: 160,
  MAX_REPLAY_ACTIONS: 600,
} as const;

export const LANGUAGES = [
  'English',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Italian',
  'Hindi',
] as const;

export type GameLanguage = (typeof LANGUAGES)[number];

export const WORD_CATEGORIES = [
  'All',
  'Objects',
  'Animals',
  'Food & Drink',
  'Nature & Space',
  'People & Fun',
] as const;

export type WordCategory = (typeof WORD_CATEGORIES)[number];

export const GAME_MODES = ['Normal', 'Hidden', 'Combination'] as const;

export type GameMode = (typeof GAME_MODES)[number];

export const REPORT_REASONS = [
  'inappropriate_drawing',
  'offensive_chat',
  'cheating',
  'spam',
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const DEFAULT_ROOM_SETTINGS = {
  maxPlayers: 8,
  rounds: 3,
  drawTime: 80,
  wordChoices: 3,
  isPublic: true,
  language: 'English' as GameLanguage,
  wordCategory: 'All' as WordCategory,
  gameMode: 'Normal' as GameMode,
  customWords: '',
  useCustomWordsOnly: false,
};

export const AVATAR_COLORS = [
  '#EF4444', // Red
  '#F97316', // Orange
  '#F59E0B', // Amber
  '#EAB308', // Yellow
  '#84CC16', // Lime
  '#22C55E', // Green
  '#14B8A6', // Teal
  '#06B6D4', // Cyan
  '#3B82F6', // Blue
  '#6366F1', // Indigo
  '#8B5CF6', // Violet
  '#EC4899', // Pink
  '#F472B6', // Rose
  '#A16207', // Brown
  '#64748B', // Slate
] as const;

export const AVATAR_EYES_COUNT = 8;
export const AVATAR_MOUTHS_COUNT = 8;

// Classic skribbl.io 2-row 22-swatch palette
export const PALETTE_COLORS = [
  // Row 1 (light / bright)
  '#FFFFFF',
  '#C1C1C1',
  '#EF130B',
  '#FF7100',
  '#FFE400',
  '#00CC00',
  '#00B2FF',
  '#231FD3',
  '#A300BA',
  '#D37CAA',
  '#A0522D',
  // Row 2 (dark / rich)
  '#000000',
  '#4C4C4C',
  '#740B07',
  '#C23800',
  '#E8A200',
  '#005510',
  '#00569E',
  '#0E0865',
  '#550069',
  '#A75574',
  '#63300D',
] as const;

export const BRUSH_SIZES = [
  { id: 'xs', label: 'Thin', px: 4 },
  { id: 'sm', label: 'Small', px: 9 },
  { id: 'md', label: 'Medium', px: 16 },
  { id: 'lg', label: 'Large', px: 28 },
] as const;

export const SOCKET_EVENTS = {
  // Client -> Server
  ROOM_CREATE: 'room:create',
  ROOM_JOIN: 'room:join',
  ROOM_QUICK_PLAY: 'room:quick-play',
  ROOM_REJOIN: 'room:rejoin',
  ROOM_LEAVE: 'room:leave',
  ROOM_UPDATE_SETTINGS: 'room:update-settings',
  ROOM_TOGGLE_READY: 'room:toggle-ready',
  ROOM_KICK_PLAYER: 'room:kick-player',
  ROOMS_LIST: 'rooms:list',

  GAME_START: 'game:start',
  GAME_SELECT_WORD: 'game:select-word',
  GAME_PLAY_AGAIN: 'game:play-again',

  DRAW_STROKE_START: 'draw:stroke-start',
  DRAW_STROKE_POINT: 'draw:stroke-point',
  DRAW_STROKE_END: 'draw:stroke-end',
  DRAW_FILL: 'draw:fill',
  DRAW_UNDO: 'draw:undo',
  DRAW_CLEAR: 'draw:clear',
  DRAW_REPLAY_REQUEST: 'draw:replay-request',

  CHAT_SEND: 'chat:send',

  MOD_VOTE_KICK: 'moderation:vote-kick',
  MOD_REPORT: 'moderation:report',
  MOD_TOGGLE_MUTE: 'moderation:toggle-mute',

  // Server -> Client
  ROOM_STATE: 'room:state',
  ROOMS_UPDATED: 'rooms:updated',
  ROOM_KICKED: 'room:kicked',
  ROOM_ERROR: 'room:error',

  GAME_WORD_CHOICES: 'game:word-choices',
  GAME_SECRET_WORD: 'game:secret-word',
  GAME_TIMER: 'game:timer',
  GAME_HINT: 'game:hint',
  GAME_TURN_END: 'game:turn-end',
  GAME_OVER: 'game:over',

  DRAW_SYNC: 'draw:sync',
  DRAW_STROKE_STARTED: 'draw:stroke-started',
  DRAW_STROKE_POINTS: 'draw:stroke-points',
  DRAW_STROKE_ENDED: 'draw:stroke-ended',
  DRAW_FILLED: 'draw:filled',
  DRAW_UNDONE: 'draw:undone',
  DRAW_CLEARED: 'draw:cleared',

  CHAT_MESSAGE: 'chat:message',
  GUESS_FEEDBACK: 'guess:feedback',
} as const;
