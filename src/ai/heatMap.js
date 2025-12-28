export class HeatMap {
  constructor(state) {
    this.map = state || {};
  }

  record(entryId) {
    this.map[entryId] = (this.map[entryId] || 0) + 1;
  }

  coolDown(dt = 0.01) {
    Object.keys(this.map).forEach((key) => {
      this.map[key] = Math.max(0, this.map[key] - dt);
    });
  }

  weight(entryId) {
    return 1 + (this.map[entryId] || 0);
  }
}
