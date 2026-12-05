import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { sin, cos, abs, exp, max, min, hypot, PI } = Math;
const smooth = (a, b, n) => {
  const t = THREE.MathUtils.clamp((n - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const riverZ = (x) => -15.5 + 2 * sin(x * 0.086) + 0.8 * sin(x * 0.19);
export const waterLevel = -0.58;
const riverWidth = (x) => 4.35 + 0.55 * sin(x * 0.13);
const bridgeZ = -15.5;
const bridgeDeck = (z) => 0.95 + max(0, 1 - ((z - bridgeZ) / 9.4) ** 2) * 1.32;
const volcanicX = -61,
  volcanicZ = -91;
function volcanicRise(x, z) {
  function summit(dx, dz, extent, alt) {
    const a = Math.atan2(dz, dx);
    const radial = hypot(dx, dz * 0.94),
      warp = a + 0.043 * sin(radial * 0.34) + 0.02 * sin(radial * 0.7);
    const d =
      radial /
      (extent *
        (1 +
          0.103 * sin(warp * 7) +
          0.09 * sin(warp * 11 + 0.8) +
          0.068 * sin(warp * 17 + 1.2) +
          0.042 * cos(warp * 25 - 0.6)));
    const rim = 0.14 + 0.03 * sin(a * 5 - 0.5) + 0.015 * cos(a * 9);
    if (d >= 1) return 0;
    const e = d < rim ? 1 - (rim - d) * 2.8 : (1 - d) / (1 - rim);
    return alt * max(0, e) ** 1.52 * (0.985 + 0.022 * sin(8 * a + 0.4) + 0.012 * sin(17 * a + 0.7));
  }
  return max(
    summit(x - volcanicX + 6, z - volcanicZ + 2, 33, 42),
    summit(x - volcanicX - 6.2, z - volcanicZ - 1.2, 29, 47),
  );
}

function landHeight(x, z) {
  const distance = abs(z - riverZ(x)) - riverWidth(x);
  const country = 0.75 + 0.36 * sin(x * 0.082 + z * 0.055) + 0.22 * sin(z * 0.136 - x * 0.07);
  const lateral = 6.8 * smooth(29, 84, abs(x)) * (0.73 + 0.27 * sin(z * 0.085 + x * 0.035));
  const fortressHill = 6.9 * exp(-((x + 2) ** 2 / 960 + (z + 79) ** 2 / 890));
  const foothills = 9.4 * smooth(78, 123, -z) * (0.82 + 0.18 * cos(x * 0.123));
  const rough =
    (0.55 * sin(x * 0.32 + z * 0.15) + 0.25 * sin(z * 0.54 - x * 0.27)) * smooth(0, 5.4, lateral + foothills);
  const bank = smooth(-2.0, 3.8, distance);
  const bed = -1.62 + 0.15 * cos(x * 0.9 + z * 1.6);
  return THREE.MathUtils.lerp(
    bed,
    country + lateral + fortressHill + foothills + rough + volcanicRise(x, z),
    bank,
  );
}

export function groundHeight(x, z) {
  const land = landHeight(x, z);
  const d = abs(z - bridgeZ);
  if (abs(x) > 2.28 || d >= 11.7) return land;
  return THREE.MathUtils.lerp(bridgeDeck(z), land, smooth(8.8, 11.7, d));
}

export function isWalkableGround(x, z, radius = 0) {
  if (abs(x) <= 1.97 - radius) return true;
  return abs(z - riverZ(x)) >= riverWidth(x) + radius - 0.12;
}

const routes = [
  [
    [-4, 43],
    [-1.4, 27],
    [0, 18],
    [-0.9, 10],
    [-0.55, 2],
    [0, -6.5],
    [0, -25],
    [1, -32],
    [0, -41],
    [0, -47],
  ],
  [
    [0, 17],
    [3.6, 12.4],
    [7.4, 10],
    [12, 8.8],
    [18, 2],
    [24, 2.6],
    [29, 5.5],
    [44, 14],
    [57, 21],
  ],
  [
    [-0.8, 8],
    [-7, 8.8],
    [-12, 8.1],
    [-17, 5.2],
    [-22, 3.3],
    [-25, 2],
    [-32, 3.4],
    [-43, 10],
    [-51, 12],
  ],
  [
    [0, -42],
    [-5, -47],
    [-8, -53],
    [-6.6, -59],
    [-2, -65],
    [-2, -75],
  ],
  [
    [0, -31],
    [7, -33],
    [15, -33],
    [25, -31],
    [34, -29],
    [38, -34],
    [46, -34],
    [60, -39],
  ],
  [
    [-2, -32],
    [-12, -29],
    [-23, -26],
    [-33, -28],
    [-43, -32],
    [-46, -34],
  ],
  [
    [22, 4],
    [29, 8],
    [34, 13],
    [39, 17],
    [48, 17],
    [53, 19],
  ],
  [
    [-25, 2],
    [-26.8, -0.7],
    [-26.8, -5.3],
    [-27.4, -8.2],
  ],
];
const segments = [];
for (const [i, path] of routes.entries())
  for (let n = 1; n < path.length; n++) {
    const [ax, az] = path[n - 1],
      [bx, bz] = path[n];
    segments.push([
      ax,
      az,
      bx - ax,
      bz - az,
      1 / ((bx - ax) ** 2 + (bz - az) ** 2),
      [2.05, 1.65, 1.42, 1.45, 0.99, 0.77, 0.87, 0.81][i],
    ]);
  }
export function pathWeight(x, z) {
  let margin = 25;
  for (const [a, b, dx, dz, inv, width] of segments) {
    const t = max(0, min(1, ((x - a) * dx + (z - b) * dz) * inv));
    margin = min(margin, hypot(x - a - t * dx, z - b - t * dz) - width);
  }
  margin = min(
    margin,
    hypot((x - 17.4) * 0.8, z - 2) - 2.5,
    hypot(x + 25, z - 2) - 1.9,
    hypot(x, z + 47) - 2.9,
    hypot((x - 38) * 0.84, z + 34) - 3.65,
  );
  return 1 - smooth(-0.52, 0.95, margin + 0.16 * sin(2.2 * x + z) + 0.13 * sin(z * 3.6 - 0.64 * x));
}

function randomSeries(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function landscape(grass, path, rock) {
  const geometry = new THREE.PlaneGeometry(286, 254, 240, 219);
  geometry.rotateX(-PI / 2);
  geometry.translate(0, 0, -21);
  const position = geometry.attributes.position,
    uv = geometry.attributes.uv;
  const coverage = [],
    colors = [],
    tint = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i),
      h = landHeight(x, z);
    const shore = 1 - smooth(-0.6, 2.9, abs(z - riverZ(x)) - riverWidth(x));
    const variation =
      0.5 + 0.25 * sin(x * 0.16 + z * 0.23) + 0.17 * cos(z * 0.37 - x * 0.27) + 0.08 * sin(2.17 * x - z);
    position.setY(i, h);
    uv.setXY(i, x * 0.27, z * 0.27);
    const thermal = hypot((x + 47) * 0.78, z + 35);
    const ash = max(smooth(0.15, 3.7, volcanicRise(x, z)), (1 - smooth(4.4, 10.2, thermal)) * 0.91);
    coverage.push(pathWeight(x, z) * (1 - shore * 0.8), shore, ash);
    tint.setRGB(0.85 + 0.26 * variation, 0.89 + 0.15 * variation, 0.77 + 0.25 * variation);
    colors.push(tint.r, tint.g, tint.b);
  }
  geometry.setAttribute('coverage', new THREE.Float32BufferAttribute(coverage, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: grass, vertexColors: true, roughness: 0.98 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.pathMap = { value: path };
    shader.uniforms.rockMap = { value: rock };
    shader.vertexShader =
      'attribute vec3 coverage; varying vec3 vCoverage; varying vec3 land;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvCoverage = coverage;land=position;',
    );
    shader.fragmentShader =
      'uniform sampler2D pathMap; uniform sampler2D rockMap; varying vec3 vCoverage; varying vec3 land;\n' +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec3 turf = texture2D(map,vMapUv).rgb;
      vec3 track = texture2D(pathMap,vMapUv * .96).rgb;
      vec3 stones = texture2D(rockMap,vMapUv * 1.35).rgb;
      float irregular=(.5+.5*sin(vMapUv.x*41.+2.*sin(vMapUv.y*21.)))*(.5+.5*sin(vMapUv.y*78.-vMapUv.x*12.));
      float edge = smoothstep(.07,.93, vCoverage.x + .27*(track.g-turf.r)+.28*(irregular-.33));
      float crown=-.47-.42*cos((land.z-9.)*.27);
      float shoulder=1.-smoothstep(.28,.79,abs(abs(land.x-crown)-1.52));
      float verge=shoulder*smoothstep(-3.,1.,land.z)*(1.-smoothstep(21.,24.,land.z));
      edge*=1.-verge*(.31+.50*smoothstep(-.3,.72,sin(land.z*1.56+land.x*1.44)+.3*sin(land.z*4.)));
      vec3 gravel=mix(track,stones,.38)*vec3(.98,1.04,.94);
      vec3 base=mix(mix(turf,track,edge),gravel,vCoverage.y*.91);
      float marketDist=length((land.xz-vec2(39.,-37.5))*vec2(.81,1.0));
      float sand=1.-smoothstep(6.4,13.8,marketDist+sin(land.x*.69+land.z*.37)*.5+irregular*.45);
      vec3 dust=vec3(.22,.144,.075)+vec3(.91,.70,.43)*track+vec3(.14)*stones.r;
      base=mix(base,dust,sand*.96);
      float grain=texture2D(pathMap,(land.xy+land.zy*.28)*.55).g;
      float bed=sin(land.y*3.36+land.z*.31+land.x*.58+.6*sin(land.x*.74));
      vec3 ash=mix(vec3(.058,.055,.054),vec3(.23,.15,.115),clamp(.15+grain*1.65+.095*bed,0.,1.));
      ash*=.82+.20*smoothstep(-.8,.6,sin(land.x*.49+land.z*.63+2.*sin(land.y*.25)));
      diffuseColor.rgb *= mix(base,ash,vCoverage.z);
    `,
    );
  };
  const terrain = new THREE.Mesh(geometry, mat);
  terrain.receiveShadow = true;
  return terrain;
}

// All static pieces using a material share a single mesh, including the little roof tiles and dressings.
function masonryBatch(group, materials) {
  const buckets = new Map(),
    forms = new Map();
  const m = new THREE.Matrix4(),
    transform = new THREE.Object3D(),
    tint = new THREE.Color();
  function add(kind, color, form, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    if (form === 'stone') form = 'stone' + (Math.floor(abs(x * 1.73 + z * 3.26)) % 7);
    if (!forms.has(form)) {
      let g;
      if (form === 'box') g = new THREE.BoxGeometry();
      else if (form.startsWith('stone')) {
        g = new THREE.IcosahedronGeometry(1, 3);
        const variant = Number(form.slice(5));
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i),
            z = p.getZ(i),
            r =
              1 +
              0.16 * sin(x * 4 + y * 2 + z * 2.7 + variant) +
              0.11 * cos(y * 5.4 - z * 4.1 + variant * 1.4) +
              0.055 * sin(x * 9 - y * 6 + variant) +
              0.035 * cos(z * 15 + x * 7 + variant);
          const ledge = Math.max(0, r * y - 0.48 - 0.15 * sin(x * 5 + variant));
          p.setXYZ(
            i,
            (x + 0.2 * y + 0.06 * sin(z * 5 + variant)) * r,
            y * r - 0.54 * ledge,
            z * r + 0.09 * sin(x * 3 + variant) * y,
          );
        }
        g.computeVertexNormals();
        const n = g.attributes.normal;
        for (let i = 0; i < n.count; i++) {
          const x = n.getX(i) * 0.61 + p.getX(i) * 0.39,
            y = n.getY(i) * 0.61 + p.getY(i) * 0.39,
            z = n.getZ(i) * 0.61 + p.getZ(i) * 0.39;
          const d = hypot(x, y, z);
          n.setXYZ(i, x / d, y / d, z / d);
        }
      } else if (form === 'sphere') g = new THREE.SphereGeometry(1, 12, 8);
      else {
        const [type, sides, top] = form.split(':');
        g = new THREE.CylinderGeometry(type === 'cone' ? 0 : Number(top), 1, 1, Number(sides), 1, false);
      }
      forms.set(form, g);
    }
    const proto = forms.get(form);
    const geo = proto.index ? proto.toNonIndexed() : proto.clone();
    transform.position.set(x, y, z);
    transform.rotation.set(rx, ry, rz);
    transform.scale.set(sx, sy, sz);
    transform.updateMatrix();
    m.copy(transform.matrix);
    geo.applyMatrix4(m);
    addGeometry(kind, color, geo);
  }
  function addGeometry(kind, color, geo) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    const p = g.attributes.position,
      norm = g.attributes.normal;
    const uv = g.attributes.uv || new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2);
    const c = new Float32Array(p.count * 3);
    tint.set(color);
    let nx = 0,
      ny = 0,
      nz = 0;
    for (let i = 0; i < p.count; i++) {
      c[i * 3] = tint.r;
      c[i * 3 + 1] = tint.g;
      c[i * 3 + 2] = tint.b;
      if (i % 3 === 0) {
        nx = abs(norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2)) / 3;
        ny = abs(norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
        nz = abs(norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2)) / 3;
      }
      const u = nx > nz ? p.getZ(i) : p.getX(i);
      if (kind === 'roof' && ny > 0.18 && ny < 0.984) {
        uv.setXY(i, 0.44 * (nx > nz ? p.getZ(i) : p.getX(i)), 0.63 * p.getY(i));
      } else
        uv.setXY(
          i,
          0.46 * (ny > max(nx, nz) ? p.getX(i) : u),
          0.46 * (ny > max(nx, nz) ? p.getZ(i) : p.getY(i)),
        );
    }
    g.setAttribute('uv', uv);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (!buckets.has(kind)) buckets.set(kind, []);
    buckets.get(kind).push(g);
  }
  function box(k, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    add(k, c, 'box', x, y, z, w, h, d, rx, ry, rz);
  }
  function tube(k, c, x, y, z, bottom, top, h, sides = 12, rx = 0, ry = 0, rz = 0) {
    add(k, c, 'tube:' + sides + ':' + top / bottom, x, y, z, bottom, h, bottom, rx, ry, rz);
  }
  function beam(k, c, a, b, w, d = w) {
    const start = new THREE.Vector3(...a),
      end = new THREE.Vector3(...b),
      axis = end.clone().sub(start);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    start.add(end).multiplyScalar(0.5);
    box(k, c, start.x, start.y, start.z, w, axis.length(), d, e.x, e.y, e.z);
  }
  function tris(k, c, points, indices) {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        indices.flatMap((i) => points[i]),
        3,
      ),
    );
    g.computeVertexNormals();
    addGeometry(k, c, g);
  }
  function finish() {
    for (const [kind, geos] of buckets) {
      const geometry = mergeGeometries(geos, false);
      const mesh = new THREE.Mesh(geometry, materials[kind]);
      mesh.castShadow = kind !== 'glow' && kind !== 'far';
      mesh.receiveShadow = kind !== 'glow' && kind !== 'far';
      group.add(mesh);
      geos.forEach((g) => g.dispose());
    }
    forms.forEach((g) => g.dispose());
    buckets.clear();
  }
  return { add, box, tube, beam, tris, addGeometry, finish };
}

function waterSurface(stone, sky) {
  const verts = [],
    index = [];
  const count = 184;
  for (let i = 0; i <= count; i++) {
    const x = -146 + (i * 292) / count,
      mid = riverZ(x),
      w = riverWidth(x) + 1.7;
    verts.push(x, waterLevel, mid - w, x, waterLevel, mid + w);
    if (i < count) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(index);
  const mat = new THREE.ShaderMaterial({
    fog: true,
    defines: sky ? { WATER_SKY: 1 } : {},
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      clock: { value: 0 },
      bed: { value: stone },
      skyMap: { value: sky },
    },
    vertexShader: `varying vec3 world; #include <fog_pars_vertex>
    void main(){world=position; vec4 mvPosition=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`.replace('; #', ';\n#'),
    fragmentShader: `uniform float clock; uniform sampler2D bed,skyMap; varying vec3 world;
      #include <fog_pars_fragment>
      void main(){
        vec2 p=world.xz;
        float center=-15.5+2.*sin(.086*p.x)+.8*sin(.19*p.x);
        float bank=abs(p.y-center)/(4.35+.55*sin(.13*p.x));
        vec3 eye=normalize(cameraPosition-world);
        float bends=sin(p.x*.63-clock*.71)+.53*sin(p.x*1.37+p.y*.31-clock*.56);
        float crossing=cos(p.y*3.7+.8*sin(p.x*1.6)+clock*.66);
        vec2 detail=texture2D(bed,p*.35+vec2(clock*.013,0.)).rg;
        vec3 normal=normalize(vec3(.064*cos(p.x*5.7+p.y*.61+bends-clock*1.4)+.14*(detail.r-.28),
            1., .05*crossing+.034*sin(p.y*9.+bends*2.+clock*.7)));
        float fresnel=pow(1.-max(dot(eye,normal),0.),3.);
        float shoal=smoothstep(.38,1.02,bank);
        vec3 pebbles=texture2D(bed,p*.62+normal.xz*.24).rgb;
        vec3 submerged=mix(vec3(.019,.082,.072),pebbles*vec3(.41,.48,.32)+vec3(.026,.064,.04),shoal);
        vec3 reflection=vec3(.29,.52,.57);
        vec3 ray=reflect(-eye,normal);
        #ifdef WATER_SKY
          vec2 uv=vec2(fract(atan(ray.z,ray.x)/6.283185+.5-.191),.5+asin(clamp(abs(ray.y),0.,1.))/3.141593);
          reflection=texture2D(skyMap,uv).rgb;
        #endif
        vec3 col=mix(submerged,reflection, min(.82,.12+.68*fresnel));
        float spark=pow(max(dot(ray,normalize(vec3(-.52,.76,.38))),0.),145.);
        col+=vec3(1.,.84,.56)*spark*1.8;
        float lace=sin(p.x*5.+bends*2.)*crossing;
        col+=vec3(.16,.18,.14)*smoothstep(.85,1.04,bank)*smoothstep(.54,.96,lace);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  return new THREE.Mesh(geo, mat);
}

const stonePalette = ['#a6997f', '#b1a58c', '#99937e', '#b9aa89', '#a39e89', '#b3ac96'];
const pine = '#53402f',
  pale = '#d7c6a4',
  bronze = '#a78049';
function wedge(batch, mat, color, x, y, z, inner, outer, a, b, width, acrossX = false) {
  const points = [];
  for (const depth of [-width / 2, width / 2])
    for (const angle of [a, b])
      for (const r of [inner, outer]) {
        const horiz = cos(angle) * r,
          up = sin(angle) * r;
        points.push(acrossX ? [x + depth, y + up, z + horiz] : [x + horiz, y + up, z + depth]);
      }
  let ids = [
    0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 1, 3, 5, 3, 7, 5, 0, 4, 2, 2, 4, 6,
  ];
  if (acrossX) ids = ids.reverse();
  batch.tris(mat, color, points, ids);
}

function arch(batch, x, y, z, r, thick, depth, acrossX = false, count = 13) {
  for (let j = 0; j < count; j++) {
    const end = ((j + 0.992) * PI) / count;
    const key = j === Math.floor(count / 2);
    wedge(
      batch,
      'stone',
      key ? '#ded0aa' : stonePalette[(j * 7) % stonePalette.length],
      x,
      y,
      z,
      r,
      r + thick + (key ? 0.12 : 0),
      (j * PI) / count,
      end,
      depth + (key ? 0.12 : 0),
      acrossX,
    );
  }
}

function lantern(batch, x, y, z, scale = 1) {
  const { box, tube, beam } = batch,
    s = scale;
  tube('metal', '#594d37', x, y + 0.06 * s, z, 0.31 * s, 0.26 * s, 0.12 * s, 6);
  tube('glow', '#ffe39b', x, y + 0.34 * s, z, 0.16 * s, 0.237 * s, 0.46 * s, 6);
  tube('metal', '#686247', x, y + 0.6 * s, z, 0.3 * s, 0.13 * s, 0.19 * s, 6);
  tube('metal', '#c5a25f', x, y + 0.74 * s, z, 0.095 * s, 0.015 * s, 0.15 * s, 6);
  for (let n = 0; n < 4; n++) {
    const a = (n * PI) / 2 + PI / 4;
    beam(
      'metal',
      '#706249',
      [x + cos(a) * 0.17 * s, y + 0.12 * s, z + sin(a) * 0.17 * s],
      [x + cos(a) * 0.24 * s, y + 0.55 * s, z + sin(a) * 0.24 * s],
      0.038 * s,
    );
  }
  box('metal', '#796746', x, y + 0.13 * s, z, 0.37 * s, 0.06 * s, 0.37 * s);
}

function oldPaving(batch) {
  const rng = randomSeries(4601);
  const palette = ['#a1a08a', '#999c86', '#aca48e', '#8b9381', '#a5a089', '#a29780', '#879278'];
  function slab(x, z, w, d, yaw, color) {
    const sides = 6 + Math.floor(rng() * 3),
      points = [],
      radii = [];
    for (let i = 0; i < sides; i++) radii.push(0.8 + rng() * 0.25);
    for (let tier = 0; tier < 2; tier++)
      for (let i = 0; i < sides; i++) {
        const a = (i * 2 * PI) / sides,
          rad = radii[i] * (tier ? 0.94 : 1),
          u = Math.sign(cos(a)) * abs(cos(a)) ** 0.72 * w * rad,
          v = Math.sign(sin(a)) * abs(sin(a)) ** 0.72 * d * rad;
        const xx = x + u * cos(yaw) + v * sin(yaw),
          zz = z - u * sin(yaw) + v * cos(yaw);
        points.push([xx, groundHeight(xx, zz) + (tier ? 0.019 : -0.07) + 0.027 * cos(2 * a + yaw), zz]);
      }
    const mid = points.push([x, groundHeight(x, z) + 0.034, z]) - 1,
      ids = [];
    for (let i = 0; i < sides; i++) {
      const k = (i + 1) % sides;
      ids.push(mid, k + sides, i + sides, i, i + sides, k, k, i + sides, k + sides);
    }
    batch.tris('paving', color, points, ids);
  }
  let row = 0;
  for (let z = 21.3; z > -2.4; z -= 0.65 + rng() * 0.69) {
    const x = -0.47 - 0.42 * cos((z - 9) * 0.27),
      width = 0.53 + 0.2 * rng();
    if (row % 7 !== 4)
      slab(x - 0.35 - rng() * 0.26, z, width, 0.36 + rng() * 0.16, rng() * 0.37 - 0.18, palette[row % 7]);
    if (row % 6 !== 2)
      slab(
        x + 0.43 + rng() * 0.28,
        z + (rng() - 0.5) * 0.28,
        0.39 + rng() * 0.28,
        0.34 + rng() * 0.19,
        rng() * 0.46 - 0.23,
        palette[(row + 3) % 7],
      );
    if (row % 3 === 0)
      slab(
        x + (row % 2 ? 1 : -1) * (1.17 + rng() * 0.24),
        z - 0.17,
        0.19 + rng() * 0.16,
        0.15 + rng() * 0.15,
        rng() * 0.99,
        palette[(row + 2) % 7],
      );
    row++;
  }
}

function bridge(batch, obstacles) {
  const { box, beam } = batch;
  const archDist = 4.48;
  for (const side of [-1, 1]) {
    const x = side * 2.15;
    for (let n = -1; n <= 1; n++) {
      const cz = bridgeZ + n * archDist,
        radius = 1.86,
        base = -0.75;
      arch(batch, x, base, cz, radius, 0.33, 0.42, true, 13);
      // Stone spandrels fill the wall over each arch. The opening remains clear to the river.
      for (let j = 0; j < 15; j++) {
        const za = cz - archDist / 2 + (j * archDist) / 15,
          zb = za + archDist / 15;
        const low = (q) => base + Math.sqrt(max(0, 2.1 ** 2 - (q - cz) ** 2));
        const pts = [
          [x - 0.155, low(za), za],
          [x - 0.155, low(zb), zb],
          [x - 0.155, bridgeDeck(zb) - 0.19, zb],
          [x - 0.155, bridgeDeck(za) - 0.19, za],
          [x + 0.155, low(za), za],
          [x + 0.155, low(zb), zb],
          [x + 0.155, bridgeDeck(zb) - 0.19, zb],
          [x + 0.155, bridgeDeck(za) - 0.19, za],
        ];
        batch.tris('stone', stonePalette[(j + n + 7) % 6], pts, [0, 1, 3, 1, 2, 3, 4, 7, 5, 5, 7, 6]);
      }
    }
    for (let n = -2; n <= 1; n++) {
      const z = bridgeZ + (n + 0.5) * archDist;
      box('stone', '#a69c84', x, -0.11, z, 0.78, 2.78, 0.7);
      box('stone', '#c3b595', x, bridgeDeck(z) + 0.21, z, 0.46, 0.83, 0.48);
      box('stone', '#e3d1ad', x, bridgeDeck(z) + 0.67, z, 0.61, 0.13, 0.64);
    }
    for (let j = 0; j < 24; j++) {
      const za = bridgeZ - 8.45 + j * 0.704,
        zb = za + 0.704;
      const a = bridgeDeck(za),
        b = bridgeDeck(zb),
        zc = (za + zb) / 2;
      box('stone', stonePalette[j % 6], x, (a + b) / 2 + 0.14, zc, 0.39, 0.39, 0.715, Math.atan2(a - b, 0.704));
      beam('stone', '#cabc9e', [x, a + 0.37, za], [x, b + 0.37, zb], 0.105, 0.49);
    }
    for (const z of [bridgeZ - 8.0, bridgeZ + 8.0]) {
      const y = bridgeDeck(z);
      box('stone', '#a99d83', x, y + 0.42, z, 0.67, 0.88, 0.68);
      box('stone', '#dbc7a0', x, y + 0.9, z, 0.84, 0.13, 0.86);
      lantern(batch, x, y + 0.98, z, 0.95);
    }
    obstacles.push({ minX: x - 0.16, maxX: x + 0.16, minZ: bridgeZ - 8.15, maxZ: bridgeZ + 8.15 });
  }
  for (let i = 0; i < 32; i++) {
    const za = bridgeZ - 9.35 + (i * 18.7) / 32,
      zb = za + 18.7 / 32;
    const ha = bridgeDeck(za),
      hb = bridgeDeck(zb);
    box(
      'stone',
      stonePalette[(i * 5) % 6],
      0,
      (ha + hb) / 2 - 0.15,
      (za + zb) / 2,
      4.42,
      0.3,
      0.59,
      Math.atan2(ha - hb, 0.584),
    );
  }
  for (const side of [-1, 1])
    for (let n = 0; n < 2; n++) {
      const z = bridgeZ + side * (9.65 + n * 0.91),
        y = groundHeight(0, z);
      box('stone', stonePalette[n], 0, y - 0.13, z, 4.32, 0.24, 0.94);
    }
}

function cottage(batch, obstacles, x, z, w, d, wall, ridge, roofColor, plaster, orientation = 0) {
  const y = landHeight(x, z) - 0.25,
    co = cos(orientation),
    si = sin(orientation);
  const p = (a, b, c) => [x + a * co + c * si, y + b, z - a * si + c * co];
  const box = (k, c, a, b, f, dx, dy, dz, rx = 0, rz = 0) => {
    if (!rx && !rz) batch.box(k, c, ...p(a, b, f), dx, dy, dz, 0, orientation);
    else {
      const e = new THREE.Euler().setFromQuaternion(
        new THREE.Quaternion()
          .setFromEuler(new THREE.Euler(0, orientation, 0))
          .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz))),
      );
      batch.box(k, c, ...p(a, b, f), dx, dy, dz, e.x, e.y, e.z);
    }
  };
  const beam = (c, a, b, s, t = s) => batch.beam('wood', c, p(...a), p(...b), s, t);
  box('stone', '#827c68', 0, 0.47, 0, w + 0.21, 1.06, d + 0.2);
  box('paint', plaster, 0, (wall + 0.75) / 2, 0, w, wall - 0.75, d);
  const points = [
    p(-w / 2, wall, -d / 2),
    p(w / 2, wall, -d / 2),
    p(0, wall + ridge, -d / 2),
    p(-w / 2, wall, d / 2),
    p(w / 2, wall, d / 2),
    p(0, wall + ridge, d / 2),
  ];
  batch.tris('paint', plaster, points, [0, 2, 1, 3, 4, 5]);
  for (const s of [-1, 1]) {
    const run = w / 2 + 0.46,
      slope = Math.atan2(ridge + 0.2, run),
      length = hypot(run, ridge + 0.2);
    box('roof', roofColor, s * run * 0.5, wall + ridge * 0.5 - 0.02, 0, length, 0.22, d + 0.86, 0, -s * slope);
    for (let j = 1; j < 6; j++) {
      const u = j / 6;
      box(
        'roof',
        j % 2 ? '#736754' : roofColor,
        s * (run * u),
        wall + ridge - (ridge + 0.2) * u + 0.062,
        0,
        0.08,
        0.1,
        d + 0.89,
        0,
        -s * slope,
      );
    }
    for (const zz of [-d / 2, d / 2]) {
      beam(
        '#534838',
        [s * (w / 2 + 0.39), wall - 0.15, zz + Math.sign(zz) * 0.37],
        [0, wall + ridge + 0.09, zz + Math.sign(zz) * 0.37],
        0.17,
        0.19,
      );
      beam(
        pine,
        [s * (w / 2 - 0.07), 0.72, zz + Math.sign(zz) * 0.035],
        [s * (w / 2 - 0.07), wall + 0.03, zz + Math.sign(zz) * 0.035],
        0.18,
      );
    }
  }
  box('wood', pine, 0, wall + ridge + 0.12, 0, 0.21, 0.16, d + 1.02);
  for (const side of [-1, 1]) {
    const zz = side * (d / 2 + 0.038);
    for (const level of [0.76, wall * 0.59, wall]) box('wood', pine, 0, level, zz, w + 0.12, 0.15, 0.12);
    for (const xx of [-w * 0.25, 0, w * 0.25]) beam(pine, [xx, 0.78, zz], [xx, wall, zz], 0.12);
    beam(pine, [-w * 0.49, wall, zz], [0, wall + ridge - 0.04, zz], 0.13);
    beam(pine, [w * 0.49, wall, zz], [0, wall + ridge - 0.04, zz], 0.13);
    beam(pine, [0, wall, zz], [0, wall + ridge - 0.05, zz], 0.14);
    beam(pine, [-w * 0.47, wall * 0.62, zz], [-w * 0.27, wall - 0.09, zz], 0.11);
    beam(pine, [w * 0.47, wall * 0.62, zz], [w * 0.27, wall - 0.09, zz], 0.11);
    for (const xx of [-w * 0.29, w * 0.29]) {
      const wy = wall * 0.69,
        ww = min(1, w * 0.18),
        hh = min(0.95, wall * 0.28);
      box('wood', '#584938', xx, wy, zz, ww + 0.13, hh + 0.13, 0.12);
      box('paint', '#344440', xx, wy, zz + side * 0.08, ww - 0.1, hh - 0.11, 0.08);
      box('glow', '#dbb477', xx + 0.08, wy + 0.03, zz + side * 0.14, ww * 0.45, hh * 0.66, 0.03);
      box('wood', '#8f7855', xx, wy, zz + side * 0.18, 0.065, hh, 0.045);
      box('wood', '#8f7855', xx, wy, zz + side * 0.18, ww, 0.058, 0.045);
      box('stone', '#a09576', xx, wy - hh / 2 - 0.075, zz, ww + 0.28, 0.11, 0.26);
    }
    for (const level of [0.76, wall * 0.59, wall])
      box('wood', pine, side * (w / 2 + 0.035), level, 0, 0.13, 0.15, d + 0.08);
    for (const zz2 of [-d * 0.25, 0, d * 0.25])
      beam(pine, [side * (w / 2 + 0.035), 0.78, zz2], [side * (w / 2 + 0.035), wall, zz2], 0.13);
    beam(
      pine,
      [side * (w / 2 + 0.04), wall * 0.61, d * 0.23],
      [side * (w / 2 + 0.04), wall - 0.1, d * 0.46],
      0.13,
    );
  }
  const front = d / 2 + 0.12;
  box('stone', '#a59678', 0, 1.05, front, 1.12, 2.1, 0.18);
  box('wood', '#564031', 0, 1.02, front + 0.11, 0.87, 1.91, 0.085);
  for (const v of [0.49, 1.43]) box('metal', '#5b5546', -0.17, v, front + 0.167, 0.43, 0.064, 0.035);
  box('metal', '#d2a75a', 0.28, 0.9, front + 0.17, 0.07, 0.09, 0.08);
  box('stone', '#b0a385', 0, 0.21, front + 0.27, 1.55, 0.2, 0.68);
  box('stone', '#9b8a72', w * 0.22, wall + ridge * 0.77, -d * 0.26, 0.65, 1.85, 0.72);
  box('stone', '#b8a186', w * 0.22, wall + ridge * 0.77 + 0.93, -d * 0.26, 0.83, 0.24, 0.92);
  const hw = (abs(co) * w + abs(si) * d) * 0.5,
    hd = (abs(si) * w + abs(co) * d) * 0.5;
  obstacles.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
}

function barrel(batch, x, y, z, s = 1) {
  batch.tube('wood', '#956e48', x, y + 0.27 * s, z, 0.3 * s, 0.35 * s, 0.54 * s, 10);
  batch.tube('wood', '#926e49', x, y + 0.75 * s, z, 0.35 * s, 0.29 * s, 0.48 * s, 10);
  for (const [a, r] of [
    [0.12, 0.32],
    [0.54, 0.357],
    [0.9, 0.312],
  ])
    batch.tube('metal', '#586058', x, y + a * s, z, r * s, r * s, 0.059 * s, 10);
}

function village(batch, obstacles, materials, root) {
  cottage(batch, obstacles, 24, -4.55, 6.6, 6.0, 4.7, 2.8, '#885f49', '#d4bf98');
  cottage(batch, obstacles, 28.5, 5.9, 4.4, 5.5, 3.14, 2.15, '#59665c', '#dcc8a3', -0.23);
  cottage(batch, obstacles, 34, -1.0, 5.3, 4.1, 3.63, 2.25, '#92745a', '#c8b58b', 0.19);
  cottage(batch, obstacles, 37, 6.9, 3.58, 4.8, 2.67, 1.7, '#667364', '#d2bd94', 0.28);
  const y = landHeight(24, -4.55);
  const wx = 20.47,
    wz = -6.1,
    wy = y + 1.4;
  const wheel = new THREE.Group();
  wheel.position.set(wx, wy, wz);
  root.add(wheel);
  const wb = masonryBatch(wheel, materials);
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8,
      b = ((i + 1) * PI) / 8;
    for (const side of [-0.41, 0.41]) {
      wb.beam(
        'wood',
        '#65462f',
        [side, cos(a) * 2.33, sin(a) * 2.33],
        [side, cos(b) * 2.33, sin(b) * 2.33],
        0.165,
      );
      wb.beam(
        'metal',
        '#605b47',
        [side * 1.04, cos(a) * 2.4, sin(a) * 2.4],
        [side * 1.04, cos(b) * 2.4, sin(b) * 2.4],
        0.06,
      );
      if (i % 2 === 0) wb.beam('wood', '#93734d', [side, 0, 0], [side, cos(a) * 2.28, sin(a) * 2.28], 0.135);
    }
    wb.box('wood', i % 2 ? '#94714a' : '#856145', 0, cos(a) * 2.35, sin(a) * 2.35, 1.04, 0.3, 0.36, a);
  }
  wb.tube('wood', '#604936', 0, 0, 0, 0.34, 0.34, 1.38, 12, 0, 0, PI / 2);
  wb.finish();
  batch.box('wood', '#674c36', 19.5, y + 0.65, -6.1, 0.3, 2.8, 0.37);
  batch.beam('wood', '#816849', [19.5, y - 0.6, -6.94], [19.5, wy + 0.08, -6.1], 0.25);
  for (let i = 0; i < 4; i++)
    barrel(batch, 20.35 + i * 0.64, landHeight(20.35 + i * 0.64, -1), -0.92, i === 1 ? 1.15 : 0.8);
  for (const x of [21.1, 25.6]) {
    batch.box('wood', pine, x, y + 1.08, 0.76, 0.13, 2.45, 0.13);
    batch.beam('wood', '#796142', [x, y + 2.1, 0.76], [x, y + 2.9, -1.5], 0.12);
  }
  for (let i = 0; i < 9; i++) {
    batch.box('cloth', i % 2 ? '#e5c397' : '#ab704d', 21.08 + i * 0.565, y + 2.55, -0.4, 0.57, 0.1, 2.66, 0.29);
    batch.box('cloth', i % 2 ? '#cdaa7f' : '#966247', 21.08 + i * 0.565, y + 2.02, 0.83, 0.57, 0.24, 0.083);
  }
  for (const xx of [21.7, 24.55]) batch.box('wood', pine, xx, y + 0.45, 0.48, 0.18, 0.9, 0.48);
  batch.box('wood', '#9c7954', 23.16, y + 0.94, 0.48, 3.3, 0.19, 0.66);
  for (let k = 0; k < 9; k++)
    batch.add(
      'paint',
      k % 2 ? '#bb8d42' : '#936040',
      'sphere',
      22.3 + k * 0.22,
      y + 1.12,
      0.49,
      0.105,
      0.12,
      0.12,
    );
  return wheel;
}

function shrine(batch, obstacles) {
  const { tube, box, beam } = batch;
  const x = -26.8,
    z = -0.73,
    y = landHeight(x, z),
    r = 1.49;
  const carved = '#b5b49a',
    moss = '#8d9674';
  for (const side of [-1, 1]) {
    const xx = x + side * (r + 0.23);
    tube('stone', '#959784', xx, y + 0.15, z, 0.75, 0.72, 0.44, 8);
    tube('stone', '#a9ac91', xx, y + 0.46, z, 0.55, 0.4, 0.28, 8);
    for (let j = 0; j < 4; j++)
      tube(
        'stone',
        j % 2 ? carved : '#c0bfa5',
        xx,
        y + 0.76 + j * 0.49,
        z,
        0.395 - j * 0.009,
        0.39 - j * 0.01,
        0.48,
        8,
        0,
        0.14 * j,
      );
    tube('stone', moss, xx, y + 2.59, z, 0.43, 0.54, 0.24, 8);
    box('stone', '#c3bea1', xx, y + 2.78, z, 0.94, 0.23, 0.91);
    obstacles.push({ x: xx, z, r: 0.4, radius: 0.4 });
  }
  arch(batch, x, y + 2.88, z, r, 0.46, 0.75, false, 11);
  const roseY = y + 4.74;
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    beam(
      'metal',
      '#8d845a',
      [x + 0.18 * cos(a), roseY + 0.18 * sin(a), z + 0.4],
      [x + 0.5 * cos(a), roseY + 0.5 * sin(a), z + 0.42],
      0.045,
    );
  }
  tube('metal', '#c1a466', x, roseY, z + 0.45, 0.22, 0.22, 0.13, 8, PI / 2);
  for (let n = 0; n < 6; n++) {
    const a = PI * 0.56 + n * 0.24,
      xx = x + cos(a) * 4.4,
      zz = z - sin(a) * 4.1,
      b = landHeight(xx, zz);
    tube('stone', '#a6a98f', xx, b + 0.17, zz, 0.69, 0.65, 0.4, 7);
    tube(
      'stone',
      n % 2 ? moss : carved,
      xx,
      b + 0.64 + (n % 2) * 0.37,
      zz,
      0.43,
      0.36,
      0.63 + (n % 2) * 0.73,
      8,
      0,
      0.3,
    );
    obstacles.push({ x: xx, z: zz, r: 0.36, radius: 0.36 });
  }
  for (const xx of [x - 2.65, x + 2.86]) {
    const zz = z + 1.63,
      b = landHeight(xx, zz);
    tube('stone', '#828b77', xx, b + 0.26, zz, 0.37, 0.32, 0.54, 7);
    tube('metal', '#8e7952', xx, b + 0.62, zz, 0.23, 0.35, 0.23, 8);
    lantern(batch, xx, b + 0.73, zz, 0.72);
  }
  for (let n = 0; n < 16; n++) {
    const a = n * 0.85,
      xx = x + cos(a) * (2 + n * 0.12),
      zz = z + 2 + sin(a) * (1.2 + n * 0.07);
    batch.add(
      'stone',
      n % 2 ? '#9a9e87' : '#b6b5a0',
      'stone',
      xx,
      landHeight(xx, zz) - 0.04,
      zz,
      0.27 + (n % 3) * 0.09,
      0.07,
      0.16,
      n * 0.2,
      n * 0.54,
      0,
    );
  }
}

