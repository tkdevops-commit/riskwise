<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { tradeHistory } from "./tradeHistory.js";

const mount = ref(null);
const posterImage = ref(null);
const film = ref(null);
const connector = ref(null);
const captionArea = ref(null);
const ready = ref(false);
const fallback = ref(false);
const chapterIndex = ref(0);
const captionReady = ref(false);
const captionProgress = ref(0);
const leaving = ref(false);
const workspaceOpen = ref(false);
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const chapter = computed(() => tradeHistory[chapterIndex.value]);
const poster = import.meta.env.BASE_URL + "earth-poster.webp";
const tradeMap = import.meta.env.BASE_URL + "trade-map/?from=film";
const openingBlend = 420;
const satelliteImage = import.meta.env.BASE_URL + "blue-marble.jpg";
const chapterLength = 11500;
const openingMoveLength = 3800;
const minimumMoveLength = 3200;
const captionFadeLength = 1600;
const orbitRate = 0.000028;
let renderer;
let scene;
let globe;
let globeTransferred = false;
let orbitVelocity = orbitRate * 1000;
let observer;
let geometry;
let material;
let texture;
let camera;
let Spherical;
let surfacePoint;
let projectedPoint;
let elapsed = 0;
let startPose;
let targetPose;
let eastwardTurn = 0;
let moveLength = openingMoveLength;
let elapsedFrame;
let openingFrame;
let disposed = false;
let fallbackTimer;
let resolveGlobeLoaded;
const globeLoaded = new Promise(resolve => { resolveGlobeLoaded = resolve; });

function poseFor(scene) {
  const radians = Math.PI / 180;
  return {
    radius: scene.distance,
    phi: (90 - scene.latitude) * radians,
    theta: (90 + scene.longitude) * radians,
  };
}

function setChapter(index) {
  chapterIndex.value = (index + tradeHistory.length) % tradeHistory.length;
  elapsed = 0;
  captionReady.value = fallback.value;
  captionProgress.value = fallback.value ? 1 : 0;
  if (!camera) return;
  startPose = new Spherical().setFromVector3(camera.position);
  targetPose = poseFor(chapter.value);
  const fullTurn = 2 * Math.PI;
  const distance = (targetPose.theta - startPose.theta + fullTurn) % fullTurn;
  moveLength = minimumMoveLength + 4800 * distance / fullTurn;
  eastwardTurn = distance < moveLength * orbitRate ? distance + fullTurn : distance;
  surfacePoint.setFromSpherical(new Spherical(1, targetPose.phi, targetPose.theta));
  connector.value.classList.remove("visible");
}

function applyCamera(orbitTime) {
  const reducedMotion = motion.matches;
  const progress = reducedMotion ? 1 : Math.min(orbitTime / moveLength, 1);
  const ease = progress ** 3 * (progress * (6 * progress - 15) + 10);
  // The flyover starts and ends at the same speed as the orbit during the caption.
  const drift = reducedMotion ? 0 : orbitRate * (orbitTime - moveLength * ease);
  camera.position.setFromSpherical(new Spherical(
    startPose.radius * (targetPose.radius / startPose.radius) ** ease,
    startPose.phi + (targetPose.phi - startPose.phi) * ease,
    startPose.theta + eastwardTurn * ease + drift,
  ));
  camera.lookAt(0, 0, 0);
}

function updateConnector() {
  const path = connector.value;
  const card = captionArea.value.querySelector(".caption");
  const visible = captionProgress.value === 1 && card && surfacePoint.dot(camera.position) > 1.02;
  if (!visible) {
    path.classList.remove("visible");
    return;
  }

  const bounds = film.value.getBoundingClientRect();
  const viewport = mount.value.getBoundingClientRect();
  const caption = card.getBoundingClientRect();
  projectedPoint.copy(surfacePoint).project(camera);
  const startX = viewport.left - bounds.left + (projectedPoint.x + 1) * viewport.width / 2;
  const startY = viewport.top - bounds.top + (1 - projectedPoint.y) * viewport.height / 2;
  const titleX = caption.left - bounds.left + caption.width / 2;
  const titleY = caption.top - bounds.top;
  if (startX < 0 || startX > bounds.width || startY < 0 || startY >= titleY - 10) {
    path.classList.remove("visible");
    return;
  }

  const elbowY = startY + (titleY - startY) * 0.67;
  path.setAttribute("d", `M ${startX} ${startY} L ${startX} ${elbowY} L ${titleX} ${titleY - 10} V ${titleY}`);
  path.classList.add("visible");
}

async function skipFilm(event) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (leaving.value) return;
  leaving.value = true;
  const url = new URL(tradeMap, document.baseURI);
  try {
    const [{ openTradeWorkspace }, canTransfer] = await Promise.all([
      import("./openTradeWorkspace.js"), globeLoaded,
    ]);
    if (!canTransfer) throw new Error("The intro globe is unavailable");
    await openTradeWorkspace(url, () => {
      if (!ready.value) throw new Error("The intro globe is unavailable");
      globeTransferred = true;
      observer.disconnect();
      renderer.setAnimationLoop(null);
      return { renderer, scene, camera, globe, orbitVelocity };
    }, () => {
      workspaceOpen.value = true;
    });
  } catch {
    window.location.assign(url);
  }
}

