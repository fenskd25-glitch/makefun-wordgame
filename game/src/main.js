(function () {
  "use strict";
  const game = globalThis.Letterstorm;
  const byId = id => document.getElementById(id);
  const ui = Object.fromEntries([
    "start-screen", "play-screen", "end-screen", "start-button", "replay-button",
    "round-label", "score", "streak", "seconds", "wind-clock", "time-meter", "time-fill",
    "board", "word-length", "clue", "answer", "bank", "feedback", "pin-count", "score-breakdown", "undo-button", "next-button",
    "final-score", "best-streak", "solved-count", "results"
  ].map(id => [id, byId(id)]));
  let session = null;
  let screen = "start";

  function showScreen(name) {
    screen = name;
    ["start", "play", "end"].forEach(key => { ui[key + "-screen"].hidden = key !== name; });
  }

  function say(text, tone = "neutral") {
    ui.feedback.textContent = text;
    ui.feedback.dataset.tone = tone;
    ui["score-breakdown"].textContent = "";
  }

  function tileButton(tile, slot) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tile" + (tile.pinned ? " pinned" : "");
    button.textContent = tile.letter;
    button.disabled = session.round.status !== "playing";
    if (slot === null) {
      button.dataset.tileId = String(tile.id);
      button.setAttribute("aria-label", "Place " + tile.letter);
    } else {
      button.dataset.slot = String(slot);
      button.setAttribute("aria-pressed", String(tile.pinned));
      button.setAttribute("aria-label", (tile.pinned ? "Unpin " : "Pin ") + tile.letter + " in slot " + (slot + 1));
      if (tile.pinned) {
        const label = document.createElement("small");
        label.textContent = "PIN";
        button.append(label);
      }
    }
    return button;
  }

  function renderTiles() {
    const round = session.round;
    ui.answer.replaceChildren(...round.tiles.answer.map((tile, slot) => {
      if (tile) return tileButton(tile, slot);
      const empty = document.createElement("span");
      empty.className = "tile empty";
      empty.textContent = String(slot + 1);
      empty.setAttribute("aria-label", "Empty slot " + (slot + 1));
      return empty;
    }));
    ui.bank.replaceChildren(...round.tiles.bank.map(tile => tileButton(tile, null)));
    const pins = game.countPins(round.tiles);
    ui["pin-count"].textContent = pins + (pins === 1 ? " pin" : " pins") + " · click to pin / unpin";
    ui["undo-button"].disabled = round.status !== "playing" || !round.tiles.answer.some(tile => tile && !tile.pinned);
    ui.score.textContent = String(session.score);
    ui.streak.textContent = String(session.streak);
    ui["next-button"].hidden = round.status === "playing";
    ui["next-button"].textContent = session.results.length === game.ROUND_COUNT ? "See results →" : "Next round →";
  }

  function renderClock(now) {
    const round = session.round;
    const left = round.status === "playing" ? Math.max(0, round.deadline - now) : session.results.at(-1).seconds * 1000;
    ui.seconds.textContent = Math.ceil(left / 1000) + "s";
    ui["time-fill"].style.width = (left / game.ROUND_MS * 100) + "%";
    ui["time-meter"].setAttribute("aria-valuenow", String(Math.ceil(left / 1000)));
    ui["time-meter"].classList.toggle("urgent", left <= 6000);
    ui["wind-clock"].textContent = round.status === "playing" ? "Gust in " + (Math.max(0, round.nextGust - now) / 1000).toFixed(1) + "s" : "Round complete";
  }

  function showSettlement() {
    const result = session.results.at(-1);
    if (result.correct) {
      say(result.word + " — caught! +" + result.points + " points", "win");
      ui["score-breakdown"].textContent = result.basePoints + " base + " + result.letterPoints + " letters + " + result.timePoints + " time + " + result.bonus + " streak";
    } else say("Time's up. The word was " + result.word + ". Streak reset.", "miss");
    renderTiles();
  }

  function tick(now = performance.now()) {
    if (screen !== "play") return;
    const event = session.advanceTime(now);
    if (event === "timeout") showSettlement();
    if (event === "gust") {
      const returned = session.round.returned;
      const pins = game.countPins(session.round.tiles);
      say("WHOOSH! " + returned + (returned === 1 ? " letter swept back. " : " letters swept back. ") + pins + (pins === 1 ? " pin held." : " pins held."), "gust");
      ui.board.classList.remove("gusting");
      void ui.board.offsetWidth;
      ui.board.classList.add("gusting");
      renderTiles();
    }
    renderClock(now);
  }

  function beginRound() {
    const now = performance.now();
    session.startRound(now);
    showScreen("play");
    ui["round-label"].textContent = "ROUND " + String(session.results.length + 1).padStart(2, "0") + " / 10";
    ui.clue.textContent = session.round.entry.clue;
    ui["word-length"].textContent = session.round.entry.word.length + " LETTERS";
    say("Build the word. Pin the letters you want to keep.");
    renderTiles();
    renderClock(now);
  }

  function startGame() {
    session = new game.StormSession();
    beginRound();
  }

  function place(id) {
    const now = performance.now();
    tick(now);
    if (session.round.status !== "playing") return;
    if (!session.place(id, now)) return;
    if (session.round.status === "solved") showSettlement();
    else if (!session.round.tiles.answer.includes(null)) say("Not quite. Unpin and undo a letter, then try again.");
    else say("Letter placed. Click it to pin before the next gust.");
    renderTiles();
    renderClock(now);
  }

  function undo() {
    tick();
    if (session.round.status !== "playing") return;
    const changed = game.undoTile(session.round.tiles);
    say(changed ? "Last loose letter returned to the bank." : "Only pins remain. Click one to unpin it first.");
    renderTiles();
  }

  function showResults() {
    showScreen("end");
    ui["final-score"].textContent = String(session.score);
    ui["best-streak"].textContent = String(session.bestStreak);
    ui["solved-count"].textContent = session.results.filter(result => result.correct).length + " / 10";
    ui.results.replaceChildren(...session.results.map((result, index) => {
      const row = document.createElement("tr");
      const number = document.createElement("td");
      number.textContent = String(index + 1).padStart(2, "0");
      const word = document.createElement("td");
      const title = document.createElement("strong");
      title.textContent = result.word;
      const clue = document.createElement("small");
      clue.textContent = result.clue;
      word.append(title, clue);
      const status = document.createElement("td");
      status.textContent = result.correct ? "✓ Solved" : "— Missed";
      status.className = result.correct ? "result-win" : "result-miss";
      const points = document.createElement("td");
      points.textContent = "+" + result.points;
      if (result.correct) {
        const detail = document.createElement("small");
        detail.textContent = result.seconds + "s left · +" + result.bonus + " streak";
        points.append(detail);
      }
      row.append(number, word, status, points);
      return row;
    }));
  }

  function nextRound() {
    if (session.round.status === "playing") return;
    if (session.results.length === game.ROUND_COUNT) showResults();
    else beginRound();
  }

  ui["start-button"].addEventListener("click", startGame);
  ui["replay-button"].addEventListener("click", startGame);
  ui["next-button"].addEventListener("click", nextRound);
  ui["undo-button"].addEventListener("click", undo);
  ui.bank.addEventListener("click", event => {
    const button = event.target.closest("button[data-tile-id]");
    if (button) place(Number(button.dataset.tileId));
  });
  ui.answer.addEventListener("click", event => {
    const button = event.target.closest("button[data-slot]");
    if (!button) return;
    tick();
    if (session.round.status !== "playing") return;
    const pinned = game.togglePin(session.round.tiles, Number(button.dataset.slot));
    say(pinned ? "Pinned. This letter will hold its place in the wind." : "Unpinned. This letter can move again.");
    renderTiles();
  });
  document.addEventListener("keydown", event => {
    if (screen !== "play" || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Enter" && session.round.status !== "playing") {
      event.preventDefault();
      nextRound();
    } else if (event.key === "Backspace") {
      event.preventDefault();
      undo();
    } else if (/^[a-z]$/i.test(event.key)) {
      event.preventDefault();
      tick();
      if (session.round.status !== "playing") return;
      const tile = session.round.tiles.bank.find(item => item.letter === event.key.toUpperCase());
      if (tile) place(tile.id);
      else say("No loose " + event.key.toUpperCase() + " in the bank. Undo a letter to move it.");
    }
  });
  setInterval(() => tick(), 100);
}());
