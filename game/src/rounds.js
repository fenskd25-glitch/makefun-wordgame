(function () {
  "use strict";
  const game = globalThis.Letterstorm;
  const ROUND_MS = 30000;
  const GUST_MS = 6000;
  const ROUND_COUNT = 10;

  class StormSession {
    constructor(random = Math.random) {
      this.random = random;
      this.deck = game.shuffle(game.words, random).slice(0, ROUND_COUNT);
      this.results = [];
      this.score = 0;
      this.streak = 0;
      this.bestStreak = 0;
      this.round = null;
    }

    startRound(now) {
      if (this.results.length === ROUND_COUNT) return false;
      const entry = this.deck[this.results.length];
      this.round = {
        entry,
        tiles: game.makeTiles(entry.word, this.random),
        status: "playing",
        deadline: now + ROUND_MS,
        nextGust: now + GUST_MS,
        gustCount: 0
      };
      return true;
    }

    advanceTime(now) {
      const round = this.round;
      if (round.status !== "playing") return null;
      if (now >= round.deadline) {
        this.finish(false, now);
        return "timeout";
      }
      if (now >= round.nextGust) {
        round.returned = game.blowLooseTiles(round.tiles, this.random);
        round.gustCount += 1;
        round.nextGust += (Math.floor((now - round.nextGust) / GUST_MS) + 1) * GUST_MS;
        return "gust";
      }
      return null;
    }

    place(id, now) {
      this.advanceTime(now);
      const round = this.round;
      if (round.status !== "playing" || !game.placeTile(round.tiles, id)) return false;
      if (game.answerText(round.tiles) === round.entry.word) this.finish(true, now);
      return true;
    }

    finish(correct, now) {
      const round = this.round;
      const seconds = Math.max(0, Math.floor((round.deadline - now) / 1000));
      this.streak = correct ? this.streak + 1 : 0;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      const bonus = correct ? 10 * (this.streak - 1) : 0;
      const basePoints = correct ? 40 : 0;
      const letterPoints = correct ? 5 * round.entry.word.length : 0;
      const timePoints = correct ? seconds : 0;
      const points = basePoints + letterPoints + timePoints + bonus;
      this.score += points;
      round.status = correct ? "solved" : "missed";
      this.results.push({ ...round.entry, correct, points, seconds, bonus, basePoints, letterPoints, timePoints });
    }
  }

  Object.assign(game, { StormSession, ROUND_MS, GUST_MS, ROUND_COUNT });
}());
