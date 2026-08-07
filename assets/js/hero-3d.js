import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";
const canvas = document.getElementById("hero-canvas");

if (canvas) {
  const wrap = canvas.parentElement;
  const fallbackLogo = wrap.querySelector(".hero__steam-logo");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 6.6);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const pointer = {
    active: false,
    lastMoveAt: -100,
    scene: new THREE.Vector3(0, 0, 1.15),
    logoX: 0,
    logoY: 0
  };
  const logoMotion = {
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    nextTargetAt: 0
  };

  function resize() {
    const size = Math.max(260, wrap.clientWidth);
    renderer.setSize(size, size);
    camera.aspect = 1;
    camera.updateProjectionMatrix();
  }

  window.addEventListener("resize", resize);
  resize();

  const modelGroup = new THREE.Group();
  modelGroup.position.set(0, 0, 1.15);
  scene.add(modelGroup);

  let t = 0;
  const modelBounds = { x: 1.45, y: 1.15 };
  const modelTarget = new THREE.Vector3(0, 0, 1.15);
  let nextTargetAt = 0;
  let modelReady = false;

  scene.add(new THREE.AmbientLight(0xffffff, 1.7));
  const light = new THREE.HemisphereLight(0xffffff, 0x97dfd4, 2.3);
  scene.add(light);
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
  keyLight.position.set(3, 4, 5);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xd9fff7, 1.3);
  fillLight.position.set(-3, -2, 4);
  scene.add(fillLight);

  function updateModelBounds() {
    const wide = wrap.clientWidth >= 390;
    modelBounds.x = wide ? 1.45 : 1.08;
    modelBounds.y = wide ? 1.24 : 0.95;
  }

  function normalizeModel(root) {
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    root.position.sub(center);
    const maxAxis = Math.max(size.x, size.y, size.z) || 1;
    const scale = 1.95 / maxAxis;
    root.scale.setScalar(scale);
    root.rotation.set(0, 0, 0);
    root.traverse((child) => {
      if (child.isMesh && child.material) {
        child.material.side = THREE.DoubleSide;
        child.material.needsUpdate = true;
      }
    });
  }

  function pickTarget(forceFar = false) {
    const oldX = modelGroup.position.x;
    const oldY = modelGroup.position.y;
    let x = 0;
    let y = 0;

    for (let tries = 0; tries < 8; tries++) {
      x = THREE.MathUtils.randFloat(-modelBounds.x, modelBounds.x);
      y = THREE.MathUtils.randFloat(-modelBounds.y, modelBounds.y);
      if (!forceFar || Math.hypot(x - oldX, y - oldY) > 0.9) break;
    }

    modelTarget.set(x, y, 1.15);
    nextTargetAt = t + THREE.MathUtils.randFloat(0.75, 1.45);
    logoMotion.targetX = (x / modelBounds.x) * (wrap.clientWidth * 0.22);
    logoMotion.targetY = -(y / modelBounds.y) * (wrap.clientHeight * 0.2);
    logoMotion.nextTargetAt = nextTargetAt;
  }

  function updatePointer(event) {
    const rect = wrap.getBoundingClientRect();
    const nx = THREE.MathUtils.clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    const ny = THREE.MathUtils.clamp(-(((event.clientY - rect.top) / rect.height) * 2 - 1), -1, 1);

    pointer.active = true;
    pointer.lastMoveAt = t;
    pointer.scene.set(nx * modelBounds.x, ny * modelBounds.y, 1.15);
    pointer.logoX = nx * rect.width * 0.22;
    pointer.logoY = -ny * rect.height * 0.2;
  }

  function releasePointer() {
    pointer.active = false;
    pickTarget(true);
  }

  new GLTFLoader().load(
    "./assets/models/steam-3d.glb",
    (gltf) => {
      normalizeModel(gltf.scene);
      modelGroup.add(gltf.scene);
      modelReady = true;
      pickTarget(true);
      if (fallbackLogo) fallbackLogo.classList.add("is-3d-loaded");
    },
    undefined,
    () => {
      if (fallbackLogo) fallbackLogo.classList.add("is-fallback-visible");
    }
  );

  function moveModel() {
    const usingPointer = pointer.active && t - pointer.lastMoveAt < 0.9;
    const activeTarget = usingPointer ? pointer.scene : modelTarget;

    if (usingPointer) {
      logoMotion.targetX = pointer.logoX;
      logoMotion.targetY = pointer.logoY;
    } else if (t > logoMotion.nextTargetAt) {
      pickTarget(true);
    }

    logoMotion.x += (logoMotion.targetX - logoMotion.x) * 0.065;
    logoMotion.y += (logoMotion.targetY - logoMotion.y) * 0.065;
    if (fallbackLogo && !fallbackLogo.classList.contains("is-3d-loaded")) {
      const tilt = Math.sin(t * 1.7) * 5;
      fallbackLogo.style.transform = `translate(calc(-50% + ${logoMotion.x}px), calc(-50% + ${logoMotion.y}px)) rotate(${tilt}deg)`;
    }

    if (!modelReady) return;

    if (!usingPointer && (t > nextTargetAt || modelGroup.position.distanceTo(modelTarget) < 0.08)) {
      pickTarget(true);
    }

    modelGroup.position.lerp(activeTarget, usingPointer ? 0.12 : 0.06);
    modelGroup.rotation.z = Math.sin(t * 3.3) * 0.1 + (usingPointer ? pointer.scene.x * 0.04 : 0);
    modelGroup.rotation.y = Math.sin(t * 2.2) * 0.24 + (usingPointer ? pointer.scene.x * 0.14 : 0);
    modelGroup.rotation.x = Math.sin(t * 1.8) * 0.08;
  }

  wrap.addEventListener("pointermove", updatePointer);
  wrap.addEventListener("pointerleave", releasePointer);
  wrap.addEventListener("pointercancel", releasePointer);
  window.addEventListener("resize", updateModelBounds);
  updateModelBounds();
  pickTarget();

  function animate() {
    requestAnimationFrame(animate);
    t += 0.024;
    moveModel();
    renderer.render(scene, camera);
  }

  animate();
}

