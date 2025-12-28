import { BABYLON } from '../core/babylon.js';

const colors = {
  Key: new BABYLON.Color3(0.9, 0.85, 0.2),
  Rock: new BABYLON.Color3(0.4, 0.4, 0.42),
  Lockpick: new BABYLON.Color3(0.25, 0.8, 0.9),
  Flashlight: new BABYLON.Color3(0.9, 0.9, 0.95),
  Objective: new BABYLON.Color3(0.95, 0.45, 0.45),
};

export function spawnItem(scene, type, position) {
  let mesh;
  if (type === 'Rock') {
    mesh = BABYLON.MeshBuilder.CreateSphere(`${type}-${Date.now()}`, { diameter: 0.3 }, scene);
  } else if (type === 'Flashlight') {
    mesh = BABYLON.MeshBuilder.CreateCylinder(`${type}-${Date.now()}`, { height: 0.6, diameter: 0.2 }, scene);
  } else {
    mesh = BABYLON.MeshBuilder.CreateBox(`${type}-${Date.now()}`, { size: 0.35 }, scene);
  }
  mesh.position = position.clone();
  const mat = new BABYLON.StandardMaterial(`${type}-mat`, scene);
  mat.diffuseColor = colors[type] || new BABYLON.Color3(0.7, 0.7, 0.7);
  mesh.material = mat;
  mesh.metadata = {
    interactable: true,
    type: 'item',
    itemType: type,
    prompt: `Ramasser ${type}`,
  };
  return mesh;
}
