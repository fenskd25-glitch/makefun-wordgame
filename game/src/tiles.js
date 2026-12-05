(function () {
  "use strict";
  const game = globalThis.Letterstorm;

  function shuffle(items, random = Math.random) {
    const mixed = items.slice();
    for (let i = mixed.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
    }
    return mixed;
  }

  function makeTiles(word, random = Math.random) {
    const letters = Array.from(word, (letter, id) => ({ id, letter, pinned: false }));
    const bank = shuffle(letters, random);
    if (bank.map(tile => tile.letter).join("") === word) bank.push(bank.shift());
    return { bank, answer: Array(word.length).fill(null) };
  }

  function placeTile(tiles, id) {
    const slot = tiles.answer.indexOf(null);
    const index = tiles.bank.findIndex(tile => tile.id === id);
    if (slot < 0 || index < 0) return false;
    tiles.answer[slot] = tiles.bank.splice(index, 1)[0];
    return true;
  }

  function togglePin(tiles, slot) {
    const tile = tiles.answer[slot];
    if (!tile) return false;
    tile.pinned = !tile.pinned;
    return tile.pinned;
  }

  function undoTile(tiles) {
    for (let slot = tiles.answer.length - 1; slot >= 0; slot -= 1) {
      const tile = tiles.answer[slot];
      if (tile && !tile.pinned) {
        tiles.answer[slot] = null;
        tiles.bank.push(tile);
        return true;
      }
    }
    return false;
  }

  function blowLooseTiles(tiles, random = Math.random) {
    let returned = 0;
    tiles.answer.forEach((tile, slot) => {
      if (tile && !tile.pinned) {
        tiles.bank.push(tile);
        tiles.answer[slot] = null;
        returned += 1;
      }
    });
    tiles.bank = shuffle(tiles.bank, random);
    return returned;
  }

  function answerText(tiles) {
    return tiles.answer.map(tile => tile ? tile.letter : "_").join("");
  }

  function countPins(tiles) {
    return tiles.answer.filter(tile => tile && tile.pinned).length;
  }

  Object.assign(game, { shuffle, makeTiles, placeTile, togglePin, undoTile, blowLooseTiles, answerText, countPins });
}());
