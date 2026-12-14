import test from "node:test";
import assert from "node:assert/strict";
import { CARDS, compareHands, deal, handRank, newGame, shuffledDeck } from "../public/game.mjs";

const ids = (...cards) => cards.map((name) => {
  const card = CARDS.find((item) => item.rank + item.name[0] === name);
  assert.ok(card, name);
  return card.id;
});

test("a shuffle contains every card exactly once", () => {
  const deck = shuffledDeck();
  assert.equal(deck.length, 52);
  assert.deepEqual(new Set(deck), new Set(CARDS.map(({ id }) => id)));
});

test("dealing stops on the first selected card", () => {
  const [a, b, c, d] = ids("2c", "3c", "4c", "5c");
  const start = newGame([a, b, c, d]);
  const next = deal(start, new Set([d, c]));
  assert.deepEqual(next.player, [c]);
  assert.deepEqual(next.dealer, [a, b]);
  assert.deepEqual(next.deck, [d]);
  assert.deepEqual(start.deck, [a, b, c, d]);
  assert.throws(() => deal(next, new Set([c])), /still in the deck/);
  assert.throws(() => deal(next, new Set()), /at least one/);
});

test("one accepted card is legal, and exhausting the deck before stage five loses", () => {
  const deck = CARDS.map(({ id }) => id);
  const state = deal(newGame(deck), new Set([deck.at(-1)]));
  assert.equal(state.result.kind, "exhausted");
  assert.equal(state.player.length, 1);
  assert.equal(state.dealer.length, 51);
  assert.throws(() => deal(state, new Set()), /ended/);
});

test("after stage five the dealer draws up to seven cards", () => {
  const royal = ids("10s", "Js", "Qs", "Ks", "As");
  const deck = [...royal, ...CARDS.map(({ id }) => id).filter((id) => !royal.includes(id))];
  let state = newGame(deck);
  for (const id of royal) state = deal(state, new Set([id]));
  assert.equal(state.result.kind, "win");
  assert.equal(state.dealer.length, 7);
  assert.equal(state.deck.length, 40);
});

test("using the last card in stage five still goes to showdown", () => {
  const taken = ids("10s", "Js", "Qs", "Ks");
  const [last] = ids("As");
  const passed = CARDS.map(({ id }) => id).filter((id) => !taken.includes(id) && id !== last);
  let state = newGame([...taken, ...passed, last]);
  for (const id of [...taken, last]) state = deal(state, new Set([id]));
  assert.equal(state.player.length, 5);
  assert.equal(state.dealer.length, 47);
  assert.equal(state.deck.length, 0);
  assert.equal(state.result.kind, "tie");
});

test("hand ranks support the wheel, tiebreaks and the best five of a large hand", () => {
  assert.deepEqual(handRank(ids("As", "2s", "3s", "4s", "5s", "9d")), [9, 5]);
  assert.deepEqual(handRank(ids("8s", "8h", "8c", "7s", "7h", "7c", "As")), [7, 8, 7]);
  assert.deepEqual(handRank(ids("As", "Ks", "Qs", "9s", "8s", "7s", "Ad")), [6, 14, 13, 12, 9, 8]);
  const lower = handRank(ids("As", "Ad", "Qs", "10h", "3c"));
  const higher = handRank(ids("Ah", "Ac", "Qh", "Jh", "3d"));
  assert.equal(compareHands(higher, lower), 1);
  assert.equal(compareHands(higher, higher), 0);
});
