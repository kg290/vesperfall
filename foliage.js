import * as THREE from 'three';
import { isWalkableGround, pathWeight } from './realm.js';

const TAU = Math.PI * 2;
const point = (x, y, z) => new THREE.Vector3(x, y, z);
const upright = point(0, 1, 0);

function seeded(seed) {
  return (min = 0, max = 1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return min + ((max - min) * seed) / 4294967296;
  };
}

// A branch has a continuous grain and an irregular cross-section through each fork.
function treeShape(species, seed) {
  const rand = seeded(seed),
    positions = [],
    uvs = [],
    indices = [],
    sprays = [];
  function branch(centers, radii, sides = 6) {
    let v = 0;
    const base = positions.length / 3,
      phase = rand(0, TAU);
    const seam = point(1, 0.2, 0);
    for (let i = 0; i < centers.length; i++) {
      const center = centers[i];
      if (i) v += center.distanceTo(centers[i - 1]) * 0.36;
      const tangent = centers[Math.min(i + 1, centers.length - 1)]
        .clone()
        .sub(centers[Math.max(0, i - 1)])
        .normalize();
      seam.addScaledVector(tangent, -seam.dot(tangent)).normalize();
      const across = tangent.clone().cross(seam);
      for (let j = 0; j <= sides; j++) {
        const angle = (j * TAU) / sides;
        const r = radii[i] * (1 + 0.09 * Math.cos(angle * 3 + phase) + 0.06 * Math.sin(angle * 5 - i * 0.25));
        const p = center
          .clone()
          .addScaledVector(seam, Math.cos(angle) * r)
          .addScaledVector(across, Math.sin(angle) * r);
        positions.push(p.x, p.y, p.z);
        uvs.push((j / sides) * (radii[0] > 0.4 ? 2.5 : 1), v);
        if (i && j) {
          const b = base + i * (sides + 1) + j,
            a = b - sides - 1;
          indices.push(a - 1, a, b - 1, a, b, b - 1);
        }
      }
    }
  }
  function extend(start, angle, reach, height) {
    return point(start.x + Math.cos(angle) * reach, start.y + height, start.z + Math.sin(angle) * reach);
  }
  function spray(at, direction, width, height, angle, light) {
    sprays.push({ at, direction, width, height, angle, roll: rand(-0.34, 0.34), light });
  }
  if (species === 'oak') {
    const trunk = [
      point(0, -0.45, 0),
      point(0.08, 0.3, 0.04),
      point(-0.15, 1.8, 0.12),
      point(0.19, 3.7, 0.27),
      point(0.37, 5.8, 0.12),
      point(0.12, 7.8, -0.14),
      point(-0.3, 9.3, 0.15),
      point(0.09, 11.3, 0.4),
    ];
    branch(trunk, [0.98, 0.91, 0.66, 0.56, 0.43, 0.29, 0.17, 0.04], 13);
    for (let i = 0; i < 9; i++) {
      const a = (i * TAU) / 9 + rand(-0.24, 0.24),
        len = rand(1.7, 3.4);
      branch(
        [
          point(0, rand(0.6, 1.4), 0),
          extend(trunk[0], a, 0.8, 0.62),
          extend(trunk[0], a + 0.12, len * 0.55, 0.48),
          extend(trunk[0], a - 0.11, len, -0.15),
        ],
        [0.39, 0.37, 0.24, 0.025],
        7,
      );
    }
    for (let i = 0; i < 15; i++) {
      const fraction = i / 14,
        a = i * 2.39996 + rand(-0.3, 0.3),
        reach = rand(3.8, 5.8) * (1 - 0.43 * fraction);
      const start = point(rand(-0.15, 0.26), 2.9 + fraction * 6.8, rand(-0.24, 0.22));
      const elbow = extend(start, a, reach * 0.4, rand(0.8, 1.85));
      const fork = extend(elbow, a + rand(-0.43, 0.43), reach * 0.46, rand(0.3, 1.22));
      const tip = extend(fork, a + rand(-0.55, 0.55), reach * 0.3, rand(0.8, 1.9));
      branch([start, elbow, fork, tip], [rand(0.24, 0.38) * (1 - 0.3 * fraction), 0.23, 0.13, 0.03], 8);
      for (let j = 0; j < 4; j++) {
        const root = j === 3 ? fork : elbow.clone().lerp(fork, j * 0.37);
        const b = a + (j % 2 ? -1 : 1) * rand(0.42, 1.2),
          span = rand(1.25, 2.25);
        const joint = extend(root, b, span * 0.62, rand(0.48, 0.98));
        const end = extend(joint, b + rand(-0.4, 0.4), span * 0.58, rand(0.6, 1.36));
        branch([root, joint, end], [0.13, 0.075, 0.018], 5);
        for (let n = 0; n < 4; n++) {
          const theta = b + n * 1.6 + rand(-0.28, 0.28);
          const at = joint
            .clone()
            .lerp(end, rand(0.28, 1))
            .add(point(rand(-0.3, 0.3), rand(-0.35, 0.18), rand(-0.3, 0.3)));
          spray(
            at,
            theta,
            rand(2.0, 3.15),
            rand(1.6, 2.7),
            rand(0.4, 1.1),
            rand(0.72, 1.1) + fraction * 0.09,
          );
        }
      }
      for (let j = 0; j < 3; j++) spray(tip, a + j * 2.1, 2.75, 2.15, rand(0.2, 0.9), rand(0.82, 1.18));
    }
  } else if (species === 'birch') {
    const lean = rand(-1, 1),
      trunk = [
        point(0, -0.25, 0),
        point(0.08, 2.8, -0.1),
        point(lean * 0.28, 5.5, 0.1),
        point(lean * 0.64, 8.2, 0.32),
        point(lean, 11.6, 0.28),
      ];
    branch(trunk, [0.24, 0.19, 0.15, 0.11, 0.016], 8);
    for (let j = 0; j < 14; j++) {
      const f = j / 14,
        a = j * 2.39996 + rand(-0.4, 0.4),
        reach = (1 - f * 0.66) * rand(1.65, 2.85);
      const start = point(lean * f, 2.9 + f * 8.5, f * 0.25);
      const middle = extend(start, a, reach * 0.6, 0.65),
        tip = extend(middle, a + 0.22, reach * 0.47, 0.82);
      branch([start, middle, tip], [0.086 * (1 - f * 0.4), 0.048, 0.012], 5);
      for (let n = 0; n < 5; n++) {
        const at = middle.clone().lerp(tip, rand(0.05, 1.0));
        spray(at, a + n * 1.28, rand(1.25, 2.2), rand(1.45, 2.45), rand(0.5, 1.46), rand(0.8, 1.24));
      }
    }
  } else {
    branch(
      [point(0, -0.24, 0), point(0.06, 4.2, 0), point(-0.05, 8, 0), point(0, 12.1, 0.07)],
      [0.29, 0.19, 0.115, 0.015],
      7,
    );
    for (let level = 0; level < 12; level++) {
      const f = level / 12,
        span = (1 - f) ** 0.84 * 3.25 + 0.22;
      const whorl = level % 2 ? 9 : 8;
      for (let j = 0; j < whorl; j++) {
        const a = (j * TAU) / whorl + level * 1.73 + rand(-0.13, 0.13);
        const at = point(Math.sin(a) * 0.12, 1.0 + level * 0.92 + rand(-0.29, 0.25), Math.cos(a) * 0.12);
        spray(
          at,
          a,
          span * rand(0.75, 1.04),
          span * rand(1.06, 1.31),
          rand(1.49, 1.94),
          rand(0.68, 1.02) + f * 0.1,
        );
      }
    }
    spray(point(0, 11.25, 0), 0, 0.85, 1.12, 0.1, 1);
  }
  const bark = new THREE.BufferGeometry();
  bark.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bark.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bark.setIndex(indices);
  bark.computeVertexNormals();
  return { bark, sprays };
}