function belfry(batch, obstacles, materials, root) {
  const { box, tube, beam } = batch;
  const x = 0.25,
    z = -49.6,
    y = landHeight(x, z) - 0.18;
  const pillar = 1.76;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const xx = x + sx * pillar,
        zz = z + sz * pillar,
        b = landHeight(xx, zz);
      box('stone', '#a59b82', xx, (y + 1.3 + b - 0.65) / 2, zz, 1.08, y + 1.3 - b + 0.65, 1.08);
      box('stone', '#c4b190', xx, y + 1.27, zz, 1.22, 0.25, 1.22);
      box('stone', '#ad9e80', xx, y + 3.46, zz, 0.71, 4.23, 0.73);
      for (const hh of [2.23, 3.6, 5.45]) box('stone', '#d0bd97', xx, y + hh, zz, 0.84, 0.19, 0.84);
      box('stone', '#c6b18b', xx, y + 5.66, zz, 1.0, 0.23, 1.0);
      obstacles.push({ minX: xx - 0.48, maxX: xx + 0.48, minZ: zz - 0.48, maxZ: zz + 0.48 });
    }
  for (const s of [-1, 1]) {
    arch(batch, x, y + 5.78, z + s * pillar, 1.39, 0.34, 0.55, false, 11);
    arch(batch, x + s * pillar, y + 5.78, z, 1.39, 0.34, 0.55, true, 11);
    box('wood', '#594737', x, y + 7.5, z + s * pillar, 4.31, 0.3, 0.37);
    box('wood', '#594737', x + s * pillar, y + 7.5, z, 0.37, 0.3, 4.31);
  }
  tube('roof', '#557065', x, y + 8.46, z, 3.45, 1.08, 1.83, 4, 0, PI / 4);
  tube('metal', '#b49b65', x, y + 7.59, z, 3.52, 3.45, 0.13, 4, 0, PI / 4);
  tube('roof', '#516c62', x, y + 9.83, z, 1.08, 0.29, 1.0, 4, 0, PI / 4);
  tube('metal', '#b99a5d', x, y + 10.73, z, 0.26, 0.018, 0.88, 8);
  beam('metal', '#a78b59', [x - 0.68, y + 10.84, z], [x + 0.68, y + 10.84, z], 0.065);
  const bell = new THREE.Group();
  bell.position.set(x, y + 6.35, z);
  root.add(bell);
  const bellBatch = masonryBatch(bell, materials);
  const profile = [
    [0.115, -0.12],
    [0.31, -0.24],
    [0.54, -0.34],
    [0.66, -0.57],
    [0.71, -0.91],
    [0.78, -1.16],
    [1.01, -1.42],
    [1.05, -1.5],
    [0.98, -1.57],
    [0.85, -1.49],
    [0.6, -1.12],
    [0.43, -0.59],
    [0.2, -0.52],
  ];
  const body = new THREE.LatheGeometry(
    profile
      .slice()
      .reverse()
      .map(([r, h]) => new THREE.Vector2(r, h)),
    32,
  );
  bellBatch.addGeometry('metal', '#c5a15c', body);
  for (const [h, r] of [
    [-0.53, 0.655],
    [-1.22, 0.84],
    [-1.43, 1.016],
  ])
    bellBatch.tube('metal', '#ddba70', 0, h, 0, r, r, 0.048, 32);
  bellBatch.beam('metal', '#735d39', [0, -0.33, 0], [0, -1.61, 0], 0.095);
  bellBatch.add('metal', '#6c604a', 'sphere', 0, -1.65, 0, 0.16, 0.22, 0.16);
  bellBatch.beam('wood', '#654d38', [-1.23, 0, 0], [1.23, 0, 0], 0.3);
  bellBatch.finish();
  box('stone', '#a99c83', x, y + 0.14, z - 0.3, 2.18, 0.36, 1.4);
  for (const side of [-1, 1]) {
    const xx = x + side * 3.65,
      zz = z + 1.7,
      b = landHeight(xx, zz);
    tube('stone', '#a39a83', xx, b + 0.36, zz, 0.46, 0.38, 0.74, 8);
    lantern(batch, xx, b + 0.73, zz, 1);
  }
  return bell;
}

