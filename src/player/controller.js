import { BABYLON } from '../core/babylon.js';

export class PlayerController {
  constructor(scene, canvas, input, inventory, hud, saveState) {
    this.scene = scene;
    this.canvas = canvas;
    this.input = input;
    this.inventory = inventory;
    this.hud = hud;
    this.camera = new BABYLON.UniversalCamera('playerCam', new BABYLON.Vector3(0, 1.7, -5), scene);
    this.camera.minZ = 0.1;
    this.camera.inertia = 0;
    this.camera.angularSensibility = 2500;
    this.camera.speed = 0.1;
    this.camera.attachControl(canvas, true);
    this.gravity = -9.81;
    this.velocityY = 0;
    this.isGrounded = false;
    this.walkSpeed = 4.5;
    this.sprintMultiplier = 1.45;
    this.crouchMultiplier = 0.55;
    this.jumpForce = 5.5;
    this.stamina = saveState.player.stamina || 1;
    this.crouching = saveState.player.crouching || false;
    this.hidden = saveState.player.hidden || false;
    this.flashlight = null;
    this.flashlightOn = false;
    this.onInteract = () => {};
    this.onNoise = () => {};
    this.onEntry = () => {};
    this.lastStepNoise = 0;
    this.interactHeld = false;
  }

  init(position, rotationY) {
    this.camera.position = new BABYLON.Vector3(position.x, position.y, position.z);
    this.camera.rotation.y = rotationY;
    this.camera.checkCollisions = true;
    this.camera.applyGravity = true;
    this.camera.ellipsoid = new BABYLON.Vector3(0.5, 0.9, 0.5);
  }

  attachFlashlight() {
    this.flashlight = new BABYLON.SpotLight('flashlight', new BABYLON.Vector3(0, 0, 0), new BABYLON.Vector3(0, 0, 1), Math.PI / 3, 5, this.scene);
    this.flashlight.diffuse = new BABYLON.Color3(1, 1, 0.9);
    this.flashlight.specular = new BABYLON.Color3(0.3, 0.3, 0.3);
    this.flashlight.range = 25;
    this.flashlight.intensity = 0.8;
    this.flashlight.parent = this.camera;
    this.flashlight.setEnabled(false);
  }

  update(dt, options) {
    const move = this._getMoveVector();
    const mouse = this.input.consumeMouse();
    const sens = options.sensitivity || 0.6;
    this.camera.rotation.y -= mouse.dx * sens * 0.0015;
    this.camera.rotation.x -= mouse.dy * sens * 0.0015;
    this.camera.rotation.x = BABYLON.Scalar.Clamp(this.camera.rotation.x, -Math.PI/2+0.1, Math.PI/2-0.1);

    const speedMultiplier = this._getSpeedMultiplier();
    const moveDir = this._calculateMovement(move, speedMultiplier, dt);
    this._applyGravity(dt);
    const displacement = moveDir.add(new BABYLON.Vector3(0, this.velocityY * dt, 0));
    this.camera.moveWithCollisions(displacement);
    this._updateGrounded();
    this._updateFlashlight();
    this._updateNoise(moveDir.length(), dt, speedMultiplier);

    if (this.input.isDown('Space') && this.isGrounded && !this.hidden) {
      this.velocityY = this.jumpForce;
      this.isGrounded = false;
      this.onNoise(this.camera.position.clone(), 0.4);
    }

    if (this.input.isDown('KeyE')) {
      if (!this.interactHeld) {
        this.onInteract();
        this.interactHeld = true;
      }
    } else {
      this.interactHeld = false;
    }
  }

  _getMoveVector() {
    return {
      forward: this.input.isDown('KeyW') ? 1 : this.input.isDown('KeyS') ? -1 : 0,
      right: this.input.isDown('KeyD') ? 1 : this.input.isDown('KeyA') ? -1 : 0,
    };
  }

  _getSpeedMultiplier() {
    let mult = 1;
    const sprinting = this.input.isDown('ShiftLeft') && !this.crouching && !this.hidden;
    if (sprinting && this.stamina > 0.1) {
      mult *= this.sprintMultiplier;
      this.stamina = Math.max(0, this.stamina - 0.25 * (1/60));
    } else {
      this.stamina = Math.min(1, this.stamina + 0.18 * (1/60));
    }

    if (this.input.isDown('ControlLeft')) {
      this.crouching = true;
    } else if (!this.hidden) {
      this.crouching = false;
    }

    if (this.crouching) mult *= this.crouchMultiplier;
    return mult;
  }

  _calculateMovement(move, multiplier, dt) {
    const forward = this.camera.getDirection(BABYLON.Axis.Z);
    const right = this.camera.getDirection(BABYLON.Axis.X);
    const dir = forward.scale(move.forward).add(right.scale(move.right));
    const speed = this.walkSpeed * multiplier * dt;
    dir.y = 0;
    return dir.normalize().scale(speed || 0);
  }

  _applyGravity(dt) {
    if (this.isGrounded && this.velocityY <= 0) {
      this.velocityY = -1;
    } else {
      this.velocityY += this.gravity * dt;
    }
  }

  _updateGrounded() {
    const ray = new BABYLON.Ray(this.camera.position, new BABYLON.Vector3(0, -1, 0), 1.1);
    const hit = this.scene.pickWithRay(ray, (m) => m.isPickable !== false);
    this.isGrounded = hit && hit.hit;
    if (this.isGrounded && this.camera.position.y < 1.2) {
      this.camera.position.y = 1.2;
    }
  }

  _updateFlashlight() {
    if (!this.flashlight) return;
    this.flashlight.setEnabled(this.flashlightOn);
  }

  _updateNoise(speed, dt, multiplier) {
    const moving = speed > 0.01;
    let noise = 0;
    if (moving) {
      noise += 0.1 * multiplier;
      if (multiplier > 1.2) noise += 0.15;
      if (this.crouching) noise *= 0.5;
    }
    if (noise > 0.01) {
      this.lastStepNoise += dt;
      if (this.lastStepNoise > 0.5) {
        this.onNoise(this.camera.position.clone(), noise);
        this.lastStepNoise = 0;
      }
    } else {
      this.lastStepNoise = 0;
    }
  }

  toggleFlashlight() {
    if (!this.flashlight) return;
    this.flashlightOn = !this.flashlightOn;
  }

  interactRay() {
    const origin = this.camera.position;
    const forward = this.camera.getDirection(BABYLON.Axis.Z);
    const ray = new BABYLON.Ray(origin, forward, 3.2);
    return this.scene.pickWithRay(ray, (m) => m.metadata && m.metadata.interactable);
  }

  hide(spot) {
    this.hidden = true;
    this.crouching = true;
    this.camera.position = spot.position.add(new BABYLON.Vector3(0, 0.5, 0));
  }

  leaveHide() {
    this.hidden = false;
  }
}