function resetExit(event) {
  if (event.persisted && !workspaceOpen.value) leaving.value = false;
}

function startFallback() {
  resolveGlobeLoaded(false);
  fallback.value = true;
  captionProgress.value = 1;
  captionReady.value = true;
  fallbackTimer = window.setInterval(() => {
    if (!document.hidden) setChapter(chapterIndex.value + 1);
  }, chapterLength);
}

onMounted(async () => {
  window.addEventListener("pageshow", resetExit);
  try {
    const three = await import("three");
    if (disposed) return;
    const { Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, SphereGeometry,
      SRGBColorSpace, TextureLoader, WebGLRenderer } = three;
    Spherical = three.Spherical;
    surfacePoint = new three.Vector3();
    projectedPoint = new three.Vector3();
    renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.domElement.setAttribute("aria-hidden", "true");
    mount.value.append(renderer.domElement);

    scene = new Scene();
    camera = new PerspectiveCamera(37, 1, 0.01, 30);
    targetPose = poseFor(chapter.value);
    surfacePoint.setFromSpherical(new Spherical(1, targetPose.phi, targetPose.theta));
    eastwardTurn = orbitRate * moveLength;
    startPose = new Spherical(
      motion.matches ? targetPose.radius : 18,
      targetPose.phi,
      targetPose.theta - eastwardTurn,
    );
    applyCamera(0);
    renderer.domElement.addEventListener("webglcontextlost", event => {
      if (globeTransferred) return;
      event.preventDefault();
      ready.value = false;
      connector.value.classList.remove("visible");
      renderer.setAnimationLoop(null);
      if (!fallbackTimer) startFallback();
    });

    function resize() {
      const { width, height } = mount.value.getBoundingClientRect();
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.fov = camera.aspect < 1 ? Math.min(84, 37 / camera.aspect) : 37;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      const radiusFactor = Math.sqrt(startPose.radius ** 2 - 1);
      const halfFov = camera.fov * Math.PI / 360;
      posterImage.value.style.setProperty("--opening-size", `${height / (Math.tan(halfFov) * radiusFactor)}px`);
    }
    observer = new ResizeObserver(resize);
    observer.observe(mount.value);
    resize();

    const loaded = await new TextureLoader().loadAsync(satelliteImage);
    if (disposed) {
      loaded.dispose();
      return;
    }
    texture = loaded;
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    geometry = new SphereGeometry(1, 96, 64);
    material = new MeshBasicMaterial({ map: texture });
    globe = new Mesh(geometry, material);
    scene.add(globe);

    renderer.render(scene, camera);
    ready.value = true;
    renderer.setAnimationLoop(time => {
      const delta = elapsedFrame === undefined ? 0 : Math.min(time - elapsedFrame, 75);
      elapsedFrame = time;
      openingFrame ??= time;
      const openingComplete = motion.matches || time - openingFrame >= openingBlend;
      if (openingComplete && !document.hidden) {
        resolveGlobeLoaded(true);
        const previousTheta = Math.atan2(camera.position.x, camera.position.z);
        elapsed += delta;
        if (elapsed >= chapterLength) {
          const remainder = elapsed - chapterLength;
          applyCamera(chapterLength);
          setChapter(chapterIndex.value + 1);
          elapsed = remainder;
        }
        applyCamera(elapsed);
        if (delta > 0) {
          const turn = Math.atan2(camera.position.x, camera.position.z) - previousTheta;
          orbitVelocity = Math.atan2(Math.sin(turn), Math.cos(turn)) / (delta / 1000);
        }
        const fadeStart = moveLength - captionFadeLength;
        if (motion.matches || elapsed >= fadeStart) {
          const progress = motion.matches ? 1 : Math.min((elapsed - fadeStart) / captionFadeLength, 1);
          captionProgress.value = progress * progress * (3 - 2 * progress);
          captionReady.value = true;
        }
      }
      renderer.render(scene, camera);
      updateConnector();
    });
  } catch {
    if (disposed) return;
    renderer?.setAnimationLoop(null);
    startFallback();
  }
});

onUnmounted(() => {
  disposed = true;
  window.removeEventListener("pageshow", resetExit);
  window.clearInterval(fallbackTimer);
  observer?.disconnect();
  if (!globeTransferred) {
    renderer?.setAnimationLoop(null);
    geometry?.dispose();
    material?.dispose();
    texture?.dispose();
    renderer?.dispose();
  }
});
</script>