function battlements(batch, x, y, z, width, depth, color) {
  const { box } = batch;
  for (const [n, size, other, axis] of [
    [Math.max(2, Math.round(width / 1.25)), width, depth, 0],
    [Math.max(2, Math.round(depth / 1.25)), depth, width, 1],
  ]) {
    for (let i = 0; i < n; i++)
      for (const s of [-1, 1]) {
        const along = ((i + 0.5) * size) / n - size * 0.5,
          across = s * (other * 0.5 - 0.15);
        box(
          'stone',
          color,
          x + (axis ? across : along),
          y + 0.32,
          z + (axis ? along : across),
          axis ? 0.34 : 0.64,
          0.65,
          axis ? 0.64 : 0.34,
        );
      }
  }
}

function turret(batch, obstacles, x, z, r, h, spire = true) {
  const { tube, box } = batch,
    y = landHeight(x, z) - 0.65;
  tube('stone', '#a59e89', x, y + h * 0.48, z, r * 1.1, r * 0.87, h, 12, 0.0, PI / 12);
  tube('stone', '#c0b090', x, y + h * 0.13, z, r * 1.09, r * 1.08, 0.29, 12);
  tube('stone', '#c9b99b', x, y + h * 0.79, z, r * 0.97, r * 1.08, 0.4, 12);
  tube('stone', '#b0a68f', x, y + h * 0.9, z, r * 1.04, r * 1.09, h * 0.18, 12);
  tube('stone', '#ccbda3', x, y + h * 0.99, z, r * 1.12, r * 1.12, 0.27, 12);
  for (let i = 0; i < 10; i++) {
    const a = (i * PI) / 5;
    box('stone', '#cbbea5', x + sin(a) * r, y + h + 0.37, z + cos(a) * r, r * 0.34, 0.69, r * 0.26, 0, a);
    if (i % 2 === 0)
      for (const [height, rad, ww, hh] of [
        [0.864, 1.095, 0.41, 0.103],
        [0.47, 1.04, 0.27, 0.115],
      ]) {
        const xx = x + sin(a) * r * rad,
          zz = z + cos(a) * r * rad,
          yy = y + h * height,
          w = r * ww,
          wh = h * hh;
        const front = (out, level, color, width, height) =>
          box('stone', color, xx + sin(a) * out, level, zz + cos(a) * out, width, height, 0.12, 0, a);
        front(0.02, yy, '#cabea4', w + 0.21, wh + 0.22);
        box('paint', '#303e3e', xx + sin(a) * 0.104, yy, zz + cos(a) * 0.104, w, wh, 0.105, 0, a);
        front(0.145, yy - wh * 0.55, '#d9c7a5', w + 0.34, 0.11);
        if (ww > 0.3) front(0.16, yy, '#a5987d', 0.068, wh);
      }
  }
  if (spire) {
    tube('roof', '#56746d', x, y + h + r * 0.76, z, r * 1.19, r * 0.44, r * 1.58, 12, 0, PI / 12);
    tube('roof', '#4f706b', x, y + h + r * 2.1, z, r * 0.47, 0.045, r * 1.25, 12, 0, PI / 12);
    for (const n of [0, 1, 2]) {
      const rr = r * (1.18 - n * 0.253);
      tube(
        'metal',
        n === 0 ? '#9a8969' : '#58736a',
        x,
        y + h + r * (0.035 + n * 0.52),
        z,
        rr,
        rr * 0.98,
        0.08,
        12,
        0,
        PI / 12,
      );
    }
    tube('metal', '#c0a575', x, y + h + r * 2.8, z, 0.105, 0.015, 0.63, 8);
    const yy = y + h + r * 2.9;
    batch.tris(
      'banner',
      '#a95243',
      [
        [x, yy, z],
        [x + r * 0.92, yy - 0.18, z + 0.06],
        [x, yy - 0.41, z],
      ],
      [0, 1, 2],
    );
  }
  obstacles.push({ x, z, r: r * 1.04, radius: r * 1.04 });
}

