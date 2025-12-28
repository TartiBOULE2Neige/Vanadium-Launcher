const STORAGE_KEY = 'vanadium_neighbor_save_v1';

export class SaveManager {
  constructor() {
    this.cache = null;
  }

  load() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    try {
      this.cache = JSON.parse(raw);
      return this.cache;
    } catch (e) {
      console.warn('Save corrompu, nouveau départ');
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
  }

  save(state) {
    this.cache = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  wipe() {
    this.cache = null;
    localStorage.removeItem(STORAGE_KEY);
  }

  defaultState() {
    return {
      player: {
        position: { x: 0, y: 1.7, z: 0 },
        rotationY: 0,
        stamina: 1,
        crouching: false,
        hidden: false,
      },
      inventory: [null, null, null, null],
      activeSlot: 0,
      doors: {},
      options: {
        sensitivity: 0.6,
        volume: 0.7,
        fov: 75,
        quality: 1,
      },
      objective: {
        collected: false,
        escaped: false,
      },
      heatMap: {},
      neighbor: {
        suspicion: 0,
        lastSeen: null,
      }
    };
  }
}
