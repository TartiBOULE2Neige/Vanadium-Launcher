import { BABYLON } from './babylon.js';
import { SaveManager } from '../save/storage.js';
import { InputManager } from '../player/input.js';
import { PlayerController } from '../player/controller.js';
import { Inventory } from '../player/inventory.js';
import { HUD } from '../ui/hud.js';
import { Menu } from '../ui/menu.js';
import { AudioManager } from '../audio/audioManager.js';
import { WorldBuilder } from '../world/builder.js';
import { NeighborAI } from '../ai/neighbor.js';
import { HeatMap } from '../ai/heatMap.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.engine = new BABYLON.Engine(canvas, true, { stencil: false, preserveDrawingBuffer: true });
    this.scene = new BABYLON.Scene(this.engine);
    this.scene.gravity = new BABYLON.Vector3(0, -9.81, 0);
    this.scene.collisionsEnabled = true;
    this.saveManager = new SaveManager();
    this.state = this.saveManager.defaultState();
    this.input = new InputManager(canvas);
    this.hud = new HUD();
    this.menu = new Menu();
    this.audio = new AudioManager();
    this.world = new WorldBuilder(this.scene);
    this.inventory = new Inventory(this.state);
    this.heatMap = new HeatMap(this.state.heatMap);
    this.noiseLevel = 0;
    this.projectiles = [];
    this.objectiveMesh = null;
    this.shakeTime = 0;
  }

  boot() {
    const saved = this.saveManager.load();
    if (saved) this.state = saved;
    this._configureScene();
    this.input.attach();
    this.menu.init(this.state.options);
    this.menu.bind('play', () => this.newGame());
    this.menu.bind('continue', () => this.continueGame());
    this.menu.bind('quit', () => this._quit());
    this.menu.bind('backToMenu', () => this._backToMenu());
    this.menu.bind('resume', () => this.resume());
    this.menu.bind('save', () => this.save());
    this.menu.bind('options', (opts) => this.applyOptions(opts));
    this.menu.showMenu();
    this._wireGlobalInputs();
  }

  newGame() {
    this.state = this.saveManager.defaultState();
    this._resetScene();
    this._startGame();
  }

  continueGame() {
    const saved = this.saveManager.load();
    if (saved) this.state = saved;
    this._resetScene();
    this._startGame();
  }

  _resetScene() {
    this.scene.dispose();
    this.scene = new BABYLON.Scene(this.engine);
    this.scene.gravity = new BABYLON.Vector3(0, -9.81, 0);
    this.scene.collisionsEnabled = true;
    this.world = new WorldBuilder(this.scene);
    this.inventory = new Inventory(this.state);
    this.hud = new HUD();
  }

  _startGame() {
    this.world.build(this.state.doors);
    this.applyOptions(this.state.options);

    this.inventory.onChange = (slots, active) => {
      this.state.inventory = slots;
      this.state.activeSlot = active;
      this.hud.setHotbar(slots, active);
    };
    this.hud.setHotbar(this.inventory.slots, this.inventory.activeSlot);

    this.player = new PlayerController(this.scene, this.canvas, this.input, this.inventory, this.hud, this.state);
    this.player.init(this.state.player.position, this.state.player.rotationY);
    this.player.attachFlashlight();
    this.player.onInteract = () => this.handleInteraction();
    this.player.onNoise = (pos, level) => this._emitNoise(pos, level);

    this.heatMap = new HeatMap(this.state.heatMap);
    this.neighbor = new NeighborAI(this.scene, this.player, this.heatMap, this.audio, this.hud);
    this.neighbor.bindings = { onCapture: () => this._onCapture() };

    this._setupObjective();
    this._setupCollisionBoxes();

    this.hud.show();
    this.menu.hideMenu();
    this._runLoop();
  }

  _configureScene() {
    this.scene.clearColor = new BABYLON.Color4(0.04, 0.05, 0.08, 1);
  }

  _setupCollisionBoxes() {
    const walls = BABYLON.MeshBuilder.CreateBox('invisible-walls', { width: 70, height: 4, depth: 70 }, this.scene);
    walls.isVisible = false;
    walls.checkCollisions = true;
  }

  _setupObjective() {
    if (this.state.objective.collected) return;
    this.objectiveMesh = this.scene.meshes.find((m) => m.metadata?.itemType === 'Objective') || null;
    this.hud.setObjective('Voler le dossier dans le bureau du voisin.');
  }

  _runLoop() {
    this.engine.runRenderLoop(() => {
      const dt = this.engine.getDeltaTime() / 1000;
      this._update(dt);
      this.scene.render();
    });
  }

  _update(dt) {
    if (!this.player) return;
    this.player.update(dt, this.state.options);
    this._updateProjectiles(dt);
    this.neighbor.update(dt);
    this._updateUI(dt);
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const intensity = 0.2 * this.shakeTime;
      this.player.camera.position.x += (Math.random() - 0.5) * intensity;
      this.player.camera.position.y += (Math.random() - 0.5) * intensity * 0.5;
    }
    if (this.state.objective.collected && !this.state.objective.escaped) {
      const dist = BABYLON.Vector3.Distance(this.player.camera.position, new BABYLON.Vector3(-12, 1.5, -10));
      if (dist < 4) {
        this.state.objective.escaped = true;
        this.hud.setObjective('Mission accomplie !');
        this.save();
        this.menu.showMenu();
      }
    }
    this.state.player.position = {
      x: this.player.camera.position.x,
      y: this.player.camera.position.y,
      z: this.player.camera.position.z,
    };
    this.state.player.rotationY = this.player.camera.rotation.y;
    this.state.player.stamina = this.player.stamina;
    this.state.player.crouching = this.player.crouching;
    this.state.player.hidden = this.player.hidden;
  }

  _updateUI(dt) {
    const pick = this.player.interactRay();
    if (pick && pick.hit) {
      this.hud.setPrompt(pick.pickedMesh.metadata.prompt || 'Interagir (E)');
    } else {
      this.hud.setPrompt('');
    }
    this.noiseLevel = Math.max(0, this.noiseLevel - dt * 0.5);
    this.hud.setNoise(this.noiseLevel);
    this.hud.setStamina(this.player.stamina);
    if (this.state.objective.collected) {
      this.hud.setObjective(this.state.objective.escaped ? 'Mission accomplie !' : 'Fuir vers la maison.');
    }
  }

  _updateProjectiles(dt) {
    this.projectiles.forEach((p) => {
      p.velocity.y -= 9.81 * dt;
      p.mesh.position.addInPlace(p.velocity.scale(dt));
      if (p.mesh.position.y < 0.2) {
        this._emitNoise(p.mesh.position, 0.5);
        p.mesh.dispose();
        p.done = true;
      }
    });
    this.projectiles = this.projectiles.filter((p) => !p.done);
  }

  handleInteraction() {
    const pick = this.player.interactRay();
    if (!pick || !pick.hit) return;
    const meta = pick.pickedMesh.metadata || {};
    switch (meta.type) {
      case 'item':
        if (this.inventory.add(meta.itemType)) {
          pick.pickedMesh.dispose();
          if (meta.itemType === 'Objective') {
            this.state.objective.collected = true;
            this.hud.setObjective('Fuir vers la maison.');
          }
          this.audio.beep();
          this.save();
        }
        break;
      case 'door':
        const result = meta.ref.toggle(this.inventory, this.audio);
        this.state.doors[meta.ref.id] = meta.ref.serialize();
        if (result.opened) this.heatMap.record(meta.ref.id);
        this.save();
        break;
      case 'hide':
        if (this.player.hidden) {
          this.player.leaveHide();
        } else {
          this.player.hide(meta.spot);
        }
        break;
      case 'switch':
        const hemi = this.scene.lights.find((l) => l.name === 'hemi');
        if (hemi) hemi.intensity = hemi.intensity > 0.4 ? 0.2 : 0.8;
        this._emitNoise(pick.pickedMesh.position, 0.3);
        break;
      case 'radio':
        meta.playing = !meta.playing;
        this.audio.beep(220, 0.6, 'square');
        this._emitNoise(pick.pickedMesh.position, 0.6);
        break;
      case 'window':
        const dir = this.player.camera.getDirection(BABYLON.Axis.Z).scale(2.2);
        this.player.camera.position.addInPlace(dir);
        this.heatMap.record('window');
        this._emitNoise(pick.pickedMesh.position, 0.25);
        break;
      default:
        break;
    }
  }

  _emitNoise(position, level) {
    this.noiseLevel = Math.min(1, this.noiseLevel + level);
    this.neighbor?.onNoise(position, level + (this.state.options.volume * 0.1));
  }

  _wireGlobalInputs() {
    window.addEventListener('keydown', (e) => {
      if (!this.player) return;
      if (['Digit1','Digit2','Digit3','Digit4'].includes(e.code)) {
        const slot = parseInt(e.code.replace('Digit',''), 10) - 1;
        this.inventory.select(slot);
      }
      if (e.code === 'KeyF') {
        const active = this.inventory.useActive();
        if (active === 'Flashlight') this.player.toggleFlashlight();
      }
      if (e.code === 'KeyQ') {
        this._throwActive();
      }
      if (e.code === 'Escape') {
        this.menu.showPause();
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        const active = this.inventory.useActive();
        if (active === 'Rock') this._throwActive();
      }
    });
  }

  _throwActive() {
    const active = this.inventory.useActive();
    if (!active) return;
    if (active === 'Rock') {
      const mesh = BABYLON.MeshBuilder.CreateSphere('thrown-rock', { diameter: 0.3 }, this.scene);
      mesh.position = this.player.camera.position.add(this.player.camera.getDirection(BABYLON.Axis.Z).scale(1));
      mesh.material = new BABYLON.StandardMaterial('rock-mat', this.scene);
      mesh.material.diffuseColor = new BABYLON.Color3(0.4, 0.4, 0.45);
      const velocity = this.player.camera.getDirection(BABYLON.Axis.Z).scale(8).add(new BABYLON.Vector3(0, 2, 0));
      this.projectiles.push({ mesh, velocity });
      this.inventory.removeActive();
      this.save();
    } else if (active === 'Key' || active === 'Lockpick') {
      this.audio.beep(320, 0.2, 'triangle');
    }
  }

  save() {
    this.state.heatMap = this.heatMap.map;
    this.saveManager.save(this.state);
  }

  applyOptions(opts) {
    this.state.options = { ...this.state.options, ...opts };
    if (this.player?.camera) {
      this.player.camera.fov = BABYLON.Tools.ToRadians(this.state.options.fov);
    }
    this.engine.setHardwareScalingLevel(this.state.options.quality || 1);
    this.audio.setVolume(this.state.options.volume ?? 0.7);
    this.save();
  }

  resume() {
    this.menu.hidePause();
  }

  _onCapture() {
    const screamer = document.getElementById('screamer');
    screamer.classList.remove('hidden');
    this.shakeTime = 1.5;
    this.audio.alert();
    setTimeout(() => {
      screamer.classList.add('hidden');
      this.continueGame();
    }, 1500);
  }

  _backToMenu() {
    this.save();
    this.menu.hidePause();
    this.menu.showMenu();
    this.hud.hide();
  }

  _quit() {
    this.save();
    window.location.reload();
  }
}