function fortress(batch, obstacles) {
  const { box, tube } = batch;
  const x = -3,
    z = -78,
    y = landHeight(x, z);
  box('stone', '#aaa18c', x, y + 6.05, z, 10.3, 13.3, 8.65);
  box('stone', '#c5b799', x, y + 10.95, z, 10.67, 0.34, 8.91);
  box('stone', '#c5b99c', x, y + 12.73, z, 10.95, 0.48, 9.16);
  battlements(batch, x, y + 12.97, z, 10.6, 8.85, '#c9bda5');
  tube('roof', '#5a746d', x, y + 14.8, z, 6.8, 2.0, 4.08, 4, 0, PI / 4);
  for (let i = -2; i <= 2; i++) {
    const xx = x + i * 1.6;
    box('paint', '#56605a', xx, y + 9.3, z + 4.35, 0.6, 2.55, 0.13);
    box('stone', '#cbbfa3', xx, y + 7.96, z + 4.4, 0.85, 0.16, 0.22);
    if (i % 2 === 0) box('cloth', '#995742', xx, y + 5.96, z + 4.43, 0.78, 2.0, 0.09);
  }
  for (const p of [
    [-9, -81.5, 2.2, 18.0],
    [1.7, -83, 1.94, 14.2],
    [4, -75.1, 1.39, 11.9],
    [-14.7, -73.9, 2.6, 10.8],
    [12.0, -73.5, 2.05, 9.1],
    [-19.1, -68.1, 1.97, 8.3],
    [10.9, -64.15, 1.66, 7.7],
    [-5.3, -64.4, 1.56, 7.7],
    [1.5, -64.55, 1.51, 7.0],
  ])
    turret(batch, obstacles, ...p);
  for (const [xx, zz, w, d, h] of [
    [-12.7, -66.6, 12, 1.57, 4.25],
    [6.5, -65.1, 8.5, 1.64, 4.0],
    [-18, -70, 1.6, 8.0, 5.1],
    [11.1, -69.1, 1.5, 8.2, 4.8],
  ]) {
    const b = landHeight(xx, zz);
    box('stone', '#a7a18d', xx, b + h / 2 - 0.28, zz, w, h + 0.62, d);
    box('stone', '#cebd9f', xx, b + h + 0.15, zz, w + 0.28, 0.32, d + 0.3);
    battlements(batch, xx, b + h + 0.3, zz, w, d, '#beb499');
    if (w > d)
      for (let j = 0; j < Math.floor(w / 2.35); j++) {
        const xx2 = xx - w / 2 + 1.18 + j * 2.35,
          front = zz + d * 0.5;
        box('stone', '#ab9e82', xx2, b + h * 0.39, front + 0.21, 0.5, h * 0.85, 0.64);
        box('stone', '#c8b794', xx2, b + h * 0.85, front + 0.18, 0.57, 0.21, 0.68);
        box('paint', '#48504b', xx2 + 0.81, b + h * 0.76, front + 0.04, 0.15, 0.62, 0.08);
      }
    obstacles.push({ minX: xx - w / 2, maxX: xx + w / 2, minZ: zz - d / 2, maxZ: zz + d / 2 });
  }
  const gateZ = -64.55,
    base = landHeight(-1.9, gateZ);
  arch(batch, -1.9, base + 1.5, gateZ, 1.66, 0.44, 1.14, false, 15);
  for (const side of [-1, 1]) box('stone', '#a7a28f', -1.9 + side * 1.91, base + 0.62, gateZ, 0.55, 1.83, 1.1);
  for (const sx of [-1, 1]) {
    const bx = -1.9 + sx * 4.05,
      bz = gateZ + 1.14,
      by = landHeight(bx, bz) + 5.14;
    batch.beam('metal', '#ac8e57', [bx - 0.56, by, bz], [bx + 0.56, by, bz], 0.09);
    const p = [
      [bx - 0.48, by - 0.05, bz],
      [bx + 0.48, by - 0.05, bz],
      [bx + 0.46, by - 1.76, bz + 0.025],
      [bx, by - 2.27, bz + 0.04],
      [bx - 0.46, by - 1.78, bz + 0.02],
    ];
    batch.tris('banner', '#973f36', p, [0, 1, 2, 0, 2, 4, 4, 2, 3]);
    const y = by - 0.75;
    batch.tris(
      'banner',
      '#d6b26c',
      [
        [bx, y + 0.27, bz + 0.07],
        [bx + 0.18, y, bz + 0.07],
        [bx, y - 0.28, bz + 0.07],
        [bx - 0.18, y, bz + 0.07],
      ],
      [0, 1, 2, 0, 2, 3],
    );
  }
  cottage(batch, obstacles, 6.8, -72.2, 3.65, 5, 4.3, 2.85, '#8c6d58', '#c8bfa4', 0.03);
  cottage(batch, obstacles, -13.4, -77.0, 3.24, 4.55, 4.6, 2.57, '#748074', '#cbbea0', -0.12);
  obstacles.push({ minX: x - 5.2, maxX: x + 5.2, minZ: z - 4.4, maxZ: z + 4.4 });
}

