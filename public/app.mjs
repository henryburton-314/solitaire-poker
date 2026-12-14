import { CARDS, SUITS, HAND_NAMES, deal, newGame } from "./game.mjs";

const byId = (id) => document.getElementById(id);
const grid = byId("deck-grid");
const dealButton = byId("deal");
const newGameButton = byId("new-game");
const selectAll = byId("select-all");
const clearSelection = byId("clear-selection");
const status = byId("table-status");
const deckStack = byId("deck-stack");
const playerCards = byId("player-cards");
const dealerCards = byId("dealer-cards");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let game = newGame();
let selected = new Set();
let remaining = new Set(game.deck);
let stroke = null;
let dealing = false;
let skipAnimation = false;
let currentAnimation = null;

function cardLabel(card) {
  return `${card.rank} of ${card.name}`;
}

function cardFace(id, interactive = false) {
  const card = CARDS[id];
  const tile = document.createElement(interactive ? "button" : "span");
  tile.className = "card-face" + (card.red ? " red" : "");
  tile.setAttribute("aria-label", cardLabel(card));
  if (interactive) {
    tile.type = "button";
    tile.classList.add("deck-card");
    tile.dataset.card = id;
    tile.title = cardLabel(card);
  } else {
    tile.setAttribute("role", "img");
  }
  const rank = document.createElement("span");
  rank.className = "card-rank";
  rank.textContent = card.rank;
  const suit = document.createElement("span");
  suit.className = "card-suit";
  suit.textContent = card.symbol;
  rank.setAttribute("aria-hidden", "true");
  suit.setAttribute("aria-hidden", "true");
  tile.append(rank, suit);
  return tile;
}

const tiles = CARDS.map(({ id }) => cardFace(id, true));
SUITS.forEach(({ symbol, name, red }, index) => {
  const row = document.createElement("div");
  row.className = "suit-row";
  const label = document.createElement("span");
  label.className = "suit-label" + (red ? " red" : "");
  label.textContent = symbol;
  label.setAttribute("aria-hidden", "true");
  const cards = document.createElement("div");
  cards.className = "suit-cards";
  cards.setAttribute("role", "group");
  cards.setAttribute("aria-label", name);
  cards.append(...tiles.slice(index * 13, (index + 1) * 13));
  row.append(label, cards);
  grid.append(row);
});

function renderSelection() {
  tiles.forEach((tile, id) => {
    tile.setAttribute("aria-pressed", selected.has(id));
  });
  byId("selection-count").textContent = `${selected.size} selected`;
  byId("remaining-count").textContent = `${remaining.size} in deck`;
  const finished = Boolean(game.result);
  selectAll.disabled = dealing || finished || selected.size === remaining.size;
  clearSelection.disabled = dealing || finished || selected.size === 0;
  newGameButton.disabled = dealing;
  dealButton.disabled = !dealing && !finished && selected.size === 0;
  dealButton.firstChild.textContent = dealing ? "Skip animation " : finished ? "Play again " : "Deal ";
}

function placeholder() {
  const slot = document.createElement("span");
  slot.className = "empty-card";
  slot.textContent = "◇";
  slot.setAttribute("aria-hidden", "true");
  return slot;
}

function renderTile(id, owner) {
  const tile = tiles[id];
  tile.classList.toggle("drawn", !remaining.has(id));
  tile.disabled = !remaining.has(id) || Boolean(game.result);
  tile.title = cardLabel(CARDS[id]) + (remaining.has(id) ? "" : ` · ${owner}`);
}

function renderCounts(player, dealer) {
  byId("deck-count").textContent = `Deck · ${remaining.size}`;
  deckStack.classList.toggle("empty", !remaining.size);
  byId("player-count").textContent = `${player} / 5`;
  byId("dealer-count").textContent = `${dealer} card${dealer === 1 ? "" : "s"}`;
}

