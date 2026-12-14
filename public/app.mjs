import { CARDS, SUITS, HAND_NAMES, deal, newGame } from "./game.mjs";

const byId = (id) => document.getElementById(id);
const grid = byId("deck-grid");
const dealButton = byId("deal");
const selectAll = byId("select-all");
const clearSelection = byId("clear-selection");
const status = byId("table-status");

let game = newGame();
let selected = new Set();
let remaining = new Set(game.deck);
let stroke = null;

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
  selectAll.disabled = finished || selected.size === remaining.size;
  clearSelection.disabled = finished || selected.size === 0;
  dealButton.disabled = !finished && selected.size === 0;
  dealButton.firstChild.textContent = finished ? "Play again " : "Deal ";
}

function placeholder() {
  const slot = document.createElement("span");
  slot.className = "empty-card";
  slot.textContent = "◇";
  slot.setAttribute("aria-hidden", "true");
  return slot;
}

function renderGame() {
  remaining = new Set(game.deck);
  selected = new Set([...selected].filter((id) => remaining.has(id)));
  tiles.forEach((tile, id) => {
    tile.classList.toggle("drawn", !remaining.has(id));
    tile.disabled = !remaining.has(id) || Boolean(game.result);
    const owner = game.player.includes(id) ? "Your hand" : "Dealer";
    tile.title = cardLabel(CARDS[id]) + (remaining.has(id) ? "" : ` · ${owner}`);
  });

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
  byId("player-cards").replaceChildren(...player);
  byId("dealer-cards").replaceChildren(...(game.dealer.length
    ? game.dealer.map((id) => cardFace(id))
    : [placeholder()]));
  byId("player-count").textContent = `${game.player.length} / 5`;
  byId("dealer-count").textContent = `${game.dealer.length} card${game.dealer.length === 1 ? "" : "s"}`;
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
  return tile && grid.contains(tile) && !tile.disabled ? tile : null;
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
dealButton.addEventListener("click", () => {
  if (game.result) return reset();
  game = deal(game, selected);
  renderGame();
});

renderGame();