function crags(batch, obstacles) {
  const rng = randomSeries(38532);
  const outcrops = [
    [-14, -25, 5],
    [-34, -12, 6],
    [30, -20, 6.3],
    [33, -39, 4.2],
    [-30, -54, 6.5],
    [-22, -62, 6.7],
    [17, -62, 8.2],
    [-42, 20, 5.8],
    [43, 18, 6],
    [-60, -27, 9],
    [58, -40, 11],
    [-51, -78, 12],
    [66, 22, 10],
    [24, 48, 5],
    [-45, 46, 8],
  ];
  for (const [cx, cz, spread] of outcrops) {
    for (let i = 0; i < 13; i++) {
      const x = cx + (rng() - 0.5) * spread * 1.6,
        z = cz + (rng() - 0.5) * spread;
      if (
        pathWeight(x, z) > 0.15 ||
        volcanicRise(x, z) > 0.45 ||
        hypot(x - 39, z + 35) < 10 ||
        hypot(x - 44, z - 17) < 11
      )
        continue;
      const w = 0.66 + rng() ** 1.6 * spread * 0.61,
        h = w * (0.46 + rng() * 0.46),
        d = w * (0.6 + rng() * 0.55);
      batch.add(
        'rock',
        ['#8c9381', '#a3a38e', '#85907c', '#93927d', '#999a89'][i % 5],
        'stone',
        x,
        landHeight(x, z) - 0.21,
        z,
        w,
        h,
        d,
        rng() * 0.5,
        rng() * PI,
        rng() * 0.29,
      );
      if (w > 1.55) obstacles.push({ x, z, r: w * 0.6, radius: w * 0.6 });
    }
  }
  for (let i = 0; i < 160; i++) {
    const x = rng() * 160 - 80,
      side = rng() > 0.5 ? 1 : -1,
      z = riverZ(x) + side * (riverWidth(x) + rng() * 1.4 - 0.55);
    if (abs(x) < 3) continue;
    const w = 0.14 + rng() ** 2 * 0.6;
    batch.add(
      'rock',
      '#979582',
      'stone',
      x,
      landHeight(x, z) + 0.05,
      z,
      w,
      w * 0.58,
      w * (0.6 + rng() * 0.66),
      0.1,
      rng() * 6,
      0.23,
    );
  }
}

