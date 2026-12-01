import { PerspectiveCamera, Spherical, Vector3 } from "three";

export const CAMERA_OFFSET = { x: 37, y: 48, z: 42 } as const;

/** Reserve depth precision for the city as the camera pulls away. The near plane
 * stays at about 3% of the viewing distance, well in front of the ground being viewed. */
export function updateCityCameraDepth(camera: PerspectiveCamera, target: Vector3) {
  const near = Math.max(.5, camera.position.distanceTo(target) / 32);
  if (camera.near === near) return;
  camera.near = near;
  camera.updateProjectionMatrix();
}

export function createCityCamera(size = 100) {
  const camera = new PerspectiveCamera(40, 1, .1, 1500);
  const centre = size / 2;
  camera.position.set(centre + CAMERA_OFFSET.x, CAMERA_OFFSET.y, centre + CAMERA_OFFSET.z);
  camera.lookAt(centre, 0, centre);
  updateCityCameraDepth(camera, new Vector3(centre, 0, centre));
  camera.updateMatrixWorld();
  return camera;
}

export function moveCityCamera(
  camera: PerspectiveCamera, target: Vector3, keys: ReadonlySet<string>, seconds: number,
  limits: { minDistance: number; maxDistance: number; minPolarAngle: number; maxPolarAngle: number },
) {
  const shifted = keys.has("Shift");
  const alt = keys.has("Alt");
  const forward = camera.getWorldDirection(new Vector3());
  forward.y = 0;
  forward.normalize();
  const right = new Vector3(-forward.z, 0, forward.x);
  const move = new Vector3();
  if ((!shifted && !alt && keys.has("w")) || keys.has("ArrowUp")) move.add(forward);
  if ((!shifted && !alt && keys.has("s")) || keys.has("ArrowDown")) move.sub(forward);
  if ((!shifted && keys.has("d")) || keys.has("ArrowRight")) move.add(right);
  if ((!shifted && keys.has("a")) || keys.has("ArrowLeft")) move.sub(right);
  if (move.lengthSq()) {
    move.normalize().multiplyScalar(camera.position.distanceTo(target) * .9 * seconds);
    target.add(move);
    camera.position.add(move);
  }

  const rotation = shifted ? Number(keys.has("d")) - Number(keys.has("a")) : 0;
  const vertical = Number(keys.has("s")) - Number(keys.has("w"));
  const tilt = shifted && !alt ? -vertical : 0;
  const zoom = alt ? vertical : 0;
  if (rotation || tilt || zoom) {
    const spherical = new Spherical().setFromVector3(camera.position.clone().sub(target));
    spherical.theta += rotation * seconds;
    spherical.phi = Math.max(limits.minPolarAngle, Math.min(limits.maxPolarAngle, spherical.phi + tilt * seconds));
    spherical.makeSafe();
    spherical.radius = Math.max(limits.minDistance, Math.min(limits.maxDistance, spherical.radius * Math.exp(zoom * seconds)));
    camera.position.setFromSpherical(spherical).add(target);
  }
}
