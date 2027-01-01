import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
const $ = (s) => document.querySelector(s),
  frame = $("main"),
  scene = new THREE.Scene(),
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }),
  camera = new THREE.PerspectiveCamera(33, 1, 0.1, 80);
frame.append(renderer.domElement);
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const controls = new OrbitControls(camera, renderer.domElement);
controls.maxPolarAngle = Math.PI * 0.48;
controls.minDistance = 7;
controls.maxDistance = 68;
controls.enablePan = false;
controls.enableDamping = true;
controls.dampingFactor = 0.1;
controls.target.set(0, 0.35, 0);
function resize() {
  const w = frame.clientWidth,
    h = frame.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
new ResizeObserver(resize).observe(frame);
resize();
function fit() {
  camera.position
    .set(6, 15, 14)
    .multiplyScalar(Math.max(1.25, 1.235 / camera.aspect));
  controls.update();
}
fit();
$("#fit").onclick = fit;
const key = new THREE.DirectionalLight(0xffefd7, 2.1);
key.position.set(-5, 12, 4);
key.castShadow = true;
Object.assign(key.shadow.camera, {
  top: 8,
  bottom: -8,
  left: -8,
  right: 8,
  near: 0.1,
  far: 30,
});
key.shadow.mapSize.set(1024, 1024);
key.shadow.normalBias = 0.018;
const back = new THREE.DirectionalLight(0xe3edff, 0.92);
back.position.set(4, 4, -7);
scene.add(key, back, new THREE.HemisphereLight(0xfff9f2, 0xd3c7ba, 1.42));
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(52, 52),
  new THREE.ShadowMaterial({ opacity: 0.34 }),
);
floor.receiveShadow = true;
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
let model,
  seq = 0,
  remaining = 0;
function render() {
  remaining = 2;
}
controls.addEventListener("change", render);
new ResizeObserver(render).observe(frame);
function tick() {
  requestAnimationFrame(tick);
  if (remaining-- > 0) {
    controls.update();
    renderer.render(scene, camera);
  }
}
tick();
const loader = new GLTFLoader(),
  cache = {};
async function choose(button) {
  const n = ++seq,
    id = button.textContent;
  const path = "Knightspeed-" + id + ".glb";
  $("#save").href = path;
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
  $("output").textContent = "Loading…";
  try {
    const next = await (cache[id] ??= loader
      .loadAsync(path)
      .then(({ scene }) => {
        scene.traverse((m) => {
          if (m.isMesh) {
            m.receiveShadow = true;
            m.castShadow = !m.material.map;
            if (!m.material.map) m.material.color.setScalar(0.68);
            m.material.metalness = 0;
            m.material.roughness = m.material.map
              ? 0.78
              : id === "Marble"
                ? 0.28
                : 0.49;
          }
        });
        return scene;
      }));
    if (n !== seq) return;
    if (model) scene.remove(model);
    scene.add((model = next));
    renderer.shadowMap.needsUpdate = true;
    floor.position.y = new THREE.Box3().setFromObject(next).min.y - 0.01;
    $("output").textContent = "";
    render();
  } catch {
    delete cache[id];
    if (n === seq) $("output").textContent = "Couldn’t load the model.";
  }
}
for (const button of document.querySelectorAll("nav button"))
  button.onclick = () => choose(button);
choose($("#travel"));