function taper(batch, kind, color, start, end, a, b, sides = 8) {
  const v = new THREE.Vector3(...start),
    w = new THREE.Vector3(...end),
    dir = w.clone().sub(v);
  const g = new THREE.CylinderGeometry(b, a, dir.length(), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  v.add(w).multiplyScalar(0.5);
  g.translate(v.x, v.y, v.z);
  batch.addGeometry(kind, color, g);
}

function rootPassage(batch, obstacles) {
  const rng = randomSeries(941),
    x = -26.8;
  // Both portals remain open. The floor uses the same height field as the traveler's feet.
  for (let j = 0; j < 9; j++) {
    const z = -1.5 - j * 0.7,
      y = landHeight(x, z),
      ring = 1.6 + 0.09 * sin(j * 0.8);
    for (let i = 0; i < 9; i++) {
      const a = (i * PI) / 9,
        b = ((i + 1) * PI) / 9;
      wedge(
        batch,
        'rock',
        ['#67745f', '#777d68', '#687562', '#898b75'][(j + i) % 4],
        x,
        y + 1.07,
        z,
        ring + 0.08 * sin(i + j),
        ring + 1.05 + 0.24 * rng(),
        a,
        b,
        0.85,
        false,
      );
    }
    for (const side of [-1, 1]) {
      batch.add(
        'rock',
        j % 2 ? '#737c69' : '#65725e',
        'stone',
        x + side * 2.21,
        y + 0.66,
        z,
        1.0,
        1.12,
        1.03,
        0.19,
        j * 0.53,
        0.12,
      );
    }
    if (j % 2 === 1) {
      batch.add(
        'stone',
        '#9fa58b',
        'stone',
        x - 0.37 + 0.25 * rng(),
        y + 0.035,
        z,
        0.69,
        0.11,
        0.35,
        0.03,
        j * 0.31,
        0,
      );
      batch.add(
        'stone',
        '#a5a78e',
        'stone',
        x + 0.53,
        y + 0.03,
        z - 0.22,
        0.43,
        0.085,
        0.32,
        0,
        j * 0.45,
        0.02,
      );
    }
  }
  for (const s of [-1, 1]) {
    obstacles.push({ minX: x + s * 2.0 - 0.48, maxX: x + s * 2.0 + 0.48, minZ: -7.5, maxZ: -1.12 });
    for (let k = 0; k < 5; k++) {
      const z = -1.25 - k * 0.75;
      const y = landHeight(x, z),
        t = k * 0.14;
      const line = [
        [x + s * (3.0 + t), y - 0.14, z + 0.78],
        [x + s * (2.08 + t), y + 0.9, z + 0.44],
        [x + s * (1.94 + t * 0.28), y + 2.13, z],
        [x + s * 1.35, y + 3.08, z - 0.3],
        [x + s * 0.27, y + 3.46, z - 0.56],
        [x - s * 0.65, y + 3.24, z - 0.78],
      ];
      for (let j = 1; j < line.length; j++)
        taper(
          batch,
          'wood',
          k % 2 ? '#6c533d' : '#514738',
          line[j - 1],
          line[j],
          0.29 - j * 0.025,
          0.26 - j * 0.032,
          7,
        );
      taper(batch, 'wood', '#746145', line[1], [x + s * 2.4, y + 0.04, z + 1.31], 0.12, 0.032, 6);
    }
    lantern(batch, x + s * 1.3, landHeight(x, -4.2) + 0.15, -4.2, 0.6);
  }
}

function market(batch, obstacles) {
  const rng = randomSeries(1842),
    { box, tube, beam } = batch;
  function sandstoneBluff(x, z, w, h, d, phase) {
    const points = [],
      sides = 17,
      y = landHeight(x, z);
    const layers = [
      [0, 1.1],
      [0.15, 1.04],
      [0.21, 0.97],
      [0.32, 0.99],
      [0.37, 0.91],
      [0.65, 0.88],
      [0.69, 0.82],
      [0.79, 0.85],
      [0.82, 0.8],
      [0.96, 0.75],
      [1, 0.71],
    ];
    const colors = [
      '#b8825d',
      '#c3936d',
      '#be8d61',
      '#a67856',
      '#c18e66',
      '#b67e58',
      '#ce9f74',
      '#a77654',
      '#bb916c',
      '#d1a47c',
    ];
    for (const [level, r] of layers)
      for (let i = 0; i < sides; i++) {
        const a = (i * 2 * PI) / sides,
          q = r * (1 + 0.1 * sin(a * 3 + phase) + 0.05 * cos(a * 6 + 0.6 * level + phase));
        points.push([
          x + w * q * cos(a) + 0.3 * level,
          y - 0.34 + h * (level + 0.038 * sin(a * 3 + phase)),
          z + d * q * sin(a),
        ]);
      }
    for (let k = 0; k < layers.length - 1; k++) {
      const ids = [];
      for (let i = 0; i < sides; i++) {
        const a = k * sides + i,
          b = k * sides + ((i + 1) % sides);
        ids.push(a, a + sides, b, b, a + sides, b + sides);
      }
      batch.tris('sandstone', colors[k], points, ids);
    }
    const base = (layers.length - 1) * sides,
      center = points.push([x + 0.3, y + h - 0.18, z]) - 1,
      top = [];
    for (let n = 0; n < sides; n++) top.push(center, base + ((n + 1) % sides), base + n);
    batch.tris('sandstone', '#cca079', points, top);
    obstacles.push({ x, z, r: w * 0.79, radius: w * 0.79 });
  }
  sandstoneBluff(31.7, -45.1, 4.1, 5.8, 3.0, 0.74);
  sandstoneBluff(47.0, -44.5, 5.2, 7.1, 3.8, 1.94);
  sandstoneBluff(52.7, -41.4, 3.0, 4.4, 2.75, 0.36);
  function vase(x, y, z, s, color) {
    const g = new THREE.LatheGeometry(
      [
        [0.12, 0],
        [0.29, 0.07],
        [0.4, 0.35],
        [0.34, 0.65],
        [0.17, 0.81],
        [0.16, 0.92],
        [0.22, 0.94],
        [0.2, 1.0],
        [0.12, 0.99],
        [0.12, 0.87],
      ].map(([r, b]) => new THREE.Vector2(r * s, b * s)),
      12,
    );
    g.translate(x, y, z);
    batch.addGeometry('pottery', color, g);
    for (const h of [0.42, 0.63])
      tube(
        'pottery',
        '#d3ac78',
        x,
        y + h * s,
        z,
        (h < 0.5 ? 0.398 : 0.35) * s,
        (h < 0.5 ? 0.394 : 0.35) * s,
        0.035 * s,
        12,
      );
  }
  function stall(x, z, w, d, h, cloth, offset) {
    const y = landHeight(x, z) - 0.2;
    box('stone', '#c3a17c', x, y + h * 0.5, z, w, h + 0.28, d);
    box('stone', '#a1876b', x, y + 0.32, z, w + 0.23, 0.76, d + 0.25);
    for (const hh of [0.82, h - 0.52, h + 0.08])
      box('stone', '#cfb390', x, y + hh, z, w + 0.28, 0.17, d + 0.29);
    for (let i = 0; i < Math.ceil(w / 0.67); i++) {
      const xx = x - w / 2 + 0.21 + i * 0.68,
        front = z + d / 2 + 0.15;
      box('stone', '#a98867', xx, y + h + 0.27, front - 0.17, 0.47, 0.36, 0.48);
      box('stone', i % 2 ? '#aa7658' : '#6c827a', xx, y + h - 0.23, front, 0.26, 0.23, 0.06, 0, 0, PI / 4);
    }
    const front = z + d / 2;
    for (const side of [-1, 1]) {
      const xx = x + side * w * 0.39;
      box('stone', '#dabd97', xx, y + 1.2, front + 0.12, 0.3, 2.42, 0.33);
      box('wood', '#775e43', xx, y + 0.96, front + 1.85, 0.13, 2.4, 0.13);
      beam('wood', '#84674c', [xx, y + 2.04, front + 1.85], [xx, y + 2.76, front - 0.16], 0.1);
    }
    box('paint', '#564f44', x, y + 1.3, front + 0.04, w * 0.62, 2.23, 0.09);
    const width = w * 0.88,
      parts = 12;
    for (let i = 0; i < parts; i++) {
      const xx = x + ((i + 0.5) * width) / parts - width / 2;
      const c = i % 6 < 4 ? cloth : '#ce997f';
      box('cloth', c, xx, y + 2.4, front + 0.91, width / parts + 0.01, 0.095, 2.22, 0.3);
      const zz = front + 1.97;
      batch.tris(
        'cloth',
        c,
        [
          [xx - (width / parts) * 0.51, y + 2.11, zz],
          [xx + (width / parts) * 0.51, y + 2.11, zz],
          [xx + (width / parts) * 0.31, y + 1.89, zz + 0.01],
          [xx - (width / parts) * 0.33, y + 1.88, zz + 0.01],
        ],
        [0, 1, 3, 1, 2, 3],
      );
    }
    box('wood', '#806448', x, y + 0.77, front + 0.63, w * 0.7, 0.16, 0.68);
    for (const pos of [-0.29, 0.29])
      box('wood', '#745a3e', x + pos * w, y + 0.39, front + 0.63, 0.18, 0.71, 0.38);
    for (let i = 0; i < 6; i++)
      vase(
        x + (i - 2.5) * w * 0.098,
        y + 0.85,
        front + 0.6 + (rng() - 0.5) * 0.16,
        0.28 + 0.42 * rng(),
        ['#b67648', '#7c9992', '#c88d64', '#bba582'][(i + offset) % 4],
      );
    for (let j = 0; j < 3; j++)
      vase(
        x + w * 0.39 + (j % 2) * 0.48,
        y + 0.1,
        front + 0.69 + j * 0.32,
        0.53 + rng() * 0.36,
        j === 1 ? '#8d9c89' : '#ad714e',
      );
    obstacles.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: front + 0.1 });
  }
  stall(37.5, -39.3, 5.48, 3.4, 3.34, '#ab4d44', 1);
  stall(43.3, -38.4, 4.37, 3.62, 4.42, '#993f39', 2);
  const x = 33.22,
    z = -38.85,
    y = landHeight(x, z);
  box('stone', '#c0a17b', x, y + 1.39, z, 2.65, 3.0, 3.3);
  box('stone', '#d2b68f', x, y + 2.96, z, 3.0, 0.23, 3.6);
  tube('roof', '#a38661', x, y + 3.53, z, 1.48, 0.4, 1.04, 12);
  tube('metal', '#b89a64', x, y + 4.28, z, 0.17, 0.02, 0.55, 7);
  for (let j = 0; j < 3; j++) {
    const xx = 33.8 + j * 0.5,
      zz = -35.7 + j * 0.24;
    box('stone', '#b6a083', xx, y + 0.12 + j * 0.1, zz, 0.73, 0.24 + j * 0.2, 0.7);
  }
  obstacles.push({ minX: x - 1.3, maxX: x + 1.3, minZ: z - 1.65, maxZ: z + 1.65 });
}

