import { BABYLON } from '../core/babylon.js';
import { Door } from './door.js';
import { spawnItem } from './items.js';

export class WorldBuilder {
  constructor(scene) {
    this.scene = scene;
    this.doors = new Map();
    this.entryPoints = [];
    this.hidingSpots = [];
    this.lightSwitches = [];
    this.radio = null;
  }

  build(savedDoors = {}) {
    this._setupLighting();
    this._createGround();
    this._createRoad();
    this._buildPlayerHouse();
    this._buildNeighborHouse(savedDoors);
    this._spawnProps();
  }

  _setupLighting() {
    const hemi = new BABYLON.HemisphericLight('hemi', new BABYLON.Vector3(0, 1, 0), this.scene);
    hemi.intensity = 0.8;
    const dir = new BABYLON.DirectionalLight('sun', new BABYLON.Vector3(-0.5, -1, 0.5), this.scene);
    dir.position = new BABYLON.Vector3(20, 30, -20);
    dir.intensity = 0.5;
  }

  _createGround() {
    const ground = BABYLON.MeshBuilder.CreateGround('ground', { width: 80, height: 80 }, this.scene);
    ground.checkCollisions = true;
    const mat = new BABYLON.StandardMaterial('ground-mat', this.scene);
    mat.diffuseColor = new BABYLON.Color3(0.2, 0.35, 0.2);
    ground.material = mat;
  }

  _createRoad() {
    const road = BABYLON.MeshBuilder.CreateBox('road', { width: 8, depth: 80, height: 0.1 }, this.scene);
    road.position.y = 0.05;
    const mat = new BABYLON.StandardMaterial('road-mat', this.scene);
    mat.diffuseColor = new BABYLON.Color3(0.15, 0.15, 0.17);
    road.material = mat;
    road.checkCollisions = true;
  }

  _buildPlayerHouse() {
    const base = BABYLON.MeshBuilder.CreateBox('player-house', { width: 8, height: 3, depth: 6 }, this.scene);
    base.position = new BABYLON.Vector3(-12, 1.5, -10);
    base.material = this._plainMaterial('#3d5260');
    base.checkCollisions = true;

    const bed = BABYLON.MeshBuilder.CreateBox('bed', { width: 2, height: 0.8, depth: 1.2 }, this.scene);
    bed.position = base.position.add(new BABYLON.Vector3(0, -0.6, 1.4));
    bed.material = this._plainMaterial('#5f5a66');
    bed.metadata = { interactable: true, type: 'hide', prompt: 'Se cacher sous le lit', spot: { position: bed.position.clone() } };
    this.hidingSpots.push(bed);
  }

  _buildNeighborHouse(savedDoors) {
    const house = BABYLON.MeshBuilder.CreateBox('neighbor-house', { width: 12, height: 4, depth: 10 }, this.scene);
    house.position = new BABYLON.Vector3(14, 2, 6);
    house.material = this._plainMaterial('#6a4f4b');
    house.checkCollisions = true;

    const roof = BABYLON.MeshBuilder.CreateBox('roof', { width: 12.2, height: 1, depth: 10.2 }, this.scene);
    roof.position = house.position.add(new BABYLON.Vector3(0, 2.5, 0));
    roof.material = this._plainMaterial('#433');

    const interior = BABYLON.MeshBuilder.CreateBox('neighbor-interior', { width: 10.5, height: 3.2, depth: 8.5 }, this.scene);
    interior.position = house.position.add(new BABYLON.Vector3(0, -0.1, 0));
    interior.isPickable = false;
    interior.material = this._plainMaterial('#704945', 0.7);

    const doorFront = new Door(this.scene, 'front-door', house.position.add(new BABYLON.Vector3(6, -1, -2)), {
      locked: savedDoors['front-door']?.locked ?? true,
      open: savedDoors['front-door']?.open ?? false,
      heat: savedDoors['front-door']?.heat || 0,
    });
    this.doors.set('front-door', doorFront);
    this.entryPoints.push({ id: 'front-door', position: doorFront.mesh.position });

    const doorBack = new Door(this.scene, 'back-door', house.position.add(new BABYLON.Vector3(-6, -1, 2)), {
      locked: savedDoors['back-door']?.locked ?? false,
      open: savedDoors['back-door']?.open ?? false,
      heat: savedDoors['back-door']?.heat || 0,
      color: new BABYLON.Color3(0.3,0.5,0.45),
    });
    this.doors.set('back-door', doorBack);
    this.entryPoints.push({ id: 'back-door', position: doorBack.mesh.position });

    const windowEntry = BABYLON.MeshBuilder.CreatePlane('window-entry', { width: 1.5, height: 1.5 }, this.scene);
    windowEntry.position = house.position.add(new BABYLON.Vector3(0, 0.6, -5));
    windowEntry.rotation.y = Math.PI;
    windowEntry.isPickable = true;
    windowEntry.metadata = { interactable: true, type: 'window', prompt: 'Passer par la fenêtre' };
    this.entryPoints.push({ id: 'window', position: windowEntry.position });

    this._createRooms(house.position);
  }

