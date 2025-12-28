import { Game } from './core/game.js';

const canvas = document.getElementById('game-canvas');
const game = new Game(canvas);
window.__game = game;

window.addEventListener('DOMContentLoaded', () => {
  game.boot();
});