function ranch(batch, obstacles, materials, root) {
  const { box, tube, beam } = batch;
  cottage(batch, obstacles, 52.1, 13.2, 5.6, 7.0, 3.4, 2.6, '#796650', '#ae7a61', 0.14);
  const y = landHeight(52, 13.2);
  box('wood', '#6d503c', 52.7, y + 1.25, 16.82, 2.2, 2.72, 0.12, 0, 0.14);
  const x = 39.5,
    z = 21.1,
    b = landHeight(x, z);
  tube('stone', '#c7b494', x, b + 2.4, z, 1.63, 1.14, 5.55, 8, 0, PI / 8);
  tube('roof', '#715f4c', x, b + 5.85, z, 1.66, 0.25, 1.66, 8, 0, PI / 8);
  tube('metal', '#a28b59', x, b + 6.8, z, 0.16, 0.025, 0.49, 8);
  obstacles.push({ x, z, r: 1.5, radius: 1.5 });
  const sails = new THREE.Group();
  sails.position.set(x, b + 4.36, z + 1.34);
  root.add(sails);
  const sb = masonryBatch(sails, materials);
  sb.tube('wood', '#594a38', 0, 0, 0, 0.34, 0.34, 0.52, 12, PI / 2);
  for (let j = 0; j < 4; j++) {
    const a = PI / 4 + (j * PI) / 2,
      dx = cos(a),
      dy = sin(a),
      p = (len, side) => [len * dx - side * dy, len * dy + side * dx, 0.23];
    sb.beam('wood', '#715942', p(0.1, 0), p(3.27, 0), 0.115, 0.14);
    sb.beam('wood', '#816a4b', p(0.88, 0.6), p(3.15, 0.95), 0.088, 0.1);
    for (let k = 0; k < 6; k++) {
      const lo = 1 + k * 0.36,
        hi = lo + 0.3,
        w = 0.65 + (lo - 1) * 0.11;
      sb.beam('wood', '#786044', p(lo, 0), p(lo, w), 0.06);
      const face = [p(lo, 0.12), p(hi, 0.12), p(hi, w), p(lo, w - 0.045)];
      sb.tris('cloth', '#dfcda5', face, [0, 1, 2, 0, 2, 3]);
    }
  }
  sb.finish();
  function fence(x1, z1, x2, z2, n) {
    const points = [];
    for (let j = 0; j <= n; j++) {
      const xx = x1 + ((x2 - x1) * j) / n,
        zz = z1 + ((z2 - z1) * j) / n,
        yy = landHeight(xx, zz);
      box('wood', '#877358', xx, yy + 0.51, zz, 0.16, 1.18, 0.19);
      tube('wood', '#9b805b', xx, yy + 1.13, zz, 0.14, 0.075, 0.16, 4, 0, PI / 4);
      points.push([xx, yy, zz]);
    }
    for (let j = 1; j < points.length; j++)
      for (const h of [0.38, 0.84]) {
        const v = points[j - 1],
          w = points[j];
        beam('wood', '#ac9870', [v[0], v[1] + h, v[2]], [w[0], w[1] + h, w[2]], 0.1, 0.12);
      }
    obstacles.push({
      minX: min(x1, x2) - 0.1,
      maxX: max(x1, x2) + 0.1,
      minZ: min(z1, z2) - 0.1,
      maxZ: max(z1, z2) + 0.1,
    });
  }
  fence(43, 22.5, 52.5, 22.5, 5);
  fence(52.5, 22.5, 52.5, 18.7, 2);
  fence(43, 22.5, 43, 20.1, 2);
  fence(42, 12, 46, 12, 3);
  for (let i = 0; i < 4; i++) {
    const xx = 47.7 + (i % 2) * 0.85,
      zz = 13.7 + Math.floor(i / 2) * 0.85,
      yy = landHeight(xx, zz);
    box('cloth', '#bd9d5d', xx, yy + 0.33, zz, 0.88, 0.7, 0.8, 0, i * 0.09);
    for (const dz of [-0.21, 0.21]) box('wood', '#8f7751', xx, yy + 0.345, zz + dz, 0.91, 0.72, 0.045);
  }
  return sails;
}

function skySmoke(root) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d'),
    rng = randomSeries(91);
  for (let i = 0; i < 47; i++) {
    const a = rng() * PI * 2,
      r = rng() * 16,
      xx = 32 + cos(a) * r,
      yy = 32 + sin(a) * r;
    const g = ctx.createRadialGradient(xx, yy, 0, xx, yy, 6 + rng() * 12);
    g.addColorStop(0, 'rgba(255,255,255,.15)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const map = new THREE.CanvasTexture(canvas);
  const count = 52;
  const positions = new Float32Array(count * 3),
    sizes = new Float32Array(count),
    phases = new Float32Array(count),
    origin = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    phases[i] = rng();
    origin[i] = i >= 30 ? 1 : 0;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geom.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
  geom.setAttribute('spring', new THREE.BufferAttribute(origin, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { mist: { value: map } },
    vertexShader: `attribute float size; attribute float phase; attribute float spring; varying float alpha; varying float nearPool;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(size*450./-mv.z,1.,100.);alpha=phase;nearPool=spring;}`,
    fragmentShader: `uniform sampler2D mist; varying float alpha; varying float nearPool;
      void main(){vec3 col=mix(mix(vec3(.24,.23,.21),vec3(.48,.47,.44),alpha),vec3(.8,.75,.65),nearPool);
      gl_FragColor=vec4(col,texture2D(mist,gl_PointCoord).a*(.37+.07*nearPool)*sin(alpha*3.14159));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  material.addEventListener('dispose', () => map.dispose());
  const particles = new THREE.Points(geom, material);
  particles.frustumCulled = false;
  root.add(particles);
  return (t) => {
    for (let j = 0; j < 30; j++) {
      const k = (t * 0.038 + j / 30) % 1,
        side = j % 3 === 0;
      const x = volcanicX + (side ? -6 : 6.2),
        z = volcanicZ + (side ? -2 : 1.2);
      positions[j * 3] = x + k * k * 6.1 + sin(j * 7 + k * 5) * k;
      positions[j * 3 + 1] = landHeight(x + 3.7, z) + 0.6 + k * 18;
      positions[j * 3 + 2] = z + k * 2 + 0.44 * sin(j + k);
      sizes[j] = 1 + k * 8;
      phases[j] = k;
    }
    for (let i = 30; i < count; i++) {
      const p = (t * 0.16 + (i - 30) / 22) % 1,
        origin = i % 3;
      const x = [-47.8, -44.9, -50.4][origin],
        z = [-35.7, -39, -32.7][origin];
      positions[i * 3] = x + 0.55 * sin(i * 4.1 + p * 2.1) + p * p * 0.85;
      positions[i * 3 + 1] = landHeight(x, z) + 0.18 + 2.35 * p;
      positions[i * 3 + 2] = z + 0.44 * cos(i * 3.3 + p);
      phases[i] = p;
      sizes[i] = 0.3 + p * 1.65;
    }
    geom.attributes.size.needsUpdate =
      geom.attributes.phase.needsUpdate =
      geom.attributes.position.needsUpdate =
        true;
  };
}

function thermalField(batch, root) {
  const rng = randomSeries(340);
  // Glowing fissures follow the ridges to the two distinct crater rims.
  function ribbon(points, width, color, lift) {
    const verts = [];
    for (let j = 0; j < points.length; j++) {
      const [x, z] = points[j],
        next = points[Math.min(j + 1, points.length - 1)],
        prev = points[max(0, j - 1)],
        d = hypot(next[0] - prev[0], next[1] - prev[1]) || 1,
        wx = (-(next[1] - prev[1]) / d) * width,
        wz = ((next[0] - prev[0]) / d) * width;
      for (const s of [-1, 1]) verts.push([x + wx * s, landHeight(x + wx * s, z + wz * s) + lift, z + wz * s]);
    }
    const ids = [];
    for (let j = 0; j < verts.length - 2; j += 2) ids.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
    batch.tris('lava', color, verts, ids);
  }
  for (const [dx, dz, end, a, turn] of [
    [6.2, 1.2, 22, 1.04, 0.24],
    [-6, -2, 20, 1.7, -0.42],
    [6.2, 1.2, 13, 0.56, -0.2],
    [-6, -2, 15, 2.19, 0.18],
  ]) {
    const trail = [];
    for (let j = 0; j <= 35; j++) {
      const u = j / 35,
        ang = a + turn * u + 0.043 * sin(j * 0.7) + 0.024 * sin(j * 0.24);
      const radius = 3.7 + end * u;
      trail.push([volcanicX + dx + cos(ang) * radius, volcanicZ + dz + sin(ang) * radius]);
    }
    ribbon(trail, 0.15, '#d14d22', 0.51);
    ribbon(trail, 0.049, '#ffae47', 0.55);
  }
  for (const [x, z, r] of [
    [-47.8, -35.7, 2.3],
    [-44.9, -39, 1.38],
    [-50.4, -32.7, 1.1],
  ]) {
    const contour = [],
      inner = [];
    for (let j = 0; j <= 30; j++) {
      const a = ((j % 30) * PI) / 15,
        dist = r * (1 + 0.085 * sin(a * 4) + 0.07 * cos(a * 7 + 0.3));
      contour.push([x + cos(a) * dist, z + sin(a) * dist * 0.71]);
      inner.push([x + cos(a) * dist * 0.6, z + sin(a) * dist * 0.43]);
    }
    const centerY = landHeight(x, z);
    for (let j = 0; j < 30; j++) {
      const [xa, za] = contour[j],
        [xb, zb] = contour[j + 1];
      batch.tris(
        'lava',
        j % 4 ? '#b14421' : '#cd5126',
        [
          [x, centerY + 0.11, z],
          [xa, landHeight(xa, za) + 0.125, za],
          [xb, landHeight(xb, zb) + 0.125, zb],
        ],
        [0, 1, 2],
      );
    }
    ribbon(inner, 0.045, '#ffb33d', 0.15);
    for (let j = 0; j < 24; j++) {
      const [xx, zz] = contour[Math.floor((j * 30) / 24)],
        w = 0.14 + rng() * 0.36;
      batch.add(
        'basalt',
        j % 3 ? '#70665e' : '#897660',
        'stone',
        xx,
        landHeight(xx, zz) + 0.08,
        zz,
        w,
        w * 0.49,
        w * 0.71,
        0,
        rng() * 5,
        0.15,
      );
    }
  }
  for (let j = 0; j < 31; j++) {
    const x = -47 + (rng() - 0.5) * 15,
      z = -35 + (rng() - 0.5) * 9;
    if (pathWeight(x, z) > 0.12) continue;
    const h = 0.15 + rng() ** 2 * 1.6,
      w = 0.28 + rng() * 0.64,
      y = landHeight(x, z);
    batch.add('basalt', '#625957', 'stone', x, y + 0.03, z, w, h, w * 0.69, 0.23, rng() * PI, 0.24);
    if (h > 0.65)
      taper(
        batch,
        'lava',
        '#e67332',
        [x - w * 0.36, y + h * 0.35, z + w * 0.39],
        [x + w * 0.25, y + h * 0.52, z + w * 0.37],
        0.032,
        0.017,
        5,
      );
  }
  return skySmoke(root);
}

function mountains(batch, stoneSurface) {
  const rng = randomSeries(19228),
    color = new THREE.Color(),
    high = new THREE.Color(),
    low = new THREE.Color();
  const count = 410,
    rows = 25;
  for (let layer = 0; layer < 3; layer++) {
    const verts = [],
      colors = [],
      indices = [];
    const phase = layer * 0.65;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= count; i++) {
        const a = (i / count) * 2 * PI,
          variation = sin(a * 7.0 + phase) + 0.55 * sin(a * 13 - phase) + 0.34 * sin(a * 25 + phase);
        const summit =
          0.5 + 0.46 * abs(sin(a * 5.0 + layer * 0.39)) + 0.18 * cos(a * 11) + 0.06 * sin(a * 39.0 + 0.33);
        const crest =
          (24 + layer * 9.4) * summit +
          variation * 6.1 +
          max(0, -sin(a) * 9) +
          0.84 * sin(a * 62) +
          0.42 * cos(a * 116 + 0.26);
        const u = j / rows,
          fold = sin(a * 26 + sin(a * 9) + u * 1.5) + 0.35 * sin(a * 56 - u * 2.1) + 0.12 * sin(a * 92 + u);
        const rad =
          105 + layer * 25 + u * (26 + layer * 3) + variation * 2.5 + fold * (2.9 + 4.8 * sin(u * PI));
        const x = cos(a) * rad,
          z = sin(a) * rad - 7;
        const ledge = 0.51 * sin(u * 24 - a * 4) + 0.2 * sin(u * 83 + a * 29);
        const centerSaddle = 0.74 + 0.24 * smooth(0.04, 0.53, abs(a - 1.5 * PI));
        const h =
          -3 +
          u * crest * centerSaddle +
          (u === 1 || u === 0 ? 0 : (rng() - 0.45) * 1.36 + ledge) +
          3.1 * sin(u * PI) * cos(a * 21 + 0.45 * sin(u * 5));
        verts.push(x, h, z);
        low.set(['#324f54', '#455f73', '#657f91'][layer]);
        high.set(['#5c7581', '#8398a5', '#9aabb3'][layer]);
        color.copy(low).lerp(high, smooth(0.5 + fold * 0.085, 0.98, u) * (0.74 + 0.22 * sin(a * 15 + u)));
        const gulley = 0.48 + 0.49 * cos(a * 30 + u * 2.2 + 1.28 * sin(a * 9 + u * 0.87));
        color.multiplyScalar(0.57 + 0.16 * rng() + 0.44 * gulley);
        colors.push(color.r, color.g, color.b);
        if (j < rows && i < count) {
          const p = j * (count + 1) + i;
          indices.push(p, p + count + 1, p + 1, p + 1, p + count + 1, p + count + 2);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 1,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.mountainRock = { value: stoneSurface };
      shader.vertexShader =
        'varying vec3 ridgePosition;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nridgePosition=position;',
        );
      shader.fragmentShader =
        'uniform sampler2D mountainRock; varying vec3 ridgePosition;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        vec3 p=ridgePosition;
        float slant=.17*p.x+.11*p.z+1.3*sin(p.z*.13+p.x*.045);
        float strata=sin((p.y+slant)*3.28)+.29*sin((p.y+slant)*8.11+.2*p.x);
        float fissure=pow(clamp(.48+.56*strata,0.,1.),4.);
        vec2 face=(p.xy+vec2(.43*p.z,-.28*p.z))*.083;
        float grit=texture2D(mountainRock,face).g;
        diffuseColor.rgb*=.68+.58*grit+.065*sin(.87*p.x+.39*p.y)+.18*fissure;
      `,
        );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            float ridgeFog=(1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*.35))*.79;
          #else
            float ridgeFog=smoothstep(fogNear,fogFar,vFogDepth)*.70;
          #endif
          gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,ridgeFog);
        #endif
      `,
      );
    };
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = false;
    batch.add(mesh);
  }
}

function shingleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d'),
    rng = randomSeries(516);
  c.fillStyle = '#655f50';
  c.fillRect(0, 0, 256, 256);
  for (let row = -1; row < 8; row++) {
    for (let col = -1; col < 7; col++) {
      const x = col * 43 + (row % 2) * 21,
        y = row * 36;
      const lum = 110 + Math.floor(rng() * 67);
      c.fillStyle = 'rgb(' + [lum, lum - 2, lum - 7].join(',') + ')';
      c.beginPath();
      c.moveTo(x + 1, y);
      c.lineTo(x + 42, y);
      c.lineTo(x + 40, y + 36);
      c.lineTo(x + 34, y + 40);
      c.lineTo(x + 5, y + 39);
      c.lineTo(x + 1, y + 34);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(48,43,37,.46)';
      c.lineWidth = 1.7;
      c.stroke();
      c.fillStyle = 'rgba(235,227,204,.30)';
      c.fillRect(x + 5, y + 35, 28, 1.1);
      for (let j = 0; j < 6; j++) {
        c.fillStyle = rng() > 0.5 ? 'rgba(55,52,49,.15)' : 'rgba(232,227,214,.15)';
        c.fillRect(x + 3 + rng() * 35, y + 3 + rng() * 22, 0.7 + rng() * 1.3, 2 + rng() * 9);
      }
    }
  }
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function naturalStone() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#aaa89a';
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  const image = new Image();
  image.onload = () => {
    const source = document.createElement('canvas');
    source.width = image.width;
    source.height = image.height;
    const original = source.getContext('2d', { willReadFrequently: true });
    original.drawImage(image, 0, 0);
    const src = original.getImageData(0, 0, source.width, source.height).data,
      out = ctx.createImageData(256, 256);
    const wrap = (t) => 1 - abs(1 - (((t % 2) + 2) % 2));
    const sample = (u, v) =>
      src[(Math.floor(v * source.height) * source.width + Math.floor(u * source.width)) * 4];
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const u = x / 256,
          v = y / 256,
          wx = u + 0.029 * sin(v * 2 * PI),
          wy = v + 0.022 * cos(u * 2 * PI);
        // Three uninterrupted stone faces supply lichen, mineral flecks and pits without masonry joints.
        const a = sample(0.355 + 0.171 * wrap(wx * 2), 0.164 + 0.074 * wrap(wy * 2));
        const b = sample(0.493 + 0.19 * wrap(v * 4 + 0.16 * cos(u * 2 * PI)), 0.803 + 0.077 * wrap(u * 4));
        const fleck = sample(0.033 + 0.14 * wrap(wy * 8), 0.334 + 0.056 * wrap(wx * 6));
        const gray = THREE.MathUtils.clamp(
          168 + (a - 144) * 0.94 + (b - 144) * 0.35 + (fleck - 144) * 0.16,
          48,
          245,
        );
        const k = (y * 256 + x) * 4;
        out.data[k] = gray;
        out.data[k + 1] = gray * 0.987;
        out.data[k + 2] = gray * 0.955;
        out.data[k + 3] = 255;
      }
    ctx.putImageData(out, 0, 0);
    texture.needsUpdate = true;
  };
  image.src = new URL('./assets/realm/rock.webp', import.meta.url).href;
  return texture;
}

function cliffMaterial(stoneSurface) {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.98,
    map: stoneSurface,
    bumpMap: stoneSurface,
    bumpScale: 0.085,
  });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vCliff;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCliff=position;');
    shader.fragmentShader =
      'varying vec3 vCliff;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 p=vCliff;
      float bed=p.y+p.x*.18-p.z*.29+.09*sin(p.x*2.+p.z*.8)+.025*sin(p.z*8.);
      float line=sin(bed*15.)+.47*sin(bed*29.+p.z*.16)+.22*sin(p.x*27.-p.z*14.);
      float crack=smoothstep(1.05,1.5,line)*(.52+.45*sin(p.x*3.+sin(p.z*4.)));
      float fleck=.5+.5*sin(p.x*43.+sin(p.z*27.)*3.)*cos(p.y*42.-p.z*19.);
      float cleft=.5+.5*sin(p.x*2.04+p.z*1.3+.71*sin(p.y*3.+p.z));
      diffuseColor.rgb*=.77+.14*fleck+.34*cleft-.27*crack;
    `,
      );
  };
  return m;
}

