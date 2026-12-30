import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Share,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { ChessBoard } from './src/components/ChessBoard';
import { createRoom, getDefaultApiBase, hasFixedApiBase, joinRoom, loadApiBase, roomSocketUrl, saveApiBase } from './src/game/client';
import type { GameState, RoomCredentials } from './src/game/types';

const COLORS = {
  background: '#101116',
  card: '#1A1B24',
  border: '#34313D',
  text: '#F5F0E7',
  muted: '#AAA5B1',
  accent: '#B5A7FF',
  gold: '#E9C985',
  danger: '#FF999B',
};

type ServerMessage =
  | { type: 'state'; state: GameState }
  | { type: 'error'; message: string };

export default function App() {
  const { width } = useWindowDimensions();
  const showServerAddress = !hasFixedApiBase();
  const [apiAddress, setApiAddress] = useState(getDefaultApiBase());
  const [savedAddress, setSavedAddress] = useState(getDefaultApiBase());
  const [roomCode, setRoomCode] = useState('');
  const [credentials, setCredentials] = useState<RoomCredentials | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [confirmResign, setConfirmResign] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const boardSize = Math.min(width - 72, 520);
  const statusTone = !connected
    ? styles.offline
    : game?.phase === 'finished'
      ? styles.finished
      : game?.phase === 'waiting'
        ? styles.waiting
        : game?.in_check
          ? styles.inCheck
          : styles.online;

  useEffect(() => {
    let active = true;
    loadApiBase()
      .then((value) => {
        if (active) {
          setApiAddress(value);
          setSavedAddress(value);
        }
      })
      .catch(() => {
        if (active) setNotice('Enter the address of a running Orbit Chess server.');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!credentials) return;

    let disposed = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let socket: WebSocket | undefined;
    const connect = () => {
      if (disposed) return;
      socket = new WebSocket(roomSocketUrl(savedAddress, credentials));
      socketRef.current = socket;
      socket.onopen = () => {
        if (!disposed) {
          setConnected(true);
          setNotice('');
        }
      };
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(String(event.data)) as ServerMessage;
          if (message.type === 'state') setGame(message.state);
          if (message.type === 'error') setNotice(message.message);
        } catch {
          setNotice('The server sent a message the app could not read.');
        }
      };
      socket.onerror = () => {
        if (!disposed) setNotice('Connection problem. Trying to reconnect…');
      };
      socket.onclose = () => {
        if (disposed) return;
        setConnected(false);
        retryTimer = setTimeout(connect, 1500);
      };
    };

    connect();
    return () => {
      disposed = true;
      if (retryTimer) clearTimeout(retryTimer);
      socket?.close();
      socketRef.current = null;
      setConnected(false);
    };
  }, [credentials, savedAddress]);

  const enterRoom = async (action: 'create' | 'join') => {
    setBusy(true);
    setNotice('');
    try {
      const apiBase = await saveApiBase(apiAddress);
      setApiAddress(apiBase);
      setSavedAddress(apiBase);
      const result = action === 'create'
        ? await createRoom(apiBase)
        : await joinRoom(apiBase, roomCode.trim().toUpperCase());
      setGame(null);
      setCredentials(result);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not connect to the chess server.');
    } finally {
      setBusy(false);
    }
  };

  const leaveRoom = () => {
    socketRef.current?.close();
    setCredentials(null);
    setGame(null);
    setConnected(false);
    setNotice('');
    setConfirmResign(false);
  };

  const shareRoomCode = async () => {
    if (!credentials) return;
    const message = 'Join my Orbit Chess game with room code ' + credentials.code + '.';
    try {
      if (Platform.OS === 'web') {
        const webNavigator = globalThis.navigator as unknown as {
          clipboard?: { writeText: (value: string) => Promise<void> };
          share?: (options: { title: string; text: string }) => Promise<void>;
        };
        if (webNavigator.share) {
          await webNavigator.share({ title: 'Orbit Chess', text: message });
        } else if (webNavigator.clipboard) {
          await webNavigator.clipboard.writeText(message);
          setNotice('Invite copied. Send it to your friend.');
        } else {
          setNotice('Room code: ' + credentials.code);
        }
        return;
      }
      await Share.share({ message });
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) {
        setNotice('Could not share the invite. You can select the room code to copy it.');
      }
    }
  };

  const sendMove = (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setNotice('Reconnecting to the game. Your move was not sent.');
      return;
    }
    socket.send(JSON.stringify({ type: 'move', from, to, ...(promotion ? { promotion } : {}) }));
  };

  const resign = () => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setNotice('Reconnect before resigning.');
      setConfirmResign(false);
      return;
    }
    socket.send(JSON.stringify({ type: 'resign' }));
    setConfirmResign(false);
  };

  const gameLabel = () => {
    if (!game) return 'Syncing game…';
    if (game.phase === 'finished') {
      const result = game.winner === 'draw'
        ? 'Draw'
        : game.winner === credentials?.color
          ? 'Victory'
          : 'Defeat';
      const reason = game.reason
        ? game.reason.charAt(0).toUpperCase() + game.reason.slice(1)
        : 'Game complete';
      return result + ' · ' + reason;
    }
    if (game.phase === 'waiting') return 'Waiting for your friend to join';
    const opponent = credentials?.color === 'white' ? 'black' : 'white';
    if (game.players[opponent] && !game.connected[opponent]) return 'Opponent disconnected · waiting for reconnect';
    if (game.turn === credentials?.color) return game.in_check ? 'Your move · check' : 'Your move';
    return game.in_check ? 'Opponent to move · check' : 'Opponent to move';
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <View style={[styles.content, { maxWidth: credentials ? 620 : 480 }]}>
            <View style={styles.header}>
              <View style={styles.logo}><Text style={styles.logoText}>♞</Text></View>
              <View style={styles.headerCopy}>
                <Text style={styles.brand}>ORBIT CHESS</Text>
                <Text style={styles.tagline}>A little room for a great game.</Text>
              </View>
            </View>

            {credentials ? (
              <View style={styles.gamePanel}>
                <View style={styles.gameTop}>
                  <View style={styles.gameCodeBlock}>
                    <Text style={styles.eyebrow}>ROOM CODE</Text>
                    <Text selectable style={styles.roomCode}>{credentials.code}</Text>
                    <Text style={styles.roomHint}>Share this with your friend</Text>
                  </View>
                  <View style={styles.gameActions}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Share room code"
                      onPress={() => void shareRoomCode()}
                      style={({ pressed }) => [styles.shareButton, pressed && styles.pressed]}
                    >
                      <Text style={styles.shareButtonLabel}>Share</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => game?.phase === 'playing' ? setConfirmResign(true) : leaveRoom()}
                      style={styles.textButton}
                    >
                      <Text style={styles.textButtonLabel}>{game?.phase === 'finished' ? 'New game' : game?.phase === 'playing' ? 'Resign' : 'Leave'}</Text>
                    </Pressable>
                  </View>
                </View>
                <View style={styles.statusRow}>
                  <View style={[styles.connectionDot, statusTone]} />
                  <Text style={styles.statusText}>{connected ? gameLabel() : game ? 'Reconnecting…' : 'Connecting…'}</Text>
                </View>
                {game ? (
                  <ChessBoard
                    fen={game.fen}
                    color={credentials.color}
                    lastMove={game.last_move}
                    onMove={sendMove}
                    disabled={!connected || game.phase !== 'playing' || game.turn !== credentials.color}
                    reduceMotion={false}
                    size={boardSize}
                  />
                ) : (
                  <View style={[styles.boardLoading, { width: boardSize, height: boardSize }]}>
                    <ActivityIndicator color={COLORS.accent} size="large" />
                    <Text style={styles.mutedText}>Joining the board…</Text>
                  </View>
                )}
                <View style={styles.playerRow}>
                  <PlayerPill
                    label="YOU"
                    color={credentials.color}
                    active={Boolean(game && game.turn === credentials.color && game.phase === 'playing')}
                    winner={Boolean(game?.phase === 'finished' && game.winner === credentials.color)}
                  />
                  <PlayerPill
                    label="OPPONENT"
                    color={credentials.color === 'white' ? 'black' : 'white'}
                    active={Boolean(game && game.turn !== credentials.color && game.phase === 'playing')}
                    winner={Boolean(game?.phase === 'finished' && game.winner === (credentials.color === 'white' ? 'black' : 'white'))}
                  />
                </View>
                {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}
                <Modal
                  animationType="fade"
                  onRequestClose={() => setConfirmResign(false)}
                  transparent
                  visible={confirmResign}
                >
                  <View style={styles.confirmBackdrop}>
                    <View accessibilityViewIsModal style={styles.confirmDialog}>
                      <Text style={styles.confirmTitle}>Resign this game?</Text>
                      <Text style={styles.confirmCopy}>Your opponent will win the match.</Text>
                      <View style={styles.confirmActions}>
                        <Pressable accessibilityRole="button" onPress={() => setConfirmResign(false)} style={styles.confirmCancel}>
                          <Text style={styles.confirmCancelLabel}>Keep playing</Text>
                        </Pressable>
                        <Pressable accessibilityRole="button" onPress={resign} style={styles.confirmResign}>
                          <Text style={styles.confirmResignLabel}>Resign</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </Modal>
              </View>
            ) : (
              <View style={styles.lobby}>
                <Text style={styles.title}>Play together,{"\n"}wherever you are.</Text>
                <Text style={styles.description}>Create a room and share its code, or enter a friend’s code to join. No account needed.</Text>
                {showServerAddress ? <Text style={styles.fieldLabel}>SERVER ADDRESS</Text> : null}
                {showServerAddress ? (
                  <TextInput
                    accessibilityLabel="Server address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    onChangeText={setApiAddress}
                    placeholder="http://192.168.1.25:8000"
                    placeholderTextColor="#777380"
                    style={styles.input}
                    value={apiAddress}
                  />
                ) : null}
                {showServerAddress ? <Text style={styles.helper}>For cross-country play, both players need the same public server address.</Text> : null}
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => void enterRoom('create')}
                  style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, busy && styles.disabled]}
                >
                  {busy ? <ActivityIndicator color="#191720" /> : <Text style={styles.primaryLabel}>Create a room</Text>}
                </Pressable>
                <View style={styles.divider}><View style={styles.dividerLine} /><Text style={styles.dividerText}>OR JOIN A ROOM</Text><View style={styles.dividerLine} /></View>
                <View style={styles.joinRow}>
                  <TextInput
                    accessibilityLabel="Room code"
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={6}
                    onChangeText={(value) => setRoomCode(value.replace(/[^a-z0-9]/gi, '').toUpperCase())}
                    onSubmitEditing={() => roomCode.length === 6 && void enterRoom('join')}
                    placeholder="6-DIGIT CODE"
                    placeholderTextColor="#777380"
                    style={[styles.input, styles.codeInput]}
                    value={roomCode}
                  />
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy || roomCode.length !== 6}
                    onPress={() => void enterRoom('join')}
                    style={({ pressed }) => [styles.joinButton, pressed && styles.pressed, (busy || roomCode.length !== 6) && styles.disabled]}
                  >
                    <Text style={styles.joinLabel}>Join</Text>
                  </Pressable>
                </View>
                {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}
              </View>
            )}
            <Text style={styles.footer}>Orbit Chess · Live multiplayer</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function PlayerPill({ label, color, active, winner = false }: { label: string; color: 'white' | 'black'; active: boolean; winner?: boolean }) {
  return (
    <View style={[styles.playerPill, active && styles.playerActive, winner && styles.playerWinner]}>
      <View style={[styles.pieceDot, color === 'white' ? styles.whitePiece : styles.blackPiece]} />
      <Text style={styles.playerLabel}>{label}</Text>
      <Text style={styles.playerColor}>{color}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  fill: { flex: 1 },
  page: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 19, paddingTop: 30, paddingBottom: 24 },
  content: { width: '100%' },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 27 },
  logo: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#2A2636', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  logoText: { color: COLORS.gold, fontSize: 29, marginTop: -2 },
  headerCopy: { gap: 2 },
  brand: { color: COLORS.text, fontSize: 13, fontWeight: '800', letterSpacing: 2.2 },
  tagline: { color: COLORS.muted, fontSize: 12 },
  lobby: { backgroundColor: COLORS.card, borderColor: COLORS.border, borderWidth: 1, borderRadius: 22, padding: 23 },
  title: { color: COLORS.text, fontSize: 34, lineHeight: 39, fontWeight: '700', letterSpacing: -1.1 },
  description: { color: COLORS.muted, fontSize: 15, lineHeight: 22, marginTop: 11, marginBottom: 23 },
  fieldLabel: { color: COLORS.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 8 },
  input: { color: COLORS.text, backgroundColor: '#111218', borderColor: '#383541', borderWidth: 1, borderRadius: 12, height: 49, paddingHorizontal: 14, fontSize: 14 },
  helper: { color: '#87828E', fontSize: 11, lineHeight: 16, marginTop: 7 },
  primaryButton: { height: 51, marginTop: 19, borderRadius: 13, backgroundColor: COLORS.gold, alignItems: 'center', justifyContent: 'center' },
  primaryLabel: { color: '#201B15', fontWeight: '800', fontSize: 15 },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.48 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 20 },
  dividerLine: { height: 1, flex: 1, backgroundColor: '#373440' },
  dividerText: { color: '#898490', fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  joinRow: { flexDirection: 'row', gap: 9 },
  codeInput: { flex: 1, fontSize: 15, fontWeight: '700', letterSpacing: 2.2 },
  joinButton: { minWidth: 82, height: 49, paddingHorizontal: 17, borderRadius: 12, backgroundColor: '#373147', alignItems: 'center', justifyContent: 'center' },
  joinLabel: { color: '#E7DFFF', fontSize: 14, fontWeight: '700' },
  notice: { color: COLORS.danger, fontSize: 12, lineHeight: 18, marginTop: 13 },
  footer: { color: '#77737E', textAlign: 'center', fontSize: 11, marginTop: 19 },
  gamePanel: { alignItems: 'center', backgroundColor: COLORS.card, borderColor: COLORS.border, borderWidth: 1, borderRadius: 22, padding: 16 },
  gameTop: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  gameCodeBlock: { flexShrink: 1 },
  gameActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  eyebrow: { color: COLORS.muted, fontSize: 9, fontWeight: '800', letterSpacing: 1.5 },
  roomCode: { color: COLORS.gold, fontSize: 25, fontWeight: '800', letterSpacing: 3, marginTop: 2 },
  roomHint: { color: '#8F8996', fontSize: 10, marginTop: 2 },
  shareButton: { minHeight: 39, paddingHorizontal: 12, borderRadius: 11, backgroundColor: '#302D3B', borderWidth: 1, borderColor: '#4B455A', alignItems: 'center', justifyContent: 'center' },
  shareButtonLabel: { color: COLORS.gold, fontSize: 12, fontWeight: '800' },
  textButton: { minHeight: 39, paddingVertical: 9, paddingHorizontal: 10, justifyContent: 'center' },
  textButtonLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '600' },
  confirmBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(6, 6, 10, 0.72)' },
  confirmDialog: { width: '100%', maxWidth: 360, padding: 21, borderRadius: 17, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card },
  confirmTitle: { color: COLORS.text, fontSize: 19, fontWeight: '800', textAlign: 'center' },
  confirmCopy: { color: COLORS.muted, fontSize: 13, marginTop: 7, textAlign: 'center' },
  confirmActions: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 20 },
  confirmCancel: { minHeight: 42, paddingHorizontal: 14, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#302D3B' },
  confirmCancelLabel: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  confirmResign: { minHeight: 42, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#6E343B' },
  confirmResignLabel: { color: '#FFE8E8', fontSize: 12, fontWeight: '800' },
  statusRow: { width: '100%', minHeight: 35, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, marginBottom: 12, borderRadius: 9, backgroundColor: '#121319' },
  connectionDot: { width: 7, height: 7, borderRadius: 4 },
  online: { backgroundColor: '#86D8AC' },
  offline: { backgroundColor: '#E8B66F' },
  waiting: { backgroundColor: '#E9C985' },
  inCheck: { backgroundColor: '#FF999B' },
  finished: { backgroundColor: '#B5A7FF' },
  statusText: { color: COLORS.text, fontSize: 12, fontWeight: '600', flexShrink: 1 },
  boardLoading: { alignItems: 'center', justifyContent: 'center', gap: 13, borderRadius: 13, backgroundColor: '#171824' },
  mutedText: { color: COLORS.muted, fontSize: 12 },
  playerRow: { flexDirection: 'row', width: '100%', gap: 9, marginTop: 15 },
  playerPill: { flex: 1, minHeight: 43, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 7, borderRadius: 10, backgroundColor: '#121319', borderColor: 'transparent', borderWidth: 1 },
  playerActive: { borderColor: '#766B9C' },
  playerWinner: { borderColor: COLORS.gold, backgroundColor: '#2A261F' },
  pieceDot: { width: 13, height: 13, borderRadius: 8 },
  whitePiece: { backgroundColor: '#F3D9A7' },
  blackPiece: { backgroundColor: '#A69AF1' },
  playerLabel: { color: COLORS.text, fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  playerColor: { color: COLORS.muted, fontSize: 10, marginLeft: 'auto' },
});
