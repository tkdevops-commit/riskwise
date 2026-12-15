import {
  CanvasTexture, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Scene,
  SphereGeometry, Spherical, SRGBColorSpace, TextureLoader, Vector2, WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { tradeHistory } from "./tradeHistory.js";

const radians = Math.PI / 180;
const resolution = 2048;
const markerRadius = 0.9;

async function createGlobe(textureUrl) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  let earthTexture;
  try {
    earthTexture = await new TextureLoader().loadAsync(textureUrl);
  } catch (error) {
    renderer.dispose();
    throw error;
  }

  earthTexture.colorSpace = SRGBColorSpace;
  earthTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new Scene();
  const camera = new PerspectiveCamera(37, 1, 0.01, 30);
  const opening = tradeHistory[0];
  const radius = 1 / Math.sin(camera.fov * radians / 2);
  const phi = (90 - opening.latitude) * radians;
  const theta = (90 + opening.longitude) * radians;
  camera.position.setFromSpherical(new Spherical(radius, phi, theta));
  const geometry = new SphereGeometry(1, 96, 64);
  const globeMaterial = new MeshBasicMaterial({ map: earthTexture });
  const globe = new Mesh(geometry, globeMaterial);
  scene.add(globe);
  return { renderer, camera, scene, globe };
}

