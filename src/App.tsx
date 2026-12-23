import { useCallback, useEffect, useRef, useState } from 'react';
import { AVATAR_COLORS, SOCKET_EVENTS, type ReportReason } from './shared/constants';
import type {
  AckResult,
  AvatarConfig,
  CanvasAction,
  ChatMessage,
  FillAction,
  JoinSuccessPayload,
  NormalizedPoint,
  PublicRoomListing,
  RoomSettings,
  RoomStateView,
  StrokeAction,
  TurnReplayPayload,
  TurnSummary,
} from './shared/types';
import {
  clearSession,
  getSocket,
  loadMuted,
  loadProfile,
  loadSession,
  saveMuted,
  saveProfile,
  saveSession,
} from './lib/socket';
import {
  playCloseGuessSound,
  playCorrectGuessSound,
  playGameOverSound,
  playRoundEndSound,
  playTickSound,
  playWordPickSound,
  setSoundMuted,
} from './lib/sound';
import { HomePage } from './components/HomePage';
import { Lobby } from './components/Lobby';
import { GameLayout } from './components/GameLayout';
import { DrawingReplayModal } from './components/DrawingReplayModal';
import type { DrawingCanvasHandle } from './components/DrawingCanvas';

export default function App() {
  const initialProfile = loadProfile();
  const initialAvatar: AvatarConfig = initialProfile?.avatar ?? {
    color: initialProfile?.avatarColor || AVATAR_COLORS[8],
    eyes: 0,
    mouth: 0,
  };
  const initialJoinCode =
    typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('room') || '')
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 8)
      : '';

  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomListing[]>([]);

  const [room, setRoom] = useState<RoomStateView | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [secretWord, setSecretWord] = useState<string | null>(null);
  const [wordChoices, setWordChoices] = useState<string[]>([]);
  const [isSpectator, setIsSpectator] = useState(false);
  const [mutedPlayerIds, setMutedPlayerIds] = useState<string[]>([]);
  const [replayData, setReplayData] = useState<TurnReplayPayload | null>(null);
  const [muted, setMuted] = useState<boolean>(() => {
    const m = loadMuted();
    setSoundMuted(m);
    return m;
  });

  const canvasRef = useRef<DrawingCanvasHandle | null>(null);
  const pendingCanvasSyncRef = useRef<CanvasAction[] | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const playerIdRef = useRef<string | null>(null);
  const roomPhaseRef = useRef<RoomStateView['phase'] | null>(null);
  const selectionPendingRef = useRef(false);

  useEffect(() => {
    playerIdRef.current = playerId;
  }, [playerId]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const syncUrlRoomCode = useCallback((code: string | null) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (code) url.searchParams.set('room', code);
    else url.searchParams.delete('room');
    window.history.replaceState({}, '', url.pathname + url.search);
  }, []);

  useEffect(() => {
    if (room && room.phase !== 'LOBBY' && pendingCanvasSyncRef.current && canvasRef.current) {
      canvasRef.current.applySync(pendingCanvasSyncRef.current);
      pendingCanvasSyncRef.current = null;
    }
  }, [room]);

  const applyJoinSuccess = useCallback(
    (data: JoinSuccessPayload) => {
      setPlayerId(data.playerId);
      setRoom(data.state);
      roomPhaseRef.current = data.state.phase;
      selectionPendingRef.current = false;
      setSecretWord(data.secretWord ?? null);
      setWordChoices(data.wordChoices ?? []);
      setIsSpectator(Boolean(data.isSpectator));
      setMutedPlayerIds(data.mutedPlayerIds ?? []);
      setReplayData(null);
      setError(null);
      saveSession({
        code: data.code,
        playerId: data.playerId,
        sessionToken: data.sessionToken,
      });
      syncUrlRoomCode(data.code);

      if (data.canvasActions && data.canvasActions.length > 0) {
        if (canvasRef.current) {
          canvasRef.current.applySync(data.canvasActions);
        } else {
          pendingCanvasSyncRef.current = data.canvasActions;
        }
      }
    },
    [syncUrlRoomCode]
  );

  useEffect(() => {
    const socket = getSocket();

    const tryRejoin = () => {
      const saved = loadSession();
      if (!saved) return;
      socket.emit(
        SOCKET_EVENTS.ROOM_REJOIN,
        { code: saved.code, sessionToken: saved.sessionToken },
        (res: AckResult<JoinSuccessPayload>) => {
          if (res?.ok && res.data) {
            applyJoinSuccess(res.data);
          } else {
            clearSession();
          }
        }
      );
    };

    const onConnect = () => {
      setConnected(true);
      socket.emit(SOCKET_EVENTS.ROOMS_LIST, (rooms: PublicRoomListing[]) => {
        if (Array.isArray(rooms)) setPublicRooms(rooms);
      });
      tryRejoin();
    };

    const onDisconnect = () => setConnected(false);

    const onRoomsUpdated = (rooms: PublicRoomListing[]) => {
      if (Array.isArray(rooms)) setPublicRooms(rooms);
    };

    const onRoomState = (nextState: RoomStateView) => {
      if (roomPhaseRef.current !== nextState.phase) {
        roomPhaseRef.current = nextState.phase;
        selectionPendingRef.current = false;
        if (nextState.phase === 'WORD_SELECTION' || nextState.phase === 'LOBBY') {
          setSecretWord(null);
          setWordChoices([]);
          setReplayData(null);
        } else if (nextState.phase === 'DRAWING') {
          setReplayData(null);
        }
      }
      setRoom(nextState);
    };

    const onRoomKicked = (payload: { reason?: string }) => {
      clearSession();
      syncUrlRoomCode(null);
      pendingCanvasSyncRef.current = null;
      setRoom(null);
      setPlayerId(null);
      roomPhaseRef.current = null;
      selectionPendingRef.current = false;
      setSecretWord(null);
      setWordChoices([]);
      setIsSpectator(false);
      setMutedPlayerIds([]);
      setReplayData(null);
      showToast(payload?.reason || 'You were removed from the room.');
    };

    const onWordChoices = (payload: { choices: string[] }) => {
      if (roomPhaseRef.current !== 'WORD_SELECTION' || !Array.isArray(payload?.choices)) return;
      setWordChoices(payload.choices);
      setSecretWord(null);
    };

    const onSecretWord = (payload: { word: string }) => {
      setSecretWord(payload.word);
      setWordChoices([]);
      playWordPickSound();
    };

    const onTimer = (payload: {
      timer: number;
      phaseDuration: number;
      phase: RoomStateView['phase'];
    }) => {
      setRoom((prev) => {
        if (!prev) return prev;
        if (payload.phase === 'DRAWING' && payload.timer <= 10 && payload.timer > 0) {
          playTickSound(payload.timer <= 3);
        }
        return {
          ...prev,
          timer: payload.timer,
          phaseDuration: payload.phaseDuration,
        };
      });
    };

    const onHint = (payload: { wordHint: string }) => {
      setRoom((prev) => (prev ? { ...prev, wordHint: payload.wordHint } : prev));
    };

    const onTurnEnd = (summary: TurnSummary) => {
      setWordChoices([]);
      playRoundEndSound();
      setRoom((prev) => (prev ? { ...prev, lastTurnSummary: summary } : prev));
    };

    const onGameOver = () => {
      setSecretWord(null);
      setWordChoices([]);
      playGameOverSound();
    };

    const onChatMessage = (message: ChatMessage) => {
      setRoom((prev) => {
        if (!prev) return prev;
        if (prev.messages.some((m) => m.id === message.id)) return prev;
        return { ...prev, messages: [...prev.messages, message].slice(-120) };
      });
      if (message.kind === 'guess_correct' && message.senderId !== playerIdRef.current) {
        playCorrectGuessSound(false);
      }
    };

    const onGuessFeedback = (payload: {
      status: 'correct' | 'close';
      word?: string;
      pointsEarned?: number;
    }) => {
      if (payload.status === 'correct') {
        if (payload.word) setSecretWord(payload.word);
        playCorrectGuessSound(true);
        if (payload.pointsEarned) showToast(`Correct! +${payload.pointsEarned} points`);
      } else if (payload.status === 'close') {
        playCloseGuessSound();
      }
    };

    const onDrawSync = (payload: { actions: CanvasAction[] }) => {
      if (canvasRef.current) canvasRef.current.applySync(payload.actions || []);
      else pendingCanvasSyncRef.current = payload.actions || [];
    };

    const onDrawStrokeStarted = (stroke: StrokeAction) => {
      canvasRef.current?.applyRemoteStrokeStart(stroke);
    };

    const onDrawStrokePoints = (payload: { id: string; points: NormalizedPoint[] }) => {
      canvasRef.current?.applyRemoteStrokePoints(payload.id, payload.points);
    };

    const onDrawStrokeEnded = (payload: { id: string }) => {
      canvasRef.current?.applyRemoteStrokeEnd(payload.id);
    };

    const onDrawFilled = (action: FillAction) => {
      canvasRef.current?.applyRemoteFill(action);
    };

    const onDrawCleared = () => {
      pendingCanvasSyncRef.current = null;
      canvasRef.current?.resetCanvas();
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on(SOCKET_EVENTS.ROOMS_UPDATED, onRoomsUpdated);
    socket.on(SOCKET_EVENTS.ROOM_STATE, onRoomState);
    socket.on(SOCKET_EVENTS.ROOM_KICKED, onRoomKicked);
    socket.on(SOCKET_EVENTS.GAME_WORD_CHOICES, onWordChoices);
    socket.on(SOCKET_EVENTS.GAME_SECRET_WORD, onSecretWord);
    socket.on(SOCKET_EVENTS.GAME_TIMER, onTimer);
    socket.on(SOCKET_EVENTS.GAME_HINT, onHint);
    socket.on(SOCKET_EVENTS.GAME_TURN_END, onTurnEnd);
    socket.on(SOCKET_EVENTS.GAME_OVER, onGameOver);
    socket.on(SOCKET_EVENTS.CHAT_MESSAGE, onChatMessage);
    socket.on(SOCKET_EVENTS.GUESS_FEEDBACK, onGuessFeedback);
    socket.on(SOCKET_EVENTS.DRAW_SYNC, onDrawSync);
    socket.on(SOCKET_EVENTS.DRAW_STROKE_STARTED, onDrawStrokeStarted);
    socket.on(SOCKET_EVENTS.DRAW_STROKE_POINTS, onDrawStrokePoints);
    socket.on(SOCKET_EVENTS.DRAW_STROKE_ENDED, onDrawStrokeEnded);
    socket.on(SOCKET_EVENTS.DRAW_FILLED, onDrawFilled);
    socket.on(SOCKET_EVENTS.DRAW_CLEARED, onDrawCleared);

    if (socket.connected) onConnect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off(SOCKET_EVENTS.ROOMS_UPDATED, onRoomsUpdated);
      socket.off(SOCKET_EVENTS.ROOM_STATE, onRoomState);
      socket.off(SOCKET_EVENTS.ROOM_KICKED, onRoomKicked);
      socket.off(SOCKET_EVENTS.GAME_WORD_CHOICES, onWordChoices);
      socket.off(SOCKET_EVENTS.GAME_SECRET_WORD, onSecretWord);
      socket.off(SOCKET_EVENTS.GAME_TIMER, onTimer);
      socket.off(SOCKET_EVENTS.GAME_HINT, onHint);
      socket.off(SOCKET_EVENTS.GAME_TURN_END, onTurnEnd);
      socket.off(SOCKET_EVENTS.GAME_OVER, onGameOver);
      socket.off(SOCKET_EVENTS.CHAT_MESSAGE, onChatMessage);
      socket.off(SOCKET_EVENTS.GUESS_FEEDBACK, onGuessFeedback);
      socket.off(SOCKET_EVENTS.DRAW_SYNC, onDrawSync);
      socket.off(SOCKET_EVENTS.DRAW_STROKE_STARTED, onDrawStrokeStarted);
      socket.off(SOCKET_EVENTS.DRAW_STROKE_POINTS, onDrawStrokePoints);
      socket.off(SOCKET_EVENTS.DRAW_STROKE_ENDED, onDrawStrokeEnded);
      socket.off(SOCKET_EVENTS.DRAW_FILLED, onDrawFilled);
      socket.off(SOCKET_EVENTS.DRAW_CLEARED, onDrawCleared);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [applyJoinSuccess, showToast, syncUrlRoomCode]);

  const handleQuickPlay = (name: string, avatar: AvatarConfig, language: string) => {
    setBusy(true);
    setError(null);
    saveProfile({ name, avatarColor: avatar.color, avatar, language });

    getSocket().emit(
      SOCKET_EVENTS.ROOM_QUICK_PLAY,
      { name, avatarColor: avatar.color, avatar, language },
      (res: AckResult<JoinSuccessPayload>) => {
        setBusy(false);
        if (res?.ok && res.data) applyJoinSuccess(res.data);
        else setError(res?.error || 'Could not join a game. Please try again.');
      }
    );
  };

  const handleCreatePrivateRoom = (
    name: string,
    avatar: AvatarConfig,
    settings: RoomSettings
  ) => {
    setBusy(true);
    setError(null);
    saveProfile({ name, avatarColor: avatar.color, avatar, language: settings.language });

    getSocket().emit(
      SOCKET_EVENTS.ROOM_CREATE,
      { name, avatarColor: avatar.color, avatar, settings },
      (res: AckResult<JoinSuccessPayload>) => {
        setBusy(false);
        if (res?.ok && res.data) applyJoinSuccess(res.data);
        else setError(res?.error || 'Could not create private room.');
      }
    );
  };

  const handleJoinRoom = (
    code: string,
    name: string,
    avatar: AvatarConfig,
    asSpectator = false
  ) => {
    setBusy(true);
    setError(null);
    saveProfile({ name, avatarColor: avatar.color, avatar });

    getSocket().emit(
      SOCKET_EVENTS.ROOM_JOIN,
      { code, name, avatarColor: avatar.color, avatar, asSpectator },
      (res: AckResult<JoinSuccessPayload>) => {
        setBusy(false);
        if (res?.ok && res.data) applyJoinSuccess(res.data);
        else setError(res?.error || 'Could not join room.');
      }
    );
  };

  const handleRefreshRooms = () => {
    getSocket().emit(SOCKET_EVENTS.ROOMS_LIST, (rooms: PublicRoomListing[]) => {
      if (Array.isArray(rooms)) setPublicRooms(rooms);
    });
  };

  const handleLeaveRoom = () => {
    getSocket().emit(SOCKET_EVENTS.ROOM_LEAVE);
    clearSession();
    syncUrlRoomCode(null);
    pendingCanvasSyncRef.current = null;
    setRoom(null);
    setPlayerId(null);
    roomPhaseRef.current = null;
    selectionPendingRef.current = false;
    setSecretWord(null);
    setWordChoices([]);
    setIsSpectator(false);
    setMutedPlayerIds([]);
    setReplayData(null);
    setError(null);
    handleRefreshRooms();
  };

  const handleToggleReady = () => {
    getSocket().emit(SOCKET_EVENTS.ROOM_TOGGLE_READY, (res: AckResult) => {
      if (!res?.ok && res?.error) showToast(res.error);
    });
  };

  const handleUpdateSettings = (settings: Partial<RoomSettings>) => {
    getSocket().emit(SOCKET_EVENTS.ROOM_UPDATE_SETTINGS, settings, (res: AckResult) => {
      if (!res?.ok && res?.error) showToast(res.error);
    });
  };

  const handleStartGame = () => {
    getSocket().emit(SOCKET_EVENTS.GAME_START, (res: AckResult) => {
      if (!res?.ok && res?.error) showToast(res.error);
    });
  };

  const handleKickPlayer = (targetId: string) => {
    getSocket().emit(SOCKET_EVENTS.ROOM_KICK_PLAYER, targetId, (res: AckResult) => {
      if (!res?.ok && res?.error) showToast(res.error);
    });
  };

  const handleSelectWord = (word: string) => {
    if (
      selectionPendingRef.current ||
      roomPhaseRef.current !== 'WORD_SELECTION' ||
      !room ||
      room.phase !== 'WORD_SELECTION' ||
      room.timer <= 0
    ) {
      return;
    }

    selectionPendingRef.current = true;
    getSocket().emit(SOCKET_EVENTS.GAME_SELECT_WORD, { word }, (res: AckResult) => {
      if (!res?.ok) {
        selectionPendingRef.current = false;
        if (res?.error) showToast(res.error);
      }
    });
  };

  const handlePlayAgain = () => {
    getSocket().emit(SOCKET_EVENTS.GAME_PLAY_AGAIN, (res: AckResult) => {
      if (!res?.ok && res?.error) showToast(res.error);
    });
  };

  const handleSendChat = (text: string) => {
    getSocket().emit(SOCKET_EVENTS.CHAT_SEND, { text }, (res: AckResult) => {
      if (!res?.ok && res?.error) showToast(res.error);
    });
  };

  const handleRequestReplay = () => {
    getSocket().emit(
      SOCKET_EVENTS.DRAW_REPLAY_REQUEST,
      (res: AckResult<TurnReplayPayload>) => {
        if (res?.ok && res.data) setReplayData(res.data);
        else showToast(res?.error || 'Replay is not available right now.');
      }
    );
  };

  const handleVoteKick = (targetId: string) => {
    getSocket().emit(
      SOCKET_EVENTS.MOD_VOTE_KICK,
      { targetPlayerId: targetId },
      (res: AckResult<{ kicked: boolean; count: number; required: number }>) => {
        if (!res?.ok) showToast(res?.error || 'Could not record vote.');
        else if (res.data?.kicked) showToast('Player was vote-kicked from the room.');
        else if (res.data) showToast(`Vote recorded (${res.data.count}/${res.data.required}).`);
      }
    );
  };

  const handleReportPlayer = (
    targetId: string,
    reason: ReportReason,
    details?: string
  ) => {
    getSocket().emit(
      SOCKET_EVENTS.MOD_REPORT,
      { targetPlayerId: targetId, reason, details },
      (res: AckResult) => {
        if (res?.ok) showToast('Report submitted to room host.');
        else showToast(res?.error || 'Could not submit report.');
      }
    );
  };

  const handleToggleMutePlayer = (targetId: string) => {
    getSocket().emit(
      SOCKET_EVENTS.MOD_TOGGLE_MUTE,
      { targetPlayerId: targetId },
      (res: AckResult<{ muted: boolean; mutedPlayerIds: string[] }>) => {
        if (res?.ok && res.data) {
          setMutedPlayerIds(res.data.mutedPlayerIds || []);
          showToast(res.data.muted ? 'Player muted for you.' : 'Player unmuted.');
        } else {
          showToast(res?.error || 'Could not update mute state.');
        }
      }
    );
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      setSoundMuted(next);
      saveMuted(next);
      return next;
    });
  };

  const handleStrokeStart = useCallback(
    (stroke: {
      id: string;
      tool: 'brush' | 'eraser';
      color: string;
      size: number;
      point: NormalizedPoint;
    }) => {
      getSocket().emit(SOCKET_EVENTS.DRAW_STROKE_START, stroke);
    },
    []
  );

  const handleStrokePoints = useCallback((id: string, points: NormalizedPoint[]) => {
    getSocket().emit(SOCKET_EVENTS.DRAW_STROKE_POINT, { id, points });
  }, []);

  const handleStrokeEnd = useCallback((id: string) => {
    getSocket().emit(SOCKET_EVENTS.DRAW_STROKE_END, { id });
  }, []);

  const handleFill = useCallback((action: FillAction) => {
    getSocket().emit(SOCKET_EVENTS.DRAW_FILL, action);
  }, []);

  const handleUndo = useCallback(() => {
    getSocket().emit(SOCKET_EVENTS.DRAW_UNDO, (res: AckResult) => {
      if (!res?.ok && res?.error) showToast(res.error);
    });
  }, [showToast]);

  const handleClear = useCallback(() => {
    getSocket().emit(SOCKET_EVENTS.DRAW_CLEAR, (res: AckResult) => {
      if (!res?.ok && res?.error) showToast(res.error);
    });
  }, [showToast]);

  return (
    <>
      {!room || !playerId ? (
        <HomePage
          initialName={initialProfile?.name || ''}
          initialAvatar={initialAvatar}
          initialLanguage={initialProfile?.language || 'English'}
          initialJoinCode={initialJoinCode}
          publicRooms={publicRooms}
          connected={connected}
          busy={busy}
          error={error}
          onQuickPlay={handleQuickPlay}
          onCreatePrivateRoom={handleCreatePrivateRoom}
          onJoinRoom={handleJoinRoom}
          onRefreshRooms={handleRefreshRooms}
        />
      ) : room.phase === 'LOBBY' ? (
        <Lobby
          room={room}
          currentPlayerId={playerId}
          isSpectator={isSpectator}
          onLeave={handleLeaveRoom}
          onToggleReady={handleToggleReady}
          onUpdateSettings={handleUpdateSettings}
          onStartGame={handleStartGame}
          onKickPlayer={handleKickPlayer}
          onSendChat={handleSendChat}
          onNotify={showToast}
        />
      ) : (
        <GameLayout
          room={room}
          currentPlayerId={playerId}
          secretWord={secretWord}
          wordChoices={wordChoices}
          muted={muted}
          isSpectator={isSpectator}
          mutedPlayerIds={mutedPlayerIds}
          canvasRef={canvasRef}
          onToggleMute={handleToggleMute}
          onLeave={handleLeaveRoom}
          onSelectWord={handleSelectWord}
          onPlayAgain={handlePlayAgain}
          onOpenReplay={handleRequestReplay}
          onKickPlayer={handleKickPlayer}
          onVoteKick={handleVoteKick}
          onReportPlayer={handleReportPlayer}
          onToggleMutePlayer={handleToggleMutePlayer}
          onStrokeStart={handleStrokeStart}
          onStrokePoints={handleStrokePoints}
          onStrokeEnd={handleStrokeEnd}
          onFill={handleFill}
          onUndo={handleUndo}
          onClear={handleClear}
          onSendChat={handleSendChat}
          onNotify={showToast}
        />
      )}

      {replayData && (
        <DrawingReplayModal replay={replayData} onClose={() => setReplayData(null)} />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-[4px] bg-[#1B2430] text-white text-xs font-bold border border-white/20 shadow-lg pointer-events-none"
        >
          {toast}
        </div>
      )}
    </>
  );
}
