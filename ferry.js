import * as THREE from 'three';
export function makeFerry(scene) {
  const ferry = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x65412b, roughness: 0.82 });
  const paleWood = new THREE.MeshStandardMaterial({ color: 0xaa8353, roughness: 0.82 });
  const rope = new THREE.MeshStandardMaterial({ color: 0xb19a6b, roughness: 0.94 });
  function strut(from, to, r, material) {
    const delta = to.clone().sub(from);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, delta.length(), 6), material);
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    ferry.add(mesh);
  }
  const p = (x, y, z) => new THREE.Vector3(x, y, z);
  const hull = [],
    indices = [];
  let lastGunwale = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16,
      z = (u - 0.5) * 4.8,
      edge = Math.sin(Math.PI * u),
      width = 0.08 + 0.76 * Math.pow(edge, 0.62);
    const top = 0.45 + 0.27 * (1 - edge);
    const section = [
      p(-width, top, z),
      p(-width * 0.81, 0.06, z),
      p(0, -0.22, z),
      p(width * 0.81, 0.06, z),
      p(width, top, z),
    ];
    section.forEach((v) => hull.push(v.x, v.y, v.z));
    if (i) {
      for (let j = 0; j < 4; j++) {
        const a = (i - 1) * 5 + j;
        indices.push(a, a + 5, a + 1, a + 1, a + 5, a + 6);
      }
      strut(lastGunwale[0], section[0], 0.035, paleWood);
      strut(lastGunwale[1], section[4], 0.035, paleWood);
    }
    lastGunwale = [section[0], section[4]];
    if (i % 3 === 2) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(width * 1.88, 0.065, 0.26), paleWood);
      seat.position.set(0, top - 0.1, z);
      ferry.add(seat);
    }
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(hull, 3));
  shell.setIndex(indices);
  shell.computeVertexNormals();
  wood.side = THREE.DoubleSide;
  ferry.add(new THREE.Mesh(shell, wood));
  strut(p(0, 0.07, 0.1), p(0, 3.06, 0.1), 0.052, wood);
  strut(p(-1.16, 2.9, 0.12), p(1.12, 2.9, 0.12), 0.035, paleWood);
  strut(p(0, 2.95, 0.1), p(0, 0.59, -2.1), 0.011, rope);
  strut(p(0, 2.95, 0.1), p(0, 0.59, 2.13), 0.011, rope);
  const sheet = new THREE.PlaneGeometry(1, 1, 14, 12),
    vertices = sheet.attributes.position,
    colors = [];
  for (let i = 0; i < vertices.count; i++) {
    const u = vertices.getX(i) + 0.5,
      v = vertices.getY(i) + 0.5,
      bulge = Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
    vertices.setXYZ(
      i,
      (u - 0.5) * (1.6 + 0.63 * v),
      0.94 + 1.89 * v + 0.12 * (1 - v) * Math.cos(u * Math.PI * 2),
      0.15 + 0.48 * bulge,
    );
    const seam = i % 15 === 3 || i % 15 === 10 ? 0.89 : 1;
    colors.push(seam, seam * 0.96, seam * 0.84);
  }
  sheet.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  sheet.computeVertexNormals();
  ferry.add(
    new THREE.Mesh(
      sheet,
      new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.97 }),
    ),
  );
  const scarf = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.18, 8, 1),
    new THREE.MeshStandardMaterial({ color: 0xad3426, side: THREE.DoubleSide, roughness: 0.93 }),
  );
  scarf.position.set(0.34, 3.0, 0.11);
  ferry.add(scarf);
  ferry.rotation.y = -Math.PI / 2;
  scene.add(ferry);
  return { root: ferry, scarf };
}