function bentCard(crossed) {
  const verts = [],
    uvs = [],
    indices = [];
  for (let plane = 0; plane < (crossed ? 2 : 1); plane++) {
    const start = verts.length / 3,
      a = plane * 1.48;
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++) {
        const x = i * 0.5 - 0.5,
          y = j * 0.5,
          z = 0.15 * x * x + 0.18 * y * y;
        verts.push(x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a));
        uvs.push(i * 0.5, y);
        if (i && j) {
          const b = start + j * 3 + i;
          indices.push(b - 4, b - 3, b - 1, b - 3, b, b - 1);
        }
      }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function mossStone() {
  const geo = new THREE.IcosahedronGeometry(1, 2),
    pos = geo.getAttribute('position');
  const colors = [],
    color = new THREE.Color(),
    stone = new THREE.Color(0x78786c),
    moss = new THREE.Color(0x778147);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const noise = Math.sin(x * 4 + z * 2) * Math.cos(y * 3.1 - z * 5.3);
    const k = 1 + 0.18 * noise + Math.sin(z * 4.7 + x * 3.8) * 0.09;
    pos.setXYZ(i, x * k + y * 0.11, y * k * 0.73, z * k * 0.87);
    color.copy(stone).lerp(moss, THREE.MathUtils.clamp(2.8 * (y - 0.21 + noise * 0.33), 0, 1));
    color.multiplyScalar(0.77 + 0.13 * noise + 0.18 * y);
    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createFoliage(scene, groundHeight) {
  const group = new THREE.Group(),
    obstacles = [],
    occupied = [],
    batches = new Map();
  group.name = 'Valley woodlands and meadows';
  scene.add(group);
  const rand = seeded(717955),
    loader = new THREE.TextureLoader(),
    textures = [],
    materials = [],
    geos = new Set();
  const time = { value: 0 };
  const compact = matchMedia('(pointer: coarse)').matches;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const texture = (name, repeat = false) => {
    const map = loader.load(new URL('./assets/flora/' + name + '.webp', import.meta.url).href);
    map.colorSpace = THREE.SRGBColorSpace;
    if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
    textures.push(map);
    return map;
  };
  function wood(name) {
    const mat = new THREE.MeshStandardMaterial({ map: texture(name, true), roughness: 0.95, metalness: 0 });
    materials.push(mat);
    return mat;
  }
  function leafMaterial(name) {
    const mat = new THREE.MeshLambertMaterial({
      map: texture(name),
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      emissive: 0x121a0c,
      emissiveIntensity: 0.34,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.groveTime = time;
      shader.vertexShader =
        'uniform float groveTime;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
         float phase = dot(instanceMatrix[3].xz, vec2(0.34,0.21));
         float breeze = sin(groveTime * 1.55 + phase) + 0.36 * sin(groveTime * 2.13 + phase * 1.86);
         transformed.x += breeze * 0.039 * uv.y * uv.y;
         transformed.z += breeze * 0.010 * uv.y;`,
        );
    };
    materials.push(mat);
    return mat;
  }
  const single = bentCard(false),
    tuft = bentCard(true);
  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
  materials.push(stoneMat);
  const styles = new Map();
  function style(name, geometry, material, range = Infinity, casts = false) {
    styles.set(name, { geometry, material, range, casts });
    geos.add(geometry);
  }
  const woods = { oak: wood('bark'), birch: wood('silver-bark') };
  const trees = {};
  for (const [name, key] of [
    ['oak', 901],
    ['birch', 129],
    ['spruce', 293],
  ]) {
    const form = treeShape(name, key);
    trees[name] = form;
    style(name + '-wood', form.bark, woods[name] || woods.oak, Infinity, true);
    style(name, single, leafMaterial(name), Infinity, true);
  }
  for (const name of ['meadow', 'fern', 'daisies', 'lupines']) {
    style(name, tuft, leafMaterial(name), name === 'fern' ? 90 : compact ? 54 : 68);
  }
  style('stone', mossStone(), stoneMat, Infinity, true);

  // Local batches give frustum culling meaningful bounds. Sub-centimetre meadow
  // detail also drops out at distance while the terrain's grass texture remains.
  const tileSize = 44,
    object = new THREE.Object3D(),
    transform = new THREE.Matrix4();
  function instance(key, matrix, light = 1) {
    const x = matrix.elements[12],
      z = matrix.elements[14];
    const cx = (Math.floor(x / tileSize) + 0.5) * tileSize,
      cz = (Math.floor(z / tileSize) + 0.5) * tileSize;
    const id = key + ':' + cx + ':' + cz;
    let batch = batches.get(id);
    if (!batch) {
      batch = { key, cx, cz, transforms: [], colors: [] };
      batches.set(id, batch);
    }
    const elements = matrix.elements;
    for (let i = 0; i < 16; i++) batch.transforms.push(i === 12 ? x - cx : i === 14 ? z - cz : elements[i]);
    batch.colors.push(light, light * rand(0.97, 1.04), light * rand(0.87, 1.03));
  }
  function place(key, x, y, z, yaw, pitch, roll, sx, sy, sz, light = 1) {
    object.position.set(x, y, z);
    object.rotation.set(pitch, yaw, roll, 'YXZ');
    object.scale.set(sx, sy, sz);
    object.updateMatrix();
    instance(key, object.matrix, light);
  }
  function addTree(species, x, z, scale, collision = true) {
    const y = groundHeight(x, z),
      yaw = rand(0, TAU),
      angle = new THREE.Quaternion().setFromAxisAngle(upright, yaw);
    const tree = new THREE.Matrix4().compose(
      point(x, y, z),
      angle,
      point(scale, scale * rand(0.92, 1.06), scale),
    );
    const form = trees[species];
    instance(species + '-wood', tree, rand(0.8, 1.1));
    for (const spray of form.sprays) {
      object.position.copy(spray.at);
      object.rotation.set(spray.angle, spray.direction, spray.roll, 'YXZ');
      object.scale.set(spray.width, spray.height, spray.width);
      object.updateMatrix();
      instance(species, transform.multiplyMatrices(tree, object.matrix), spray.light);
    }
    occupied.push({ x, z, r: scale * (species === 'oak' ? 3.9 : species === 'birch' ? 1.0 : 2.1) });
    if (collision) obstacles.push({ x, z, r: scale * (species === 'oak' ? 0.68 : 0.21) });
  }
  function clearing(x, z, margin = 0) {
    return (
      !isWalkableGround(x, z, margin) ||
      pathWeight(x, z) > 0.32 ||
      Math.hypot((x + 61) / (32 + margin), (z + 91) / (34 + margin)) < 1 ||
      (x > 29 - margin && x < 51 + margin && z < -34 + margin && z > -48 - margin) ||
      Math.hypot(x - 23, z - 3) < 11.8 + margin ||
      Math.hypot(x + 28, z - 1) < 5.5 + margin ||
      Math.hypot(x + 32, z + 1) < 4.5 + margin ||
      Math.hypot(x + 45, z + 34) < 9 + margin ||
      Math.hypot(x - 38, z + 34) < 9 + margin ||
      Math.hypot(x - 45, z - 17) < 11 + margin ||
      Math.hypot(x, z + 47) < 7.5 + margin ||
      (z < -57 && x > -22 - margin && x < 18 + margin) ||
      (Math.abs(x) < 5.8 + margin && z < -6 && z > -28)
    );
  }
  function treeSite(x, z, spacing) {
    if (clearing(x, z, 1) || (Math.abs(x) < 10 && z < 27 && z > -52)) return false;
    // The spring opens onto a fan of bare ash below the volcanic cone.
    if (z < -35 && z > -81) {
      const towardPeak = (-z - 34) / 57;
      if (Math.abs(x - (-46 - 15 * towardPeak)) < 5.2 + 5.5 * towardPeak) return false;
    }
    return occupied.every((o) => Math.hypot(x - o.x, z - o.z) > o.r + spacing);
  }
  addTree('oak', -13.2, 12.6, 1.45);
  addTree('oak', 13.0, 11.6, 1.39);
  for (const [x, z, s] of [
    [-25, 19, 1.03],
    [-14, -4, 0.96],
    [37, 9, 1.08],
    [-41, 4, 1.32],
    [-35, 7.5, 1.08],
    [-36, -7.7, 1.18],
    [-28, 10.0, 0.95],
    [-24, -6.6, 0.9],
    [27, -33, 1.07],
    [-37, -28, 1.14],
    [13, -46, 0.92],
    [-30, -67, 1.1],
    [36, -70, 1.24],
  ]) {
    if (treeSite(x, z, 1.6)) addTree('oak', x, z, s);
  }
  for (let i = 0; i < 62; i++) {
    const x = rand(-94, 94),
      z = rand(-90, 90);
    if (Math.abs(x) < 32 && z < 32 && z > -48) continue;
    if (treeSite(x, z, 4.2)) addTree('oak', x, z, rand(0.69, 1.26));
  }
  for (const [cx, cz] of [
    [-20, -22],
    [35, -8],
    [-44, 20],
    [8, -34],
    [-51, -43],
    [45, 31],
    [-21, 52],
    [53, -63],
  ]) {
    for (let i = 0; i < 6; i++) {
      const x = cx + rand(-5.3, 5.3),
        z = cz + rand(-4.1, 4.1);
      if (treeSite(x, z, 0.75)) addTree('birch', x, z, rand(0.76, 1.2));
    }
  }
  for (let i = 0; i < 210; i++) {
    const a = rand(0, TAU),
      radius = rand(66, 112),
      x = Math.cos(a) * radius,
      z = Math.sin(a) * radius;
    if (Math.abs(x) < 24 && z < -55) continue;
    if (treeSite(x, z, 1.0)) addTree('spruce', x, z, rand(0.62, 1.48), radius < 88);
  }

  for (let n = 0; n < 165; n++) {
    const x = rand(-77, 77),
      z = rand(-78, 73);
    if (clearing(x, z, 0.65)) continue;
    for (let j = 0; j < 4; j++) {
      const xx = x + rand(-1.8, 1.8),
        zz = z + rand(-1.8, 1.8),
        s = rand(0.17, 0.94) * (j ? 0.58 : 1.2);
      if (clearing(xx, zz, s)) continue;
      place(
        'stone',
        xx,
        groundHeight(xx, zz) - s * 0.08,
        zz,
        rand(0, TAU),
        rand(-0.23, 0.23),
        rand(-0.32, 0.32),
        s * rand(0.93, 1.4),
        s,
        s,
        rand(0.82, 1.17),
      );
      if (s > 0.78) obstacles.push({ x: xx, z: zz, r: s * 0.76 });
    }
  }
  for (let n = 0; n < (compact ? 930 : 1580); n++) {
    const cx = rand(-79, 79),
      cz = rand(-82, 74);
    const blooms = rand() < 0.21,
      species = rand() < 0.59 ? 'daisies' : 'lupines';
    const radius = rand(0.7, 3.1),
      density = Math.round(rand(3.2, 10));
    for (let j = 0; j < density; j++) {
      const x = cx + rand(-radius, radius),
        z = cz + rand(-radius, radius);
      if (clearing(x, z, 0.04)) continue;
      const s = rand(0.35, 0.87),
        y = groundHeight(x, z);
      place(
        'meadow',
        x,
        y - 0.035,
        z,
        rand(0, TAU),
        0,
        0,
        s * 1.28,
        s * rand(0.48, 0.87),
        s * 1.28,
        rand(0.78, 1.22),
      );
      if (blooms && j % 3 === 0)
        place(
          species,
          x,
          y - 0.016,
          z,
          rand(0, TAU),
          0,
          0,
          s * 0.9,
          s * rand(0.65, 1.0),
          s * 0.9,
          rand(0.9, 1.2),
        );
    }
  }
  // Short, wind-combed blades fill the opening meadow between the taller clumps.
  for (let i = 0; i < (compact ? 1500 : 2900); i++) {
    const x = rand(-33, 35),
      z = rand(-10, 37);
    if (clearing(x, z, 0.08)) continue;
    const width = rand(0.57, 1.03),
      height = rand(0.17, 0.42);
    place(
      'meadow',
      x,
      groundHeight(x, z) - 0.035,
      z,
      rand(0, TAU),
      0,
      0,
      width,
      height,
      width,
      rand(0.79, 1.13),
    );
  }
  for (const [cx, cz, kind] of [
    [-7, 14, 'daisies'],
    [7, 12, 'lupines'],
    [-5, 6, 'lupines'],
  ]) {
    for (let i = 0; i < 22; i++) {
      const x = cx + rand(-2.5, 2.5),
        z = cz + rand(-1.2, 1.2);
      if (clearing(x, z, 0.07)) continue;
      const s = rand(0.46, 0.83);
      place(kind, x, groundHeight(x, z) - 0.02, z, rand(0, TAU), 0, 0, s, s, s, rand(0.95, 1.17));
    }
  }
  for (let i = 0; i < 380; i++) {
    const x = rand(-79, 78),
      z = rand(-32, 1);
    if (clearing(x, z, 0.18) || isWalkableGround(x, z, 3.3)) continue;
    for (let j = 0; j < 3; j++) {
      const xx = x + rand(-0.75, 0.75),
        zz = z + rand(-0.6, 0.6);
      if (clearing(xx, zz, 0.06)) continue;
      const s = rand(0.7, 1.55);
      place(
        'fern',
        xx,
        groundHeight(xx, zz) - 0.02,
        zz,
        rand(0, TAU),
        0.1,
        0,
        s,
        s * 0.84,
        s,
        rand(0.79, 1.14),
      );
    }
  }
  // Ferns and moss collect along the shaded sides of the shrine hollow.
  for (let i = 0; i < 210; i++) {
    const theta = rand(0, TAU),
      radius = rand(4.3, 17);
    const x = -32 + Math.cos(theta) * radius,
      z = -1 + Math.sin(theta) * radius * 0.77;
    if (clearing(x, z, 0.12)) continue;
    const s = rand(0.72, 1.75),
      y = groundHeight(x, z);
    place('fern', x, y - 0.02, z, theta + rand(-1, 1), 0.08, 0, s * 1.17, s * 0.9, s, rand(0.61, 1.0));
    if (i % 6 === 0) {
      const r = rand(0.32, 0.89);
      place('stone', x + 0.2, y - r * 0.18, z, theta, 0.12, 0.05, r * 1.14, r * 0.69, r, 0.82);
    }
  }
  for (const trunk of occupied) {
    if (trunk.r < 2.5 || rand() < 0.2) continue;
    const a = rand(0, TAU),
      x = trunk.x + Math.cos(a) * (trunk.r + 0.6),
      z = trunk.z + Math.sin(a) * (trunk.r + 0.6);
    if (clearing(x, z, 0.7)) continue;
    const y = groundHeight(x, z),
      s = rand(0.75, 1.45);
    for (let j = 0; j < 10; j++) {
      const spin = j * 2.398;
      place(
        'birch',
        x + Math.sin(spin) * s * 0.32,
        y - 0.1,
        z + Math.cos(spin) * s * 0.32,
        spin,
        rand(0.22, 1.0),
        rand(-0.22, 0.22),
        s * 1.2,
        s * rand(0.8, 1.5),
        s,
        rand(0.67, 1.0),
      );
    }
  }
  for (const { key, cx, cz, transforms, colors } of batches.values()) {
    const s = styles.get(key),
      mesh = new THREE.InstancedMesh(s.geometry, s.material, colors.length / 3);
    mesh.name = key;
    mesh.instanceMatrix.array.set(transforms);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(colors), 3);
    mesh.computeBoundingSphere();
    mesh.castShadow = s.casts;
    mesh.receiveShadow = true;
    if (Number.isFinite(s.range)) {
      const lod = new THREE.LOD();
      lod.position.set(cx, 0, cz);
      lod.addLevel(mesh, 0);
      lod.addLevel(new THREE.Group(), s.range, 0.08);
      group.add(lod);
    } else {
      mesh.position.set(cx, 0, cz);
      group.add(mesh);
    }
  }
  return {
    obstacles,
    update(t) {
      if (!reducedMotion) time.value = t;
    },
    dispose() {
      group.traverse((child) => {
        if (child.isInstancedMesh) child.dispose();
      });
      for (const geometry of geos) geometry.dispose();
      for (const material of materials) material.dispose();
      for (const map of textures) map.dispose();
      scene.remove(group);
    },
  };
}
