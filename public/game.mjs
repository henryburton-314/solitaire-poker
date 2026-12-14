export const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
export const SUITS = [
  { symbol: "♠", name: "spades", red: false },
  { symbol: "♥", name: "hearts", red: true },
  { symbol: "♣", name: "clubs", red: false },
  { symbol: "♦", name: "diamonds", red: true },
];
export const CARDS = SUITS.flatMap((suit, index) =>
  RANKS.map((rank, offset) => ({ id: index * 13 + offset, rank, value: offset + 2, ...suit }))
);
export const HAND_NAMES = [
  "", "High card", "One pair", "Two pair", "Three of a kind", "Straight",
  "Flush", "Full house", "Four of a kind", "Straight flush",
];

export function shuffledDeck(random = Math.random) {
  const deck = CARDS.map(({ id }) => id);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function newGame(deck = shuffledDeck()) {
  return { deck: [...deck], player: [], dealer: [], result: null, lastDraw: null };
}

export function compareHands(left, right) {
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference) return Math.sign(difference);
  }
  return 0;
}

function straightHigh(values) {
  const seen = new Set(values);
  if (seen.has(14)) seen.add(1);
  for (let high = 14; high >= 5; high--) {
    if ([0, 1, 2, 3, 4].every((offset) => seen.has(high - offset))) return high;
  }
  return 0;
}

// Score the best five-card hand directly, even when the dealer holds most of the deck.
export function handRank(ids) {
  const counts = new Map();
  const suits = new Map();
  for (const id of ids) {
    const { value, name } = CARDS[id];
    counts.set(value, (counts.get(value) ?? 0) + 1);
    if (!suits.has(name)) suits.set(name, []);
    suits.get(name).push(value);
  }
  const ranks = [...counts.keys()].sort((a, b) => b - a);
  const flushes = [...suits.values()]
    .filter((values) => values.length >= 5)
    .map((values) => values.sort((a, b) => b - a));
  const straightFlush = Math.max(0, ...flushes.map(straightHigh));
  if (straightFlush) return [9, straightFlush];

  const quads = ranks.find((rank) => counts.get(rank) === 4);
  if (quads) return [8, quads, ...ranks.filter((rank) => rank !== quads).slice(0, 1)];

  const trips = ranks.find((rank) => counts.get(rank) >= 3);
  const pairs = ranks.filter((rank) => counts.get(rank) >= 2);
  const fullHousePair = pairs.find((rank) => rank !== trips);
  if (trips && fullHousePair) return [7, trips, fullHousePair];
  if (flushes.length) {
    const best = flushes.map((values) => values.slice(0, 5)).sort((a, b) => compareHands(b, a))[0];
    return [6, ...best];
  }

  const straight = straightHigh(ranks);
  if (straight) return [5, straight];
  if (trips) return [4, trips, ...ranks.filter((rank) => rank !== trips).slice(0, 2)];
  if (pairs.length >= 2) {
    const best = pairs.slice(0, 2);
    return [3, ...best, ...ranks.filter((rank) => !best.includes(rank)).slice(0, 1)];
  }
  if (pairs.length) return [2, pairs[0], ...ranks.filter((rank) => rank !== pairs[0]).slice(0, 3)];
  return [1, ...ranks.slice(0, 5)];
}

export function deal(game, selected) {
  if (game.result) throw new Error("This game has ended.");
  if (!selected.size || [...selected].some((id) => !game.deck.includes(id))) {
    throw new Error("Select at least one card that is still in the deck.");
  }
  const hit = game.deck.findIndex((id) => selected.has(id));
  const card = game.deck[hit];
  const player = [...game.player, card];
  const dealer = [...game.dealer, ...game.deck.slice(0, hit)];
  const deck = game.deck.slice(hit + 1);
  let result = null;

  if (player.length === 5) {
    dealer.push(...deck.splice(0, Math.max(0, 7 - dealer.length)));
    const playerRank = handRank(player);
    const dealerRank = handRank(dealer);
    const comparison = compareHands(playerRank, dealerRank);
    result = { kind: comparison > 0 ? "win" : comparison < 0 ? "loss" : "tie", playerRank, dealerRank };
  } else if (!deck.length) {
    result = { kind: "exhausted" };
  }

  return { deck, player, dealer, result, lastDraw: { card, passed: hit } };
}
