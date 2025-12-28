import { BABYLON } from '../core/babylon.js';

const STATES = {
  PATROL: 'patrol',
  INVESTIGATE: 'investigate',
  CHASE: 'chase',
  SEARCH: 'search',
  RETURN: 'return',
};

export class NeighborAI {
  constructor(scene, player, heatMap, audio, hud) {
    this.scene = scene;
    this.player = player;
    this.heatMap = heatMap;
    this.audio = audio;
    this.hud = hud;
    this.mesh = this._createMesh();
    this.state = STATES.PATROL;
    this.path = [new BABYLON.Vector3(10, 0, 0), new BABYLON.Vector3(16, 0, 10), new BABYLON.Vector3(6, 0, 10)];
    this.currentTarget = this.path[0];
    this.speed = 2.5;
    this.viewDistance = 18;
    this.fov = Math.PI / 2;
    this.suspicion = 0;
    this.lastSeen = null;
    this.searchTimer = 0;
    this.memoryTimer = 0;
  }

  _createMesh() {
    const mesh = BABYLON.MeshBuilder.CreateBox('neighbor', { size: 1.6, height: 1.8 }, this.scene);
    mesh.position = new BABYLON.Vector3(14, 1, 6);
    const mat = new BABYLON.StandardMaterial('neighbor-mat', this.scene);
    mat.diffuseColor = new BABYLON.Color3(0.9, 0.2, 0.2);
    mesh.material = mat;
    return mesh;
  }

  update(dt) {
    this.heatMap.coolDown(dt * 0.05);
    this._updateState(dt);
  }

  _updateState(dt) {
    const playerPos = this.player.camera.position;
    const distance = BABYLON.Vector3.Distance(playerPos, this.mesh.position);
    const canSee = this._canSeePlayer();

    if (canSee) {
      this.lastSeen = playerPos.clone();
      this.suspicion = Math.min(1, this.suspicion + dt * 0.6);
      if (this.suspicion > 0.45) {
        this.state = STATES.CHASE;
      }
    } else {
      this.suspicion = Math.max(0, this.suspicion - dt * 0.15);
    }
    this.hud.setSuspicion(this.suspicion);

    switch (this.state) {
      case STATES.PATROL: this._patrol(dt); break;
      case STATES.INVESTIGATE: this._investigate(dt); break;
      case STATES.CHASE: this._chase(dt, distance); break;
      case STATES.SEARCH: this._search(dt); break;
      case STATES.RETURN: this._return(dt); break;
    }
  }

  _moveTowards(target, dt, boost = 1) {
    const dir = target.subtract(this.mesh.position);
    const dist = dir.length();
    const norm = dir.normalize();
    this.mesh.moveWithCollisions(norm.scale(this.speed * boost * dt));
    return dist;
  }

  _patrol(dt) {
    const weighted = this.path.map((p, idx) => ({ p, w: this.heatMap.weight(idx === 0 ? 'front-door' : idx ===1 ? 'window' : 'back-door') }));
    weighted.sort((a, b) => b.w - a.w);
    const target = weighted[0].p;
    const dist = this._moveTowards(target, dt);
    if (dist < 0.5) {
      this.path.push(this.path.shift());
    }
  }

  _investigate(dt) {
    if (!this.currentTarget) { this.state = STATES.PATROL; return; }
    const dist = this._moveTowards(this.currentTarget, dt, 1.2);
    if (dist < 0.6) {
      this.searchTimer += dt;
      if (this.searchTimer > 2) { this.state = STATES.SEARCH; this.searchTimer = 0; }
    }
  }

  _chase(dt, distance) {
    if (!this.lastSeen) { this.state = STATES.SEARCH; return; }
    const dist = this._moveTowards(this.player.camera.position, dt, 1.6);
    if (dist < 1.4 && !this.player.hidden) {
      this.bindings?.onCapture?.();
    }
    if (distance > this.viewDistance * 1.4) {
      this.state = STATES.SEARCH;
      this.memoryTimer = 0;
    }
  }

  _search(dt) {
    if (!this.lastSeen) { this.state = STATES.RETURN; return; }
    const dist = this._moveTowards(this.lastSeen, dt, 1.1);
    if (dist < 0.7) {
      this.memoryTimer += dt;
      if (this.memoryTimer > 3) { this.state = STATES.RETURN; this.memoryTimer = 0; this.lastSeen = null; }
    }
  }

  _return(dt) {
    const home = this.path[0];
    const dist = this._moveTowards(home, dt);
    if (dist < 0.5) this.state = STATES.PATROL;
  }

  _canSeePlayer() {
    const playerPos = this.player.camera.position;
    if (this.player.hidden) return false;
    const dirToPlayer = playerPos.subtract(this.mesh.position);
    const distance = dirToPlayer.length();
    if (distance > this.viewDistance) return false;

    const forward = new BABYLON.Vector3(0, 0, 1);
    const neighborDir = forward.rotateByQuaternionToRef(BABYLON.Quaternion.RotationYawPitchRoll(this.mesh.rotation.y, 0, 0), new BABYLON.Vector3());
    const angle = BABYLON.Vector3.GetAngleBetweenVectors(neighborDir, dirToPlayer, BABYLON.Axis.Y);
    if (angle > this.fov) return false;

    const ray = new BABYLON.Ray(this.mesh.position.add(new BABYLON.Vector3(0,1,0)), dirToPlayer.normalize(), distance);
    const hit = this.scene.pickWithRay(ray, (m) => m !== this.mesh && m.isPickable !== false);
    if (!hit || !hit.hit) return true;
    return hit.distance >= distance - 0.5;
  }

  onNoise(position, level) {
    if (level < 0.05) return;
    this.currentTarget = position.clone();
    this.state = STATES.INVESTIGATE;
    this.audio.alert();
  }

  onEntry(entryId) {
    this.heatMap.record(entryId);
  }
}
