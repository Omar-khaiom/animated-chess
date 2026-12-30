import { useEffect, useMemo, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Chess, type Square } from 'chess.js';
import type { Color, LastMove } from '../game/types';
import { OrbitPiece } from './OrbitPiece';

const FILES = 'abcdefgh';
const PIECE_NAMES: Record<string, string> = {
  k: 'king',
  q: 'queen',
  r: 'rook',
  b: 'bishop',
  n: 'knight',
  p: 'pawn',
};

type Props = {
  fen: string;
  color: Color;
  lastMove: LastMove | null;
  onMove: (from: string, to: string, promotion?: PromotionPiece) => void;
  disabled: boolean;
  reduceMotion: boolean;
  size: number;
};

type PromotionPiece = 'q' | 'r' | 'b' | 'n';

const PROMOTION_CHOICES: Array<{ piece: PromotionPiece; label: string; symbol: string }> = [
  { piece: 'q', label: 'Queen', symbol: '♛' },
  { piece: 'r', label: 'Rook', symbol: '♜' },
  { piece: 'b', label: 'Bishop', symbol: '♝' },
  { piece: 'n', label: 'Knight', symbol: '♞' },
];

export function ChessBoard({ fen, color, lastMove, onMove, disabled, reduceMotion, size }: Props) {
  const [selected, setSelected] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const chess = useMemo(() => new Chess(fen), [fen]);
  const legalTargets = useMemo(
    () => (selected ? chess.moves({ square: selected, verbose: true }).map((move) => move.to) : []),
    [chess, selected],
  );
  const checkedKing = useMemo(() => {
    if (!chess.isCheck()) return null;
    const king = chess.board().flatMap((rank, row) =>
      rank.map((piece, column) =>
        piece?.type === 'k' && piece.color === chess.turn()
          ? `${FILES[column]}${8 - row}`
          : null,
      ),
    ).find(Boolean);
    return king ?? null;
  }, [chess]);
  const cellSize = (size - 10) / 8;

  useEffect(() => {
    setSelected(null);
    setPendingPromotion(null);
  }, [fen]);

  const selectSquare = (square: Square) => {
    if (disabled || chess.isGameOver() || chess.turn() !== (color === 'white' ? 'w' : 'b')) return;

    if (selected && legalTargets.includes(square)) {
      const selectedPiece = chess.get(selected);
      if (selectedPiece?.type === 'p' && (square[1] === '1' || square[1] === '8')) {
        setPendingPromotion({ from: selected, to: square });
        return;
      }
      onMove(selected, square);
      setSelected(null);
      return;
    }

    const piece = chess.get(square);
    if (piece && piece.color === (color === 'white' ? 'w' : 'b')) {
      setSelected(square);
    } else {
      setSelected(null);
    }
  };

  return (
    <View
      style={[styles.frame, { width: size, height: size }]}
      accessibilityLabel="Chessboard, ranks one through eight and files a through h"
    >
      <View style={styles.grid}>
        {Array.from({ length: 8 }, (_, row) => (
          <View key={`rank-${row}`} style={styles.rank}>
            {Array.from({ length: 8 }, (_, column) => {
              const file = color === 'white' ? column : 7 - column;
              const rank = color === 'white' ? 7 - row : row;
              const square = `${FILES[file]}${rank + 1}` as Square;
              const piece = chess.get(square);
              const isSelected = selected === square;
              const isTarget = legalTargets.includes(square);
              const isLastMove = lastMove?.from === square || lastMove?.to === square;
              const isCapture = lastMove?.to === square && lastMove.san.includes('x');
              const isChecked = checkedKing === square;
              const isLight = (file + rank) % 2 === 1;
              const moveStamp = lastMove?.to === square ? lastMove.san : undefined;

              return (
                <Pressable
                  key={square}
                  accessibilityRole="button"
                  accessibilityLabel={`${square}${piece ? `, ${piece.color === 'w' ? 'white' : 'black'} ${PIECE_NAMES[piece.type]}` : ''}${isSelected ? ', selected' : ''}${isTarget ? ', legal destination' : ''}${isChecked ? ', king in check' : ''}`}
                  accessibilityHint="Double tap to select or move a piece."
                  onPress={() => selectSquare(square)}
                  style={[
                    styles.square,
                    {
                      width: cellSize,
                      height: cellSize,
                      backgroundColor: isSelected
                        ? '#8474C4'
                        : isLastMove
                          ? isLight
                            ? '#E6C57C'
                            : '#B99A58'
                          : isLight
                            ? '#D8C8A8'
                            : '#51495F',
                      borderTopLeftRadius: row === 0 && column === 0 ? 8 : 0,
                      borderTopRightRadius: row === 0 && column === 7 ? 8 : 0,
                      borderBottomLeftRadius: row === 7 && column === 0 ? 8 : 0,
                      borderBottomRightRadius: row === 7 && column === 7 ? 8 : 0,
                    },
                  ]}
                >
                  {isChecked && <CheckPulse reduceMotion={reduceMotion} />}
                  {isTarget && !piece && <View pointerEvents="none" style={styles.moveDot} />}
                  {isTarget && piece && <View pointerEvents="none" style={styles.captureRing} />}
                  {isCapture && <CaptureBurst reduceMotion={reduceMotion} />}
                  {piece && (
                    <OrbitPiece
                      kind={piece.type}
                      color={piece.color === 'w' ? 'white' : 'black'}
                      selected={isSelected}
                      moved={Boolean(moveStamp)}
                      reduceMotion={reduceMotion}
                    />
                  )}
                  {(column === 0 || row === 7) && (
                    <View pointerEvents="none" style={styles.coordinates}>
                      {column === 0 && (
                        <Text style={[styles.coordinate, styles.rankCoordinate, { color: isLight ? '#786E5D' : '#C5B8D5' }]}>
                          {rank + 1}
                        </Text>
                      )}
                      {row === 7 && (
                        <Text style={[styles.coordinate, styles.fileCoordinate, { color: isLight ? '#786E5D' : '#C5B8D5' }]}>
                          {FILES[file]}
                        </Text>
                      )}
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <Modal
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => setPendingPromotion(null)}
        transparent
        visible={pendingPromotion !== null}
      >
        <View style={styles.promotionBackdrop}>
          <View accessibilityViewIsModal style={styles.promotionDialog}>
            <Text style={styles.promotionTitle}>Promote pawn</Text>
            <Text style={styles.promotionHint}>Choose a piece</Text>
            <View style={styles.promotionChoices}>
              {PROMOTION_CHOICES.map(({ piece, label, symbol }) => (
                <Pressable
                  key={piece}
                  accessibilityRole="button"
                  accessibilityLabel={`Promote to ${label.toLowerCase()}`}
                  onPress={() => {
                    if (pendingPromotion) onMove(pendingPromotion.from, pendingPromotion.to, piece);
                    setPendingPromotion(null);
                    setSelected(null);
                  }}
                  style={({ pressed }) => [styles.promotionChoice, pressed && styles.promotionChoicePressed]}
                >
                  <Text style={styles.promotionSymbol}>{symbol}</Text>
                  <Text style={styles.promotionLabel}>{label}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setPendingPromotion(null)}
              style={styles.promotionCancel}
            >
              <Text style={styles.promotionCancelLabel}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function CheckPulse({ reduceMotion }: { reduceMotion: boolean }) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(0.35);
      return;
    }
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(progress, { toValue: 0, duration: 650, useNativeDriver: true }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [progress, reduceMotion]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.checkGlow,
        {
          opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.06] }) }],
        },
      ]}
    />
  );
}

function CaptureBurst({ reduceMotion }: { reduceMotion: boolean }) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(0.5);
      return;
    }
    const burst = Animated.timing(progress, { toValue: 1, duration: 440, useNativeDriver: true });
    burst.start();
    return () => burst.stop();
  }, [progress, reduceMotion]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.captureBurst,
        {
          opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.48, 1.45] }) }],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  frame: {
    padding: 5,
    borderRadius: 13,
    backgroundColor: '#171824',
    borderWidth: 1,
    borderColor: '#494452',
    shadowColor: '#07070D',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
    elevation: 8,
  },
  grid: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: 8,
  },
  rank: {
    flex: 1,
    flexDirection: 'row',
  },
  square: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  coordinates: {
    ...StyleSheet.absoluteFill,
  },
  coordinate: {
    position: 'absolute',
    fontSize: 9,
    lineHeight: 11,
    fontWeight: '700',
    opacity: 0.8,
  },
  rankCoordinate: {
    top: 2,
    left: 4,
  },
  fileCoordinate: {
    right: 4,
    bottom: 2,
  },
  moveDot: {
    width: '23%',
    height: '23%',
    borderRadius: 20,
    backgroundColor: 'rgba(25, 21, 33, 0.36)',
  },
  captureRing: {
    ...StyleSheet.absoluteFill,
    borderWidth: 3,
    borderColor: 'rgba(248, 218, 154, 0.76)',
    borderRadius: 60,
    margin: 3,
  },
  checkGlow: {
    ...StyleSheet.absoluteFill,
    borderWidth: 3,
    borderColor: '#E0787A',
    borderRadius: 60,
    margin: 2,
  },
  captureBurst: {
    position: 'absolute',
    width: '74%',
    height: '74%',
    borderRadius: 80,
    borderWidth: 2,
    borderColor: '#FFF0C4',
    backgroundColor: 'rgba(255, 246, 214, 0.13)',
  },
  promotionBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(6, 6, 10, 0.72)',
  },
  promotionDialog: {
    width: '100%',
    maxWidth: 390,
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#494452',
    backgroundColor: '#1A1B24',
  },
  promotionTitle: { color: '#F5F0E7', fontSize: 20, fontWeight: '800', textAlign: 'center' },
  promotionHint: { color: '#AAA5B1', fontSize: 13, textAlign: 'center', marginTop: 5 },
  promotionChoices: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 20 },
  promotionChoice: {
    flex: 1,
    minHeight: 82,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 12,
    backgroundColor: '#272633',
  },
  promotionChoicePressed: { backgroundColor: '#39334D' },
  promotionSymbol: { color: '#E9C985', fontSize: 31, lineHeight: 37 },
  promotionLabel: { color: '#F5F0E7', fontSize: 10, fontWeight: '700' },
  promotionCancel: { alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 11, marginTop: 10 },
  promotionCancelLabel: { color: '#AAA5B1', fontSize: 13, fontWeight: '600' },
});
