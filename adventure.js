import { makeFerry } from './ferry.js';
import * as THREE from 'three';
import { createRealm, groundHeight, isWalkableGround, riverZ, waterLevel } from './realm.js';
import { createFoliage } from './foliage.js';
import { createExplorer, createKeeper, createPilot } from './explorer.js';
import { sites, nearestSite, placeName, destinations } from './quest.js';

function haloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,245,1)');
  g.addColorStop(0.12, 'rgba(239,255,221,.96)');
  g.addColorStop(0.42, 'rgba(192,238,182,.40)');
  g.addColorStop(1, 'rgba(100,190,179,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function glowSprite(texture, color, size) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      color,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  sprite.scale.setScalar(size);
  return sprite;
}
function createGuide(scene, glow) {
  const root = new THREE.Group();
  root.name = 'Winglight';
  const pearl = new THREE.Mesh(
    new THREE.SphereGeometry(0.082, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffec, toneMapped: false }),
  );
  const wings = [],
    wingMaterial = new THREE.MeshBasicMaterial({
      color: 0xe6fff9,
      transparent: true,
      opacity: 0.88,
      toneMapped: false,
    });
  root.add(pearl, glowSprite(glow, 0xd6ffec, 0.63));
  for (let i = 0; i < 4; i++) {
    const pivot = new THREE.Group(),
      part = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), wingMaterial);
    const side = i % 2 ? 1 : -1,
      large = i < 2;
    part.scale.set(0.044, large ? 0.152 : 0.085, 0.016);
    part.position.set(0, large ? 0.13 : 0.08, 0);
    pivot.rotation.z = side * (large ? 0.58 : 1.72);
    pivot.position.set(side * 0.04, 0.018, large ? 0 : -0.025);
    pivot.add(part);
    root.add(pivot);
    wings.push(pivot);
  }
  scene.add(root);
  const target = new THREE.Vector3();
  return (t, dt, p, goal) => {
    const dx = goal ? goal.x - p.x : 1,
      dz = goal ? goal.z - p.z : 0;
    const len = Math.hypot(dx, dz) || 1;
    target.set(p.x + 0.35 + (dx / len) * 0.92, p.y + 1.72 + Math.sin(t * 2.1) * 0.1, p.z + (dz / len) * 0.92);
    if (root.position.lengthSq() === 0) root.position.copy(target);
    else root.position.lerp(target, 1 - Math.exp(-dt * 5));
    root.rotation.y = Math.sin(t * 0.8) * 0.65;
    wings.forEach((wing, i) => (wing.rotation.x = Math.sin(t * 27 + (i < 2 ? 0 : 0.7)) * (i % 2 ? 0.9 : -0.9)));
  };
}
function groveLights(scene, texture) {
  const pts = [];
  for (let i = 0; i < 80; i++) {
    const x = -25 + Math.sin(i * 37.21) * 11,
      z = 2 + Math.sin(i * 19.46) * 9;
    pts.push(x, groundHeight(x, z) + 0.6 + ((i * 53) % 35) / 11, z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const mat = new THREE.PointsMaterial({
    map: texture,
    size: 0.24,
    color: 0xf0ff6a,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lights = new THREE.Points(geo, mat);
  scene.add(lights);
  return lights;
}
export async function openAdventure(canvas, progress, onFrame, onHeat) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(),
    clearColor = new THREE.Color(0xc8d5ca);
  scene.background = clearColor.clone();
  scene.fog = new THREE.FogExp2(clearColor, 0.0063);
  const sky = new THREE.TextureLoader().load('assets/realm/sky.webp', (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = t;
  });
  scene.backgroundRotation.y = -1.2;
  scene.backgroundIntensity = 1.32;
  const ashHaze = new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms: { density: { value: 0 } },
      vertexShader: `varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float density;varying vec3 direction;
      void main(){float h=smoothstep(-.06,.72,normalize(direction).y);
        gl_FragColor=vec4(mix(vec3(.95,.56,.25),vec3(.65,.29,.13),h),density*(.91-.19*h));
        #include <colorspace_fragment>
      }`,
    }),
  );
  ashHaze.renderOrder = -50;
  scene.add(ashHaze);
  const camera = new THREE.PerspectiveCamera(57, 1, 0.085, 380);
  const ambient = new THREE.HemisphereLight(0xcbe6ff, 0xb5a577, 1.5);
  const sunlight = new THREE.DirectionalLight(0xffe2ab, 2.35);
  sunlight.castShadow = true;
  sunlight.position.set(-40, 65, 32);
  sunlight.shadow.bias = -0.00038;
  sunlight.shadow.normalBias = 0.035;
  Object.assign(sunlight.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 150 });
  sunlight.shadow.mapSize.set(1024, 1024);
  sunlight.shadow.camera.updateProjectionMatrix();
  scene.add(ambient, sunlight, sunlight.target);
  const realm = createRealm(scene, sky);
  const flora = createFoliage(scene, groundHeight);
  const obstacles = [...realm.obstacles, ...flora.obstacles, { x: sites.keeper.x, z: sites.keeper.z, r: 0.34 }];
  const [hero, keeper, pilot] = await Promise.all([
    createExplorer({
      scene,
      camera,
      canvas,
      groundHeight,
      obstacles,
      isWalkableGround,
      spawn: { x: 0, z: 18 },
    }),
    createKeeper(),
    createPilot(),
  ]);
  keeper.root.position.set(sites.keeper.x, groundHeight(sites.keeper.x, sites.keeper.z), sites.keeper.z);
  keeper.root.rotation.y = 0.6;
  scene.add(keeper.root);
  const glow = haloTexture(),
    guide = createGuide(scene, glow),
    lights = groveLights(scene, glow),
    ferry = makeFerry(scene);
  pilot.root.position.set(0.05, 0.1, -1.34);
  pilot.root.rotation.y = 2.65;
  ferry.root.add(pilot.root);
  const shrineChimes = [
    [-28.5, 0.65],
    [-26.8, 4.7],
    [-25.1, 1.6],
  ].map(([x, h]) => {
    const chime = glowSprite(glow, 0xffed97, 1.2);
    chime.position.set(x, groundHeight(x, -0.73) + h, -0.25);
    chime.material.opacity = 0;
    scene.add(chime);
    return chime;
  });
  const beacons = {};
  Object.entries(sites).forEach(([id, s]) => {
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.105),
      new THREE.MeshBasicMaterial({ color: 0xffda83, toneMapped: false }),
    );
    beacon.add(glowSprite(glow, 0xffcb50, 0.44));
    beacon.position.set(s.x, groundHeight(s.x, s.z) + 2.15, s.z);
    scene.add(beacon);
    beacons[id] = beacon;
  });
  const timer = new THREE.Timer();
  timer.connect(document);
  let arrival = false,
    focusedSite = null,
    boatTime = 0,
    active = false,
    t = 0,
    seconds = 0,
    updateIn = 0,
    heatIn = 0,
    quality = 'auto';
  const temp = new THREE.Vector3(),
    fogColor = new THREE.Color(),
    forestFog = new THREE.Color(0x7d9989),
    ashFog = new THREE.Color(0xe4ab78);
  const pixelRatio = () =>
    Math.min(devicePixelRatio, quality === 'low' ? 0.85 : matchMedia('(pointer:coarse)').matches ? 1.2 : 1.55);
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  hero.setActive(false);
  renderer.setAnimationLoop(() => {
    timer.update();
    const dt = Math.min(0.6, Math.max(0, timer.getDelta()));
    t += dt;
    if (active) seconds += dt;
    // Small movement steps preserve collision and walking speed when GPU frames run long.
    const steps = Math.max(1, Math.ceil(dt / 0.04));
    for (let step = 0; step < steps; step++) hero.update(dt / steps, t);
    keeper.update(dt);
    const p = hero.getPosition();
    const loc = placeName(p.x, p.z);
    const forest = Math.max(0, 1 - Math.hypot(p.x + 25, p.z - 2) / 20);
    const ash = Math.max(0, 1 - Math.hypot(p.x + 46, p.z + 34) / 23);
    ashHaze.visible = ash > 0.005;
    ashHaze.material.uniforms.density.value = ash;
    if (ashHaze.visible) ashHaze.position.copy(camera.position);
    fogColor
      .copy(clearColor)
      .lerp(forestFog, forest * 0.8)
      .lerp(ashFog, ash);
    scene.fog.color.copy(fogColor);
    scene.fog.density = 0.0063 + 0.018 * forest + 0.016 * ash;
    sunlight.intensity = 2.35 - forest * 1.0;
    sunlight.color.setRGB(1, 0.755 - 0.13 * ash, 0.407 - 0.16 * ash);
    ambient.intensity = 1.5 - forest * 0.28;
    sunlight.target.position.set(Math.round(p.x), 0, Math.round(p.z));
    sunlight.position.copy(sunlight.target.position).add(temp.set(-40, 65, 32));
    const pending = destinations(progress),
      target = nearestSite(p, Infinity, pending);
    guide(t, dt, p, sites[target]);
    lights.position.y = Math.sin(t * 0.75) * 0.19;
    lights.material.opacity = 0.77 + 0.18 * Math.sin(t * 1.4);
    for (const [id, b] of Object.entries(beacons)) {
      b.visible = pending.includes(id);
      b.rotation.y = t;
      b.position.y = groundHeight(sites[id].x, sites[id].z) + 2.15 + Math.sin(t * 1.8) * 0.07;
    }
    realm.update(t, dt, progress);
    flora.update(t, dt);
    for (const light of shrineChimes) light.material.opacity *= Math.exp(-dt * 1.9);
    if (focusedSite === 'keeper') {
      const k = keeper.root.position,
        dx = p.x - k.x,
        dz = p.z - k.z,
        a = Math.atan2(dx, dz);
      keeper.root.rotation.y = a;
      camera.position.set(k.x + 4.8 * Math.sin(a + 0.57), k.y + 2.0, k.z + 4.8 * Math.cos(a + 0.57));
      camera.lookAt(k.x, k.y + 0.92, k.z);
    } else if (focusedSite === 'mill') {
      camera.position.set(13.7, groundHeight(13.7, -2.2) + 2.6, -2.2);
      camera.lookAt(20.47, groundHeight(20.47, -6.1) + 1.35, -6.1);
    } else if (focusedSite === 'shrine') {
      camera.position.set(-26.8, groundHeight(-26.8, 6.8) + 2.1, 6.8);
      camera.lookAt(-26.8, groundHeight(-26.8, -0.73) + 1.75, -0.73);
    }
    ferry.root.visible = progress.finished;
    if (ferry.root.visible) {
      pilot.update(dt);
      boatTime += dt;
      const x = -25 + 13 * (1 - Math.exp(-boatTime * 0.055));
      ferry.root.position.set(x, waterLevel + 0.06 + Math.sin(t * 2) * 0.04, riverZ(x));
      ferry.root.rotation.z = Math.sin(t * 1.15) * 0.035;
      ferry.root.rotation.y = -Math.PI / 2 - Math.atan2(riverZ(x + 1) - riverZ(x - 1), 2);
      ferry.scarf.rotation.y = 0.3 * Math.sin(t * 4);
      if (arrival) {
        camera.position.set(x + 7.8, waterLevel + 3.15, riverZ(x + 7.8) + 3.0);
        camera.lookAt(x, waterLevel - 0.48, riverZ(x));
      }
    }
    if (active && Math.hypot(p.x + 46, p.z + 34) < 3.3 && (heatIn -= dt) <= 0) {
      heatIn = 1.4;
      onHeat();
    }
    if ((updateIn -= dt) <= 0) {
      updateIn = 0.085;
      onFrame({
        position: p,
        heading: hero.getHeading(),
        stamina: hero.getStamina?.() ?? 1,
        near: nearestSite(p),
        place: loc,
        target,
        seconds,
      });
    }
    renderer.render(scene, camera);
  });
  return {
    hero,
    elapsed: () => seconds,
    showArrival(value) {
      arrival = value;
      if (value) boatTime = 0;
    },
    focusSite(id) {
      focusedSite = id;
    },
    soundStone(note) {
      shrineChimes[note].material.opacity = 1;
    },
    setActive(value) {
      active = value;
      hero.setActive(value);
    },
    quality(value) {
      quality = value;
      renderer.shadowMap.enabled = value !== 'low';
      resize();
    },
    reset() {
      seconds = 0;
      hero.respawn?.({ x: 0, z: 18 });
      hero.recenter();
    },
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      timer.dispose();
      hero.dispose();
      keeper.dispose();
      pilot.dispose();
      flora.dispose();
      realm.dispose();
      glow.dispose();
      sky.dispose();
      renderer.dispose();
    },
  };
}