export function createRealm(scene, sky) {
  const root = new THREE.Group();
  root.name = 'The Aurel valley';
  scene.add(root);
  const loader = new THREE.TextureLoader();
  const textures = {};
  for (const name of ['grass', 'rock', 'path', 'wood']) {
    const tex = loader.load(new URL('./assets/realm/' + name + '.webp', import.meta.url).href);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    textures[name] = tex;
  }
  textures.shingle = shingleTexture();
  textures.naturalStone = naturalStone();
  const surface = (options = {}) =>
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91, ...options });
  const textured = (map, strength) => {
    const material = surface({ map });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        'diffuseColor.rgb *= mix(vec3(1.),vec3(.23) + texture2D(map,vMapUv).rgb*2.24,' +
          strength.toFixed(2) +
          ');',
      );
    };
    material.customProgramCacheKey = () => String(strength);
    return material;
  };
  const emberClock = { value: 0 };
  const lava = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  lava.onBeforeCompile = (shader) => {
    shader.uniforms.emberClock = emberClock;
    shader.vertexShader =
      'varying vec2 lavaPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlavaPos=position.xz;');
    shader.fragmentShader =
      'uniform float emberClock; varying vec2 lavaPos;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float currents=sin(lavaPos.x*.67+sin(lavaPos.y*1.44+emberClock*.23))+sin(lavaPos.y*2.12-lavaPos.x*.58+emberClock*.29);
      float seam=1.-smoothstep(.015,.17,abs(sin(currents*3.6+lavaPos.y*1.77)));
      diffuseColor.rgb=mix(diffuseColor.rgb*(.86+.19*sin(currents+emberClock*.56)),vec3(1.48,.63,.081),seam*.80);
    `,
      );
  };
  const materials = {
    stone: textured(textures.rock, 0.77),
    paving: textured(textures.naturalStone, 0.83),
    rock: cliffMaterial(textures.naturalStone),
    wood: textured(textures.wood, 0.81),
    paint: surface(),
    roof: textured(textures.shingle, 0.66),
    metal: surface({ metalness: 0.25, roughness: 0.52 }),
    cloth: surface({ side: THREE.DoubleSide }),
    banner: surface({ side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    pottery: surface({ roughness: 0.42 }),
    basalt: cliffMaterial(textures.naturalStone),
    lava,
    sandstone: cliffMaterial(textures.naturalStone),
  };
  const terrain = landscape(textures.grass, textures.path, textures.rock),
    water = waterSurface(textures.rock, sky);
  root.add(terrain, water);
  mountains(root, textures.naturalStone);
  const batch = masonryBatch(root, materials);
  const obstacles = [{ contains: (x, z, radius = 0) => !isWalkableGround(x, z, radius) }];
  bridge(batch, obstacles);
  oldPaving(batch);
  const wheel = village(batch, obstacles, materials, root);
  shrine(batch, obstacles);
  rootPassage(batch, obstacles);
  market(batch, obstacles);
  const sails = ranch(batch, obstacles, materials, root);
  const smoke = thermalField(batch, root);
  const bell = belfry(batch, obstacles, materials, root);
  fortress(batch, obstacles);
  crags(batch, obstacles);
  batch.finish();
  return {
    obstacles,
    update(t, dt, progress) {
      water.material.uniforms.clock.value = t;
      sails.rotation.z = t * 0.16;
      smoke(t);
      emberClock.value = t;
      materials.lava.color.setScalar(1.13 + 0.21 * sin(t * 2.43) + 0.089 * sin(t * 6.7));
      if (progress?.mill) wheel.rotation.x -= dt * 0.19;
      bell.rotation.z = progress?.finished ? sin(t * 2.65) * 0.22 : 0;
    },
    dispose() {
      const used = new Set();
      root.traverse((o) => {
        if (o.geometry && o.material) {
          o.geometry.dispose();
          used.add(o.material);
        }
      });
      Object.values(materials).forEach((m) => used.add(m));
      used.forEach((m) => m.dispose());
      Object.values(textures).forEach((t) => t.dispose());
      root.removeFromParent();
    },
  };
}
