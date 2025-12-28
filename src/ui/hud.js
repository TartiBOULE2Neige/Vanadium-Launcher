export class HUD {
  constructor() {
    this.hud = document.getElementById('hud');
    this.prompt = document.getElementById('prompt');
    this.hotbar = document.getElementById('hotbar');
    this.staminaFill = document.querySelector('#stamina-bar .fill');
    this.noiseFill = document.querySelector('#noise-bar .fill');
    this.suspicionFill = document.querySelector('#suspicion-bar .fill');
    this.objectiveEl = document.getElementById('objective');
    this.crosshair = document.getElementById('crosshair');
  }

  show() { this.hud.classList.remove('hidden'); }
  hide() { this.hud.classList.add('hidden'); }

  setPrompt(text) {
    this.prompt.innerText = text || '';
  }

  setStamina(v) { this.staminaFill.style.width = `${Math.floor(v * 100)}%`; }
  setNoise(v) { this.noiseFill.style.width = `${Math.min(100, Math.floor(v*100))}%`; }
  setSuspicion(v) { this.suspicionFill.style.width = `${Math.min(100, Math.floor(v*100))}%`; }

  setObjective(text) {
    this.objectiveEl.innerText = text;
  }

  setHotbar(slots, active) {
    this.hotbar.innerHTML = '';
    slots.forEach((item, idx) => {
      const slot = document.createElement('div');
      slot.className = 'slot' + (idx === active ? ' active' : '');
      const key = document.createElement('div');
      key.className = 'key';
      key.innerText = idx + 1;
      slot.appendChild(key);
      const label = document.createElement('div');
      label.innerText = item ? item : 'Vide';
      slot.appendChild(label);
      this.hotbar.appendChild(slot);
    });
  }
}