function renderGame() {
  remaining = new Set(game.deck);
  selected = new Set([...selected].filter((id) => remaining.has(id)));
  tiles.forEach((_, id) => renderTile(id, game.player.includes(id) ? "Your hand" : "Dealer"));

  const stage = game.player.length + 1;
  byId("stage-label").textContent = game.result ? "Game complete" : `Stage ${stage} of 5`;
  byId("stage-pips").replaceChildren(...Array.from({ length: 5 }, (_, index) => {
    const pip = document.createElement("span");
    if (index < game.player.length) pip.className = "complete";
    else if (index + 1 === stage && !game.result) pip.className = "current";
    return pip;
  }));

  const player = game.player.map((id) => cardFace(id));
  while (player.length < 5) player.push(placeholder());
  playerCards.replaceChildren(...player);
  dealerCards.replaceChildren(...(game.dealer.length
    ? game.dealer.map((id) => cardFace(id))
    : [placeholder()]));
  renderCounts(game.player.length, game.dealer.length);
  renderStatus();
  renderSelection();
}

function renderStatus() {
  status.classList.toggle("won", game.result?.kind === "win");
  if (game.result) {
    const title = document.createElement("strong");
    const detail = document.createElement("span");
    const { kind, playerRank, dealerRank } = game.result;
    title.textContent = kind === "win" ? "You win" : kind === "tie" ? "Dealer wins the tie" : "Dealer wins";
    detail.textContent = kind === "exhausted"
      ? `The deck ran out before stage ${game.player.length + 1}.`
      : `You · ${HAND_NAMES[playerRank[0]]}  /  Dealer · ${HAND_NAMES[dealerRank[0]]}`;
    status.replaceChildren(title, detail);
  } else if (game.lastDraw) {
    const { card, passed } = game.lastDraw;
    status.textContent = `You drew ${cardLabel(CARDS[card])}. The dealer took ${passed} card${passed === 1 ? "" : "s"}.`;
  } else {
    status.textContent = "Select at least one card to start the deal.";
  }
}

function setCard(id, pick) {
  if (pick) selected.add(id);
  else selected.delete(id);
}

function liveTile(target) {
  const tile = target?.closest(".deck-card");
  return !dealing && tile && grid.contains(tile) && !tile.disabled ? tile : null;
}

// Follow the stroke between pointer events so a quick drag still reaches each crossed tile.
function paintTo(x, y) {
  const dx = x - stroke.x;
  const dy = y - stroke.y;
  const steps = Math.ceil(Math.hypot(dx, dy) / 6);
  let changed = false;
  for (let step = 1; step <= steps; step++) {
    const tile = liveTile(document.elementFromPoint(stroke.x + dx * step / steps, stroke.y + dy * step / steps));
    if (!tile) continue;
    const id = Number(tile.dataset.card);
    if (selected.has(id) === stroke.pick) continue;
    setCard(id, stroke.pick);
    changed = true;
  }
  stroke.x = x;
  stroke.y = y;
  if (changed) renderSelection();
}

grid.addEventListener("pointerdown", (event) => {
  const tile = liveTile(event.target);
  if (!tile || event.button !== 0 || stroke) return;
  event.preventDefault();
  const id = Number(tile.dataset.card);
  stroke = { id: event.pointerId, pick: !selected.has(id), x: event.clientX, y: event.clientY };
  grid.setPointerCapture(event.pointerId);
  setCard(id, stroke.pick);
  tile.focus({ preventScroll: true });
  renderSelection();
});
grid.addEventListener("pointermove", (event) => {
  if (stroke?.id === event.pointerId) paintTo(event.clientX, event.clientY);
});
grid.addEventListener("pointerup", (event) => {
  if (stroke?.id !== event.pointerId) return;
  paintTo(event.clientX, event.clientY);
  stroke = null;
});
for (const eventName of ["pointercancel", "lostpointercapture"]) {
  grid.addEventListener(eventName, (event) => {
    if (stroke?.id === event.pointerId) stroke = null;
  });
}
grid.addEventListener("click", (event) => {
  const tile = liveTile(event.target);
  if (!tile || event.detail !== 0) return; // Pointer input is handled by the drag listeners.
  const id = Number(tile.dataset.card);
  setCard(id, !selected.has(id));
  renderSelection();
});