  _createRooms(origin) {
    const mat = this._plainMaterial('#4f3d3b', 0.9);
    const corridor = BABYLON.MeshBuilder.CreateBox('corridor', { width: 2, height: 2.5, depth: 6 }, this.scene);
    corridor.position = origin.add(new BABYLON.Vector3(0, -0.4, 0));
    corridor.material = mat;
    corridor.checkCollisions = true;

    const office = BABYLON.MeshBuilder.CreateBox('office', { width: 3.5, height: 2.5, depth: 3 }, this.scene);
    office.position = origin.add(new BABYLON.Vector3(-3, -0.4, 2));
    office.material = this._plainMaterial('#5b4744', 0.9);
    office.checkCollisions = true;

    const closet = BABYLON.MeshBuilder.CreateBox('closet', { width: 1, height: 2, depth: 1 }, this.scene);
    closet.position = office.position.add(new BABYLON.Vector3(1.2, -0.1, 0));
    closet.material = this._plainMaterial('#39383f');
    closet.metadata = { interactable: true, type: 'hide', prompt: 'Se cacher dans le placard', spot: { position: closet.position.clone() } };
    this.hidingSpots.push(closet);

    const radio = BABYLON.MeshBuilder.CreateBox('radio', { width: 0.6, height: 0.4, depth: 0.3 }, this.scene);
    radio.position = office.position.add(new BABYLON.Vector3(-0.8, 1, 0));
    radio.material = this._plainMaterial('#9b8c6b');
    radio.metadata = { interactable: true, type: 'radio', prompt: 'Eteindre/Allumer la radio', playing: true };
    this.radio = radio;

    const lightSwitch = BABYLON.MeshBuilder.CreateBox('light-switch', { width: 0.2, height: 0.4, depth: 0.05 }, this.scene);
    lightSwitch.position = origin.add(new BABYLON.Vector3(-1.5, 0.5, -2.9));
    lightSwitch.material = this._plainMaterial('#d5d5d5');
    lightSwitch.metadata = { interactable: true, type: 'switch', prompt: 'Interrupteur' };
    this.lightSwitches.push(lightSwitch);
  }

  _spawnProps() {
    spawnItem(this.scene, 'Key', new BABYLON.Vector3(-12, 1.2, -10));
    spawnItem(this.scene, 'Rock', new BABYLON.Vector3(0, 0.3, 0));
    spawnItem(this.scene, 'Lockpick', new BABYLON.Vector3(15, 1.2, 8));
    spawnItem(this.scene, 'Flashlight', new BABYLON.Vector3(-10, 1.2, -8));
    spawnItem(this.scene, 'Objective', new BABYLON.Vector3(11, 1.5, 8));
  }

  _plainMaterial(hex, alpha = 1) {
    const mat = new BABYLON.StandardMaterial(`mat-${hex}`, this.scene);
    const color = BABYLON.Color3.FromHexString(hex);
    mat.diffuseColor = color;
    mat.alpha = alpha;
    return mat;
  }
}
