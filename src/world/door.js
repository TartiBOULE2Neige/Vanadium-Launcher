import { BABYLON } from '../core/babylon.js';

export class Door {
  constructor(scene, id, position, options = {}) {
    this.scene = scene;
    this.id = id;
    this.locked = options.locked ?? false;
    this.heat = options.heat || 0;
    this.open = options.open ?? false;
    this.noiseLevel = options.noiseLevel || 0.25;
    this.mesh = this._createMesh(position, options.color || new BABYLON.Color3(0.35, 0.35, 0.4));
    this.mesh.metadata = { interactable: true, type: 'door', ref: this };
    this.pivot = new BABYLON.TransformNode(`${id}-pivot`, scene);
    this.mesh.parent = this.pivot;
    this.pivot.position = position;
    this.setOpen(this.open, true);
  }

  _createMesh(position, color) {
    const door = BABYLON.MeshBuilder.CreateBox(`${this.id}-mesh`, { width: 1, height: 2.2, depth: 0.08 }, this.scene);
    door.position = position;
    const mat = new BABYLON.StandardMaterial(`${this.id}-mat`, this.scene);
    mat.diffuseColor = color;
    door.material = mat;
    door.checkCollisions = true;
    return door;
  }

  toggle(inventory, audio) {
    if (this.locked) {
      if (inventory.removeByType('Key')) {
        this.locked = false;
        audio?.beep(660, 0.25, 'triangle');
      } else if (inventory.useActive() === 'Lockpick') {
        this.locked = false;
        inventory.removeActive();
        audio?.beep(520, 0.25, 'triangle');
      } else {
        audio?.beep(120, 0.25, 'square');
        return { opened: false, locked: true };
      }
    }
    this.setOpen(!this.open);
    if (audio) audio.swoosh();
    return { opened: this.open, locked: this.locked };
  }

  setOpen(open, instant = false) {
    this.open = open;
    const target = open ? Math.PI / 2 : 0;
    if (instant) {
      this.mesh.rotation.y = target;
    } else {
      BABYLON.Animation.CreateAndStartAnimation(`${this.id}-anim`, this.mesh, 'rotation.y', 30, 12, this.mesh.rotation.y, target, BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT);
    }
  }

  serialize() {
    return { open: this.open, locked: this.locked, heat: this.heat };
  }
}
