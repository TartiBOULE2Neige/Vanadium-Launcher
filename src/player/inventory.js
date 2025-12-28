export class Inventory {
  constructor(saveState) {
    this.slots = saveState.inventory || [null, null, null, null];
    this.activeSlot = saveState.activeSlot || 0;
    this.onChange = () => {};
  }

  select(slot) {
    this.activeSlot = slot;
    this.onChange(this.slots, this.activeSlot);
  }

  add(item) {
    const idx = this.slots.findIndex((i) => i === null);
    if (idx === -1) return false;
    this.slots[idx] = item;
    this.onChange(this.slots, this.activeSlot);
    return true;
  }

  useActive() {
    return this.slots[this.activeSlot];
  }

  removeActive() {
    this.slots[this.activeSlot] = null;
    this.onChange(this.slots, this.activeSlot);
  }

  removeByType(type) {
    const idx = this.slots.findIndex((i) => i === type);
    if (idx !== -1) {
      this.slots[idx] = null;
      this.onChange(this.slots, this.activeSlot);
      return true;
    }
    return false;
  }

  setState(slots, activeSlot) {
    this.slots = slots;
    this.activeSlot = activeSlot || 0;
    this.onChange(this.slots, this.activeSlot);
  }
}
