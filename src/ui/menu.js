export class Menu {
  constructor() {
    this.menu = document.getElementById('menu');
    this.pause = document.getElementById('pause');
    this.options = document.getElementById('options');
    this.bindings = {};
  }

  bind(event, fn) { this.bindings[event] = fn; }

  init(optionsState) {
    document.getElementById('btn-play').onclick = () => this.bindings.play?.();
    document.getElementById('btn-continue').onclick = () => this.bindings.continue?.();
    document.getElementById('btn-quit').onclick = () => this.bindings.quit?.();
    document.getElementById('btn-options').onclick = () => this.showOptions(optionsState);
    document.getElementById('btn-resume').onclick = () => this.hidePause();
    document.getElementById('btn-back-menu').onclick = () => this.bindings.backToMenu?.();
    document.getElementById('btn-save').onclick = () => this.bindings.save?.();
    document.getElementById('btn-options-pause').onclick = () => this.showOptions(optionsState, true);
    document.getElementById('btn-options-close').onclick = () => this.hideOptions();
    document.getElementById('btn-options-apply').onclick = () => this.applyOptions();
  }

  showMenu() { this.menu.classList.remove('hidden'); }
  hideMenu() { this.menu.classList.add('hidden'); }
  showPause() { this.pause.classList.remove('hidden'); }
  hidePause() { this.pause.classList.add('hidden'); this.bindings.resume?.(); }
  showOptions(state, stayOpen = false) {
    this.options.classList.remove('hidden');
    document.getElementById('opt-sensi').value = state.sensitivity;
    document.getElementById('opt-volume').value = state.volume;
    document.getElementById('opt-fov').value = state.fov;
    document.getElementById('opt-quality').value = state.quality;
    this.options.dataset.stay = stayOpen ? '1' : '0';
  }
  hideOptions() {
    this.options.classList.add('hidden');
    if (this.options.dataset.stay === '1') this.showPause();
  }

  applyOptions() {
    const state = {
      sensitivity: parseFloat(document.getElementById('opt-sensi').value),
      volume: parseFloat(document.getElementById('opt-volume').value),
      fov: parseFloat(document.getElementById('opt-fov').value),
      quality: parseFloat(document.getElementById('opt-quality').value),
    };
    this.bindings.options?.(state);
    this.hideOptions();
  }
}