export async function mountTradeGlobe(mount, countries, onSelect, onUnavailable, { takeIntroGlobe, textureUrl }) {
  const view = takeIntroGlobe ? takeIntroGlobe() : await createGlobe(textureUrl);
  const { renderer, camera, scene, globe } = view;
  const { geometry, material: globeMaterial } = globe;
  const earthTexture = globeMaterial.map;
  const atlas = document.createElement("canvas");
  atlas.width = resolution;
  atlas.height = resolution / 2;
  const context = atlas.getContext("2d");
  const overlay = new CanvasTexture(atlas);
  overlay.colorSpace = SRGBColorSpace;
  const overlayMaterial = new MeshBasicMaterial({ map: overlay, transparent: true, depthWrite: false });
  const overlayGlobe = new Mesh(geometry, overlayMaterial);
  overlayGlobe.scale.setScalar(1.003);
  scene.add(overlayGlobe);

  const boundaries = countries.map(country => ({
    ...country,
    outline: new Path2D(country.path),
  }));
  const byCode = new Map(boundaries.map(country => [country.code, country]));
  const controls = new OrbitControls(camera, renderer.domElement);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.enableZoom = false;
  const orbitSpeed = -0.32;
  const introSpeed = view.orbitVelocity === undefined ? orbitSpeed : -view.orbitVelocity * 60 / (2 * Math.PI);
  const introScale = takeIntroGlobe ? 1 / Math.sqrt(camera.position.lengthSq() - 1) : 0;
  let workspaceScale = introScale;
  let handoffComplete = !takeIntroGlobe || motion.matches;

  const ray = new Raycaster();
  const pointer = new Vector2();
  const scale = resolution / 360;
  let marked = new Set();
  let pointerStart;
  let cameraMove;
  let lastFrame;
  let firstFrame;
  let selectedCode;

  function setHighlights(matches, selected) {
    marked = matches;
    selectedCode = selected;
    context.clearRect(0, 0, atlas.width, atlas.height);
    context.save();
    context.scale(scale, scale);
    const accent = getComputedStyle(mount).getPropertyValue("--accent-color").trim();
    for (const code of new Set([...marked, selectedCode])) {
      const country = byCode.get(code);
      if (!country) continue;
      const selected = code === selectedCode;
      context.globalAlpha = selected ? 0.85 : 0.62;
      context.fillStyle = accent;
      context.fill(country.outline, "evenodd");
      context.strokeStyle = "#fffefa";
      context.lineWidth = selected ? 0.52 : 0.23;
      context.stroke(country.outline);
      if (country.marker) {
        const [x, y] = country.center;
        context.beginPath();
        context.arc(x, y, markerRadius, 0, 2 * Math.PI);
        context.fill();
        context.stroke();
      }
    }
    context.restore();
    overlay.needsUpdate = true;
  }

  function focusCountry(code) {
    const country = byCode.get(code);
    if (!country) return;
    const [x, y] = country.center;
    const start = new Spherical().setFromVector3(camera.position);
    const theta = (x - 90) * radians;
    const turn = Math.atan2(Math.sin(theta - start.theta), Math.cos(theta - start.theta));
    const target = new Spherical(start.radius, y * radians, start.theta + turn);
    if (motion.matches) {
      camera.position.setFromSpherical(target);
      controls.update();
      return;
    }
    cameraMove = { start, target, time: performance.now() };
  }

  controls.addEventListener("start", () => { cameraMove = undefined; });
  renderer.domElement.addEventListener("pointerdown", event => {
    pointerStart = { x: event.clientX, y: event.clientY };
  });
  renderer.domElement.addEventListener("click", event => {
    if (!pointerStart || Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 5) return;
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.set(
      2 * (event.clientX - bounds.left) / bounds.width - 1,
      1 - 2 * (event.clientY - bounds.top) / bounds.height,
    );
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObject(globe)[0];
    if (!hit?.uv) return;
    const x = hit.uv.x * 360;
    const y = (1 - hit.uv.y) * 180;
    const country = boundaries.find(({ code, marker, center }) =>
      marker && (marked.has(code) || selectedCode === code) &&
      Math.hypot(x - center[0], y - center[1]) <= markerRadius
    ) ?? boundaries.find(({ outline }) => context.isPointInPath(outline, x, y, "evenodd"));
    if (country) onSelect(country.code);
  });

  function setGlobeScale(scale) {
    camera.position.setLength(Math.hypot(1, 1 / scale));
  }

  function resize() {
    const { width, height } = mount.getBoundingClientRect();
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1 ? Math.min(84, 37 / camera.aspect) : 37;
    camera.updateProjectionMatrix();
    if (introScale) {
      const map = mount.parentElement;
      const limit = parseFloat(getComputedStyle(map, "::after").width);
      const diameter = Math.min(map.getBoundingClientRect().width, limit);
      if (diameter > 0) {
        workspaceScale = diameter * Math.tan(camera.fov * radians / 2) / height;
        if (handoffComplete) setGlobeScale(workspaceScale);
      }
    }
    const ratio = renderer.getPixelRatio();
    if (renderer.domElement.width !== Math.floor(width * ratio) ||
      renderer.domElement.height !== Math.floor(height * ratio)) {
      renderer.setSize(width, height, false);
    }
  }

  renderer.domElement.addEventListener("webglcontextlost", () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    controls.dispose();
    geometry.dispose();
    globeMaterial.dispose();
    overlayMaterial.dispose();
    earthTexture.dispose();
    overlay.dispose();
    renderer.dispose();
    onUnavailable();
  }, { once: true });

  mount.replaceChildren(renderer.domElement);
  const observer = new ResizeObserver(resize);
  observer.observe(mount);
  resize();
  controls.update();
  renderer.render(scene, camera);
  renderer.setAnimationLoop(time => {
    firstFrame ??= time;
    const progress = Math.min((time - firstFrame) / 450, 1);
    const blend = progress * progress * (3 - 2 * progress);
    controls.autoRotateSpeed = introSpeed + (orbitSpeed - introSpeed) * blend;
    const delta = lastFrame === undefined ? 0 : Math.min((time - lastFrame) / 1000, 0.075);
    lastFrame = time;
    controls.autoRotate = !motion.matches && !cameraMove;
    if (cameraMove) {
      const progress = Math.max(0, Math.min((time - cameraMove.time) / 1100, 1));
      const ease = progress * progress * (3 - 2 * progress);
      const { start, target } = cameraMove;
      camera.position.setFromSpherical(new Spherical(
        camera.position.length(),
        start.phi + (target.phi - start.phi) * ease,
        start.theta + (target.theta - start.theta) * ease,
      ));
      if (progress === 1) cameraMove = undefined;
    }
    if (!handoffComplete) {
      handoffComplete = motion.matches || progress === 1;
      setGlobeScale(handoffComplete ? workspaceScale : introScale + (workspaceScale - introScale) * blend);
    }
    controls.update(delta);
    renderer.render(scene, camera);
  });
  return { setHighlights, focusCountry };
}