<template>
  <main ref="film" class="film" :class="{ leaving }" :hidden="workspaceOpen" aria-label="A short history of world trade"
    @click.self.stop.prevent
    @auxclick.self.stop.prevent
    @dblclick.self.stop.prevent
    @contextmenu.stop.prevent
  >
    <div class="film-visuals" inert>
      <img ref="posterImage" :src="poster" class="earth-poster" draggable="false" :class="{ distant: !fallback, blended: ready }" :aria-hidden="ready" alt="Earth from orbit">
      <div ref="mount" class="canvas-mount" :class="{ ready }"></div>
      <svg class="connector-layer" aria-hidden="true">
        <path ref="connector" class="chapter-connector" pathLength="1" />
      </svg>
      <div ref="captionArea" class="caption-area">
        <Transition name="chapter" mode="out-in">
          <div
            v-if="captionReady"
            :key="chapterIndex"
            class="caption"
            :style="{ '--caption-opacity': captionProgress, '--caption-offset': 3 * (1 - captionProgress) + 'px' }"
            aria-live="off"
          >
            <p class="era">{{ chapter.era }} <span aria-hidden="true">·</span> {{ chapter.location }}</p>
            <h1>{{ chapter.place }}</h1>
            <p class="description">{{ chapter.description }}</p>
          </div>
        </Transition>
      </div>
    </div>
    <a class="film-skip" :href="tradeMap" aria-label="Skip film and open the Equal Earth map" @click="skipFilm">Skip <span aria-hidden="true">→</span></a>
  </main>
</template>

<style>
html:has(.film:not([hidden])) { overflow: hidden; overscroll-behavior: none; }
body { margin: 0; }
.film { position: relative; display: grid; place-items: center; width: 100%; min-height: 100svh; overflow: hidden; touch-action: none; user-select: none; isolation: isolate; background: var(--page-color); --caption-clearance: var(--intro-caption-clearance); animation: world-reveal .45s ease-out backwards; }
@keyframes world-reveal { from { opacity: 0; } to { opacity: 1; } }
.film.leaving { pointer-events: none; }
.film[hidden] { display: none; }
.film-visuals { position: absolute; inset: 0; pointer-events: none; }
.canvas-mount { position: absolute; inset: 0 0 var(--caption-clearance); opacity: 0; visibility: hidden; transition: opacity .42s ease; }
.canvas-mount.ready { opacity: 1; visibility: visible; }
.canvas-mount canvas { display: block; width: 100%; height: 100%; pointer-events: none; }
.earth-poster { position: absolute; top: calc((100% - var(--caption-clearance)) / 2); left: 50%; transform: translate(-50%, -50%); width: min(71vw, 61svh); height: auto; transition: opacity .42s ease; }
.earth-poster.distant { width: var(--opening-size, min(16vw, 13svh)); }
.earth-poster.blended { opacity: 0; pointer-events: none; }
.connector-layer { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: hidden; }
.chapter-connector { fill: none; stroke: var(--accent-color); stroke-width: .85; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0; }
.chapter-connector.visible { stroke-dashoffset: 0; opacity: .9; transition: stroke-dashoffset 1.05s ease, opacity .3s ease; }
.caption-area { position: absolute; inset: auto 16px clamp(22px, 5svh, 52px); min-height: 110px; display: grid; align-items: end; justify-items: center; pointer-events: none; }
.caption { opacity: var(--caption-opacity); transform: translateY(var(--caption-offset)); text-align: center; box-sizing: border-box; width: min(100%, var(--caption-divider-width)); padding: 11px 15px 0; border-top: 1px solid var(--line-color); }
.caption p, .caption h1 { margin: 0; }
.era { color: var(--accent-text); font-size: 10px; letter-spacing: .18em; text-transform: uppercase; }
.caption h1 { font: 400 clamp(19px, 3.4vw, 30px)/1.16 var(--heading-font); letter-spacing: .015em; margin: 7px 0 6px; }
.description { color: var(--muted-color); font-size: clamp(11px, 1.55vw, 13px); line-height: 1.55; }
.chapter-leave-active { transition: opacity .3s ease-in; }
.chapter-leave-to { opacity: 0; }
.film-skip { position: absolute; right: max(20px, env(safe-area-inset-right)); bottom: max(18px, env(safe-area-inset-bottom)); padding: 8px 11px; border: 1px solid currentColor; border-radius: 4px; color: var(--accent-color); background: transparent; text-decoration: none; font: 500 12px var(--body-font); letter-spacing: .07em; }
.film-skip:hover { background: var(--tint-color); }
.film-skip span { margin-left: 5px; }
@media (max-width: 560px) { .caption-area { bottom: max(62px, calc(env(safe-area-inset-bottom) + 48px)); } }
@media (prefers-reduced-motion: reduce) {
  .film { animation: none; }
  .chapter-leave-active, .chapter-connector, .earth-poster, .canvas-mount { transition: none; }
  .earth-poster.distant { width: var(--opening-size, min(71vw, 61svh)); }
}
</style>