selectAll.addEventListener("click", () => {
  selected = new Set(remaining);
  renderSelection();
});
clearSelection.addEventListener("click", () => {
  selected.clear();
  renderSelection();
});
function reset() {
  game = newGame();
  selected.clear();
  renderGame();
}
byId("new-game").addEventListener("click", reset);
byId("open-rules").addEventListener("click", () => byId("rules").showModal());

async function revealAndMoveCard(face, travelTime) {
  const flight = document.createElement("div");
  flight.className = "flying-card on-deck";
  flight.setAttribute("aria-hidden", "true");
  const flip = document.createElement("div");
  const back = deckStack.cloneNode(true);
  back.removeAttribute("id");
  back.className = "card-back";
  const front = face.cloneNode(true);
  front.style.visibility = "";
  flip.append(back, front);
  flight.append(flip);
  deckStack.append(flight);
  try {
    const flipTime = 220;
    const revealTime = flipTime + 1000;
    currentAnimation = flip.animate([
      { transform: "rotateY(0deg)", easing: "ease-in-out" },
      { transform: "rotateY(180deg)", offset: flipTime / revealTime },
      { transform: "rotateY(180deg)" },
    ], { duration: revealTime, fill: "forwards" });
    await currentAnimation.finished;
    if (skipAnimation) return;

    const origin = flight.getBoundingClientRect();
    const target = face.getBoundingClientRect();
    const x = target.left + target.width / 2 - origin.left - origin.width / 2;
    const y = target.top + target.height / 2 - origin.top - origin.height / 2;
    Object.assign(flight.style, {
      left: `${origin.left}px`, top: `${origin.top}px`,
      width: `${origin.width}px`, height: `${origin.height}px`,
    });
    flight.classList.remove("on-deck");
    document.body.append(flight);
    currentAnimation = flight.animate([
      { transform: "translate(0, 0) scale(1)" },
      { transform: `translate(${x * 0.52}px, ${y * 0.52 - 18}px) scale(1.08)`, offset: 0.52 },
      { transform: `translate(${x}px, ${y}px) scale(${target.width / origin.width}, ${target.height / origin.height})` },
    ], { duration: travelTime * 1.25, easing: "ease-out", fill: "forwards" });
    await currentAnimation.finished;
  } finally {
    currentAnimation = null;
    flight.remove();
    face.style.visibility = "";
  }
}

async function animateDeal(next) {
  const table = deckStack.closest(".table");
  table.scrollIntoView({ block: "nearest" });
  const drawn = game.deck.slice(0, game.deck.length - next.deck.length);
  let player = game.player.length;
  let dealer = game.dealer.length;
  status.classList.remove("won");
  status.textContent = "Dealing cards…";
  for (const [index, id] of drawn.entries()) {
    const yours = index === next.lastDraw.passed;
    const hand = yours ? playerCards : dealerCards;
    const face = cardFace(id);
    face.style.visibility = "hidden";
    const slot = hand.querySelector(".empty-card");
    if (slot) slot.replaceWith(face);
    else hand.append(face);
    if (!yours) hand.scrollLeft = hand.scrollWidth;
    await revealAndMoveCard(face, yours ? 430 : Math.min(300, 3600 / drawn.length));
    if (skipAnimation) break;
    if (yours) player++;
    else dealer++;
    remaining.delete(id);
    selected.delete(id);
    tiles[id].setAttribute("aria-pressed", false);
    renderTile(id, yours ? "Your hand" : "Dealer");
    renderCounts(player, dealer);
  }
}

dealButton.addEventListener("click", async () => {
  if (dealing) {
    skipAnimation = true;
    currentAnimation?.finish();
    return;
  }
  if (dealButton.disabled) return;
  if (game.result) return reset();
  const next = deal(game, selected);
  if (!reducedMotion.matches && typeof deckStack.animate === "function") {
    dealing = true;
    grid.inert = true;
    renderSelection();
    try {
      await animateDeal(next);
    } catch (error) {
      // Finish the deal even if the browser interrupts an animation.
      console.warn("Card animation interrupted", error);
    } finally {
      dealing = false;
      skipAnimation = false;
      grid.inert = false;
    }
  }
  const dealerScroll = dealerCards.scrollLeft;
  game = next;
  renderGame();
  dealerCards.scrollLeft = dealerScroll;
});

renderGame();
