// cart.js — the sate cart: twice per round, at 50 and 26 seconds on the
// clock, a gerobak sate rolls across the back of the stage, pushed by its
// vendor, smoke curling off the grill. It never blocks a fighter — it is
// scenery with a pulse. While it passes, the crowd bounces higher and
// cheers; if a round ends in a KO while the cart is on screen, coins burst
// over the loser and the screen names the moment: KO DI DEPAN GEROBAK!

export class SateCart {
  constructor() { this.reset(); }

  reset() {
    this.active = false;   // the cart is on screen right now
    this.x = -280;         // centre x, off the left edge until it rolls in
    this.passesDone = 0;   // how many of this round's two passes finished
    this.nextAt = 50;      // clock reading that starts the next pass
    this.cheer = 0;        // frames of crowd cheering left
  }

  update(timeLeft, phase) {
    if (phase !== 'fight') return;
    if (!this.active && this.passesDone < 2 && timeLeft <= this.nextAt) {
      this.active = true;
      this.x = -280;
      this.cheer = 110;
    }
    if (this.active) {
      this.x += 3.4;
      if (this.x > 1560) {
        this.active = false;
        this.passesDone++;
        this.nextAt = this.passesDone === 1 ? 26 : -1;
      }
    }
    if (this.cheer > 0) this.cheer--;
  }
}
