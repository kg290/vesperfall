import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const characters = new URL('./assets/characters/', import.meta.url);
const clamp = THREE.MathUtils.clamp;
const fade = (rate, dt) => 1 - Math.exp(-rate * dt);
const turn = (from, to, amount) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;
const motionKeys = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowLeft',
  'ArrowDown',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
  'Space',
  'KeyX',
  'KeyQ',
  'KeyZ',
]);
const rollDuration = 0.53;

function releaseObject(root) {
  const resources = new Set();
  root.traverse((node) => {
    if (node.skeleton) resources.add(node.skeleton);
    if (node.geometry) resources.add(node.geometry);
    for (const material of [node.material].flat()) {
      if (!material) continue;
      resources.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
    }
  });
  for (const item of resources) {
    item.dispose();
    if (item.isTexture) item.source.data?.close?.();
  }
}

function clothDetail(material) {
  if (
    material.map ||
    !material.isMeshStandardMaterial ||
    !/wool|woven|linen|leather|felt/i.test(material.name)
  )
    return;
  const leather = /leather/i.test(material.name);
  material.customProgramCacheKey = () => (leather ? 'keeper-hide' : 'keeper-weave');
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vGarmentPosition;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGarmentPosition = position;',
      );
    shader.fragmentShader =
      'varying vec3 vGarmentPosition;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 fiber = vGarmentPosition;
      float mottle = sin(dot(fiber, vec3(21.,30.,13.)) + 1.9*sin(dot(fiber,vec3(32.,-17.,25.))));
      vec2 threads = vec2(dot(fiber,vec3(1.,.08,.71)), dot(fiber,vec3(-.1,1.,.2))) * ${leather ? '260.' : '470.'};
      vec2 visibleWeave = vec2(1.) - smoothstep(vec2(.55),vec2(2.9),fwidth(threads));
      diffuseColor.rgb *= 1. + ${leather ? '.036' : '.025'}*mottle + .025*dot(sin(threads),visibleWeave);`,
      );
  };
}

function prepareAvatar(gltf, name, forward = '+Z', detail = false) {
  const body = gltf.scene;
  body.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body, true);
  const height = box.max.y - box.min.y;
  if (!Number.isFinite(height) || height < 0.0001) {
    releaseObject(body);
    throw new Error('This model has no visible character geometry.');
  }
  const root = new THREE.Group(),
    fit = new THREE.Group();
  const scale = 1.75 / height;
  fit.scale.setScalar(scale);
  fit.position.set(
    (-(box.min.x + box.max.x) * scale) / 2,
    -box.min.y * scale,
    (-(box.min.z + box.max.z) * scale) / 2,
  );
  fit.add(body);
  root.add(fit);
  root.rotation.y = forward === '-Z' ? Math.PI : 0;
  body.traverse((node) => {
    if (node.isMesh) node.castShadow = node.receiveShadow = true;
  });
  if (detail) {
    const materials = new Set();
    body.traverse((node) => {
      if (node.isMesh) for (const mat of [node.material].flat()) materials.add(mat);
    });
    materials.forEach(clothDetail);
  }
  const mixer = new THREE.AnimationMixer(body);
  const clips = gltf.animations || [];
  const match = (regex) => clips.find((clip) => regex.test(clip.name));
  const idle = match(/(?:^|[|_: ])(?:idle|standing)(?:[_. :]|$)/i) || match(/idle/i);
  const walk = match(/walking[_ ]?a$|^walk$/i) || match(/walk/i);
  const run = match(/running[_ ]?a$|^run$/i) || match(/run|sprint/i);
  const roll = match(/roll|dodge[_ ]?forward/i);
  const states = { idle, walk: walk || run || idle, run: run || walk || idle, roll: roll || walk || idle };
  let action;
  function play(state) {
    const clip = states[state];
    if (!clip) return;
    const next = mixer.clipAction(clip);
    if (next === action) return;
    next
      .reset()
      .setEffectiveWeight(1)
      .setEffectiveTimeScale(state === 'roll' && roll ? clip.duration / rollDuration : 1)
      .play();
    if (action) action.crossFadeTo(next, state === 'roll' ? 0.065 : 0.16, false);
    action = next;
  }
  play('idle');
  mixer.update(0);
  return {
    root,
    name,
    animations: clips.map((c) => c.name),
    nativeRoll: /roll/i.test(roll?.name || ''),
    play,
    update: (dt) => mixer.update(dt),
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(body);
      releaseObject(root);
    },
  };
}

async function readAvatar(source, forward) {
  if (source instanceof Blob) {
    const manager = new THREE.LoadingManager();
    manager.setURLModifier((url) => {
      if (/^(data:|blob:)/.test(url)) return url;
      throw new Error('Embed all textures and buffers in the character GLB before importing it.');
    });
    const gltf = await new GLTFLoader(manager).parseAsync(await source.arrayBuffer(), '');
    return prepareAvatar(gltf, source.name || 'Local traveler', forward);
  }
  const url = new URL(String(source), document.baseURI);
  const gltf = await new GLTFLoader().loadAsync(url.href);
  const detail = ['Orin.glb', 'Pilot.glb', 'traveler.glb'].some(
    (file) => url.href === new URL(file, characters).href,
  );
  return prepareAvatar(gltf, decodeURIComponent(url.pathname.split('/').pop()), forward, detail);
}

// A failed model download still leaves a visible, controllable traveler on the road.
function cloak(keeper = false) {
  const root = new THREE.Group();
  function piece(geometry, color, x, y, z) {
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.95 }),
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    root.add(mesh);
    return mesh;
  }
  const coat = keeper ? 0x7e6991 : 0x586d48;
  piece(new THREE.CylinderGeometry(0.2, 0.38, 0.83, 7), coat, 0, 0.83, 0);
  piece(new THREE.IcosahedronGeometry(0.36, 1), coat, 0, 1.4, 0);
  piece(new THREE.IcosahedronGeometry(0.23, 0), 0xd5ad83, 0, 1.4, 0.16);
  piece(new THREE.BoxGeometry(0.37, 0.32, 0.19), 0x795d42, 0, 1.02, -0.24);
  for (const x of [-0.14, 0.14]) piece(new THREE.BoxGeometry(0.17, 0.37, 0.23), 0x524b44, x, 0.19, 0);
  return {
    root,
    name: 'Trail cloak',
    animations: [],
    nativeRoll: false,
    play() {},
    update() {},
    dispose() {
      releaseObject(root);
    },
  };
}

async function makeResident(file) {
  let avatar;
  try {
    avatar = await readAvatar(new URL(file, characters));
  } catch {
    avatar = cloak(true);
  }
  return { root: avatar.root, update: avatar.update, dispose: avatar.dispose };
}

export function createKeeper() {
  return makeResident('Orin.glb');
}

export async function createPilot() {
  const pilot = await makeResident('Pilot.glb');
  pilot.root.name = 'Ferry pilot';
  pilot.root.scale.multiplyScalar(0.95);
  return pilot;
}

export async function createExplorer({
  scene,
  camera,
  canvas,
  groundHeight,
  obstacles = [],
  isWalkableGround,
  spawn,
}) {
  const doc = canvas.ownerDocument,
    view = doc.defaultView;
  const root = new THREE.Group(),
    pivot = new THREE.Group(),
    socket = new THREE.Group();
  root.name = 'Traveler';
  pivot.position.y = 0.78;
  socket.position.y = -0.78;
  root.add(pivot);
  pivot.add(socket);
  scene.add(root);
  root.position.set(spawn.x, groundHeight(spawn.x, spawn.z), spawn.z);
  root.rotation.y = Math.PI;
  let avatar;
  try {
    const response = await fetch(new URL('avatar.json', characters));
    if (!response.ok) throw new Error('Missing avatar configuration');
    const config = await response.json();
    avatar = await readAvatar(new URL(config.model, characters), config.forward);
  } catch {
    try {
      avatar = await readAvatar(new URL('Rogue_Hooded.glb', characters));
    } catch {
      avatar = cloak();
    }
  }
  socket.add(avatar.root);

  const keys = new Set(),
    stick = new THREE.Vector2(),
    velocity = new THREE.Vector2(),
    direction = new THREE.Vector2();
  const follow = root.position.clone(),
    eye = new THREE.Vector3(),
    aim = new THREE.Vector3();
  let active = false,
    disposed = false,
    loadTicket = 0,
    pointer = null,
    lastX = 0,
    lastY = 0;
  let yaw = 0,
    pitch = 0.235,
    distance = 5.65,
    rollLeft = 0,
    rollCooldown = 0,
    rollX = 0,
    rollZ = -1;
  let stamina = 1,
    rechargeDelay = 0,
    exhausted = false,
    jumpY = 0,
    jumpSpeed = 0;
  const originalTouch = canvas.style.touchAction;
  canvas.style.touchAction = 'none';
  const cameraSolids = [];
  for (const o of obstacles) {
    if (o.contains) continue;
    const radius = o.radius ?? o.r;
    const x = o.x ?? (o.minX + o.maxX) / 2,
      z = o.z ?? (o.minZ + o.maxZ) / 2;
    const halfX = radius ?? (o.maxX - o.minX) / 2,
      halfZ = radius ?? (o.maxZ - o.minZ) / 2;
    const thin = Math.min(halfX, halfZ),
      width = Math.max(halfX, halfZ);
    // Low fences and parapets can pass under the camera; buildings and trunks block its arm.
    const height =
      o.height ?? (radius ? Math.max(5, radius * 8) : thin < 0.22 ? 1.25 : Math.max(2.6, width * 2.4));
    const y = groundHeight(x, z),
      pad = 0.16;
    cameraSolids.push({
      x,
      z,
      radius: radius && radius + pad,
      box: new THREE.Box3(
        new THREE.Vector3(x - halfX - pad, o.minY ?? y - 1, z - halfZ - pad),
        new THREE.Vector3(x + halfX + pad, (o.maxY ?? y + height) + pad, z + halfZ + pad),
      ),
    });
  }
  const cameraRay = new THREE.Ray(),
    hit = new THREE.Vector3();
  function keepCameraClear() {
    const origin = cameraRay.origin.copy(root.position);
    origin.y += 1.35;
    const ray = cameraRay.direction.copy(camera.position).sub(origin);
    let limit = ray.length();
    if (limit < 0.001) return;
    ray.multiplyScalar(1 / limit);
    for (const { x, z, radius, box } of cameraSolids) {
      if (!cameraRay.intersectBox(box, hit)) continue;
      let entry = box.containsPoint(origin) ? 0 : hit.distanceTo(origin);
      if (entry >= limit) continue;
      if (radius) {
        const ax = origin.x - x,
          az = origin.z - z,
          a = ray.x * ray.x + ray.z * ray.z;
        const b = ax * ray.x + az * ray.z,
          c = ax * ax + az * az - radius * radius;
        const d = b * b - a * c;
        if (d < 0 || (a < 1e-9 && c > 0)) continue;
        if (a >= 1e-9) {
          const span = Math.sqrt(d);
          entry = Math.max(entry, (-b - span) / a);
          if (entry > (-b + span) / a || entry >= limit) continue;
          const y = origin.y + ray.y * entry;
          if (y < box.min.y || y > box.max.y) continue;
        }
      }
      limit = Math.max(0.04, entry - 0.035);
    }
    camera.position.copy(origin).addScaledVector(ray, limit);
  }
  function blocked(x, z) {
    const r = 0.34;
    if (x * x + z * z > 87 * 87 || (isWalkableGround && !isWalkableGround(x, z))) return true;
    for (const o of obstacles) {
      if (typeof o.contains === 'function') {
        if (o.contains(x, z, r)) return true;
      } else if (o.minX !== undefined) {
        const dx = x - clamp(x, o.minX, o.maxX),
          dz = z - clamp(z, o.minZ, o.maxZ);
        if (dx * dx + dz * dz < r * r) return true;
      } else {
        const dx = x - o.x,
          dz = z - o.z,
          radius = (o.radius ?? o.r) + r;
        if (dx * dx + dz * dz < radius * radius) return true;
      }
    }
    return false;
  }
  function move(dx, dz) {
    const pos = root.position,
      steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
    for (let i = 0; i < steps; i++) {
      const x = pos.x + dx / steps,
        z = pos.z + dz / steps;
      if (!blocked(x, pos.z)) pos.x = x;
      if (!blocked(pos.x, z)) pos.z = z;
    }
    pos.y = groundHeight(pos.x, pos.z) + jumpY;
  }
  function intent() {
    const has = (a, b) => Number(keys.has(a) || keys.has(b));
    direction.set(
      stick.x + has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'),
      -stick.y + has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown'),
    );
    if (direction.lengthSq() > 1) direction.normalize();
    const side = direction.x,
      forward = direction.y;
    direction.set(
      side * Math.cos(yaw) + forward * Math.sin(yaw),
      side * Math.sin(yaw) - forward * Math.cos(yaw),
    );
    return direction;
  }
  function roll() {
    if (!active || rollCooldown > 0 || jumpY > 0 || jumpSpeed > 0 || stamina < 0.2 || disposed) return false;
    const dir = intent();
    if (dir.lengthSq() > 0.01) {
      dir.normalize();
      rollX = dir.x;
      rollZ = dir.y;
    } else {
      rollX = Math.sin(root.rotation.y);
      rollZ = Math.cos(root.rotation.y);
    }
    root.rotation.y = Math.atan2(rollX, rollZ);
    rollLeft = rollDuration;
    rollCooldown = 0.92;
    stamina -= 0.2;
    rechargeDelay = 0.7;
    return true;
  }
  function jump() {
    if (!active || disposed || jumpY > 0 || jumpSpeed > 0 || rollLeft > 0 || stamina < 0.12) return false;
    jumpSpeed = 5.5;
    stamina -= 0.12;
    rechargeDelay = 0.55;
    return true;
  }
  function orbit(dx, dy) {
    if (!active || !Number.isFinite(dx + dy)) return;
    yaw -= dx * 0.005;
    pitch = clamp(pitch + dy * 0.004, -0.035, 0.95);
  }
  function recenter() {
    yaw = Math.atan2(Math.sin(root.rotation.y), -Math.cos(root.rotation.y));
    pitch = 0.235;
    distance = 5.65;
  }
  function cameraPose(dt, snap = false) {
    follow.lerp(root.position, snap ? 1 : fade(12, dt));
    const sx = Math.sin(yaw),
      cz = Math.cos(yaw),
      horizontal = distance * Math.cos(pitch);
    eye.set(
      follow.x - sx * horizontal,
      follow.y + 1.35 + distance * Math.sin(pitch),
      follow.z + cz * horizontal,
    );
    eye.y = Math.max(eye.y, groundHeight(eye.x, eye.z) + 0.55);
    camera.position.lerp(eye, snap ? 1 : fade(16, dt));
    keepCameraClear();
    aim.set(follow.x + sx * 1.15, follow.y + 1.45, follow.z - cz * 1.15);
    camera.lookAt(aim);
  }
  cameraPose(0, true);
  function update(dt) {
    if (disposed || !Number.isFinite(dt)) return;
    dt = clamp(dt, 0, 0.08);
    rollCooldown = Math.max(0, rollCooldown - dt);
    let pose = 'idle';
    if (active) {
      yaw += (Number(keys.has('KeyZ')) - Number(keys.has('KeyQ'))) * 1.8 * dt;
      rechargeDelay = Math.max(0, rechargeDelay - dt);
      if (jumpSpeed || jumpY > 0) {
        jumpY = Math.max(0, jumpY + jumpSpeed * dt - 7.25 * dt * dt);
        jumpSpeed = jumpY ? jumpSpeed - 14.5 * dt : 0;
      }
      const oldX = root.position.x,
        oldZ = root.position.z;
      if (rollLeft > 0) {
        const elapsed = Math.min(dt, rollLeft);
        rollLeft -= elapsed;
        move(rollX * elapsed * 7.7, rollZ * elapsed * 7.7);
        const phase = 1 - rollLeft / rollDuration;
        pivot.rotation.x = avatar.nativeRoll ? 0 : 2 * Math.PI * (phase * phase * (3 - 2 * phase));
        velocity.set(0, 0);
        pose = 'roll';
      } else {
        pivot.rotation.x = 0;
        const dir = intent();
        const run = !exhausted && (keys.has('ShiftLeft') || keys.has('ShiftRight') || stick.length() > 0.89);
        velocity.lerp(dir.multiplyScalar(run ? 7.3 : 4.1), fade(dir.lengthSq() > 0.001 ? 16 : 24, dt));
        if (velocity.lengthSq() < 0.001) velocity.set(0, 0);
        move(velocity.x * dt, velocity.y * dt);
        const dx = root.position.x - oldX,
          dz = root.position.z - oldZ;
        if (Math.hypot(dx, dz) > 0.08 * dt) {
          root.rotation.y = turn(root.rotation.y, Math.atan2(dx, dz), fade(17, dt));
          pose = run && velocity.length() > 4.6 ? 'run' : 'walk';
          if (pose === 'run') {
            stamina = Math.max(0, stamina - dt * 0.105);
            rechargeDelay = 0.55;
            if (stamina === 0) exhausted = true;
          }
        }
      }
      if (rechargeDelay === 0) stamina = Math.min(1, stamina + dt * 0.25);
      if (stamina >= 0.3) exhausted = false;
    }
    avatar.play(pose);
    avatar.update(dt);
    cameraPose(dt);
  }
  function stopInput() {
    keys.clear();
    stick.set(0, 0);
    velocity.set(0, 0);
    rollLeft = 0;
    pivot.rotation.x = 0;
    if (pointer !== null && canvas.hasPointerCapture?.(pointer)) canvas.releasePointerCapture(pointer);
    pointer = null;
  }
  function keyDown(event) {
    if (
      !active ||
      !motionKeys.has(event.code) ||
      event.defaultPrevented ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey ||
      event.isComposing
    )
      return;
    const el = event.target;
    if (el !== doc.body && el !== doc.documentElement && el !== canvas && el !== doc && el !== view) return;
    event.preventDefault();
    keys.add(event.code);
    if (event.code === 'Space' && !event.repeat) roll();
    if (event.code === 'KeyX' && !event.repeat) jump();
  }
  function keyUp(event) {
    keys.delete(event.code);
  }
  function down(event) {
    if (!active || pointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
    pointer = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(pointer);
    canvas.focus({ preventScroll: true });
  }
  function drag(event) {
    if (pointer !== event.pointerId) return;
    orbit(event.clientX - lastX, event.clientY - lastY);
    lastX = event.clientX;
    lastY = event.clientY;
  }
  function up(event) {
    if (pointer === event.pointerId) pointer = null;
  }
  function zoom(event) {
    if (!active) return;
    event.preventDefault();
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    distance = clamp(distance * Math.exp(clamp(event.deltaY * units * 0.0014, -1, 1)), 2.9, 10.5);
  }
  function hidden() {
    if (doc.hidden) stopInput();
  }
  const controller = new AbortController(),
    signal = controller.signal;
  view.addEventListener('keydown', keyDown, { signal });
  view.addEventListener('keyup', keyUp, { signal });
  view.addEventListener('blur', stopInput, { signal });
  doc.addEventListener('visibilitychange', hidden, { signal });
  canvas.addEventListener('pointerdown', down, { signal });
  canvas.addEventListener('pointermove', drag, { signal });
  canvas.addEventListener('pointerup', up, { signal });
  canvas.addEventListener('pointercancel', up, { signal });
  canvas.addEventListener('lostpointercapture', up, { signal });
  canvas.addEventListener('wheel', zoom, { passive: false, signal });
  return {
    update,
    roll,
    jump,
    getStamina: () => stamina,
    respawn(point = spawn) {
      if (disposed || !Number.isFinite(point.x + point.z)) return;
      stopInput();
      jumpY = jumpSpeed = rechargeDelay = rollCooldown = 0;
      exhausted = false;
      stamina = 1;
      root.position.set(point.x, groundHeight(point.x, point.z), point.z);
      cameraPose(0, true);
    },
    orbit,
    recenter,
    setActive(value) {
      active = Boolean(value) && !disposed;
      if (!active) stopInput();
    },
    setStick(x, y) {
      if (active && Number.isFinite(x + y)) stick.set(clamp(x, -1, 1), clamp(y, -1, 1));
    },
    getPosition() {
      const { x, y, z } = root.position;
      return { x, y, z };
    },
    getHeading() {
      return Math.atan2(Math.sin(yaw), Math.cos(yaw));
    },
    async loadModel(source) {
      if (disposed) throw new Error('The traveler is no longer active.');
      const ticket = ++loadTicket,
        next = await readAvatar(source);
      if (disposed || ticket !== loadTicket) {
        next.dispose();
        return null;
      }
      socket.remove(avatar.root);
      avatar.dispose();
      avatar = next;
      socket.add(avatar.root);
      return { name: avatar.name, animations: avatar.animations };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopInput();
      controller.abort();
      canvas.style.touchAction = originalTouch;
      scene.remove(root);
      avatar.dispose();
    },
  };
}
