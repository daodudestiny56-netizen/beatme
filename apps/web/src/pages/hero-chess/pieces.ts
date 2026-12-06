/**
 * Staunton-style chess pieces, turned on a lathe from 2D profiles (the knight's head is an
 * extruded silhouette). One square is 1 unit; pieces stand on y = 0.
 */
import * as THREE from "three";

export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";

type Point = [number, number];

/** Points along a circular arc, for the round heads and collars of the profiles. */
function arc(cx: number, cy: number, r: number, from: number, to: number, steps = 10): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps;
    return [Math.max(0, cx + r * Math.cos(a)), cy + r * Math.sin(a)] as Point;
  });
}

/** The base every piece shares: a wide foot with two rings. */
function base(radius: number): Point[] {
  return [
    [0, 0],
    [radius, 0],
    [radius, 0.05],
    [radius - 0.03, 0.08],
    [radius - 0.02, 0.1],
    [radius - 0.07, 0.13],
    [radius - 0.06, 0.16],
    [radius - 0.12, 0.19],
  ];
}

const PROFILES: Record<Exclude<PieceType, "n">, Point[]> = {
  p: [
    ...base(0.3),
    [0.14, 0.3],
    [0.11, 0.42],
    [0.17, 0.45],
    [0.17, 0.48],
    [0.1, 0.5],
    ...arc(0, 0.62, 0.13, -Math.PI / 2 + 0.6, Math.PI / 2),
  ],
  r: [
    ...base(0.34),
    [0.2, 0.32],
    [0.19, 0.58],
    [0.25, 0.62],
    [0.25, 0.8],
    [0.19, 0.8],
    [0.19, 0.74],
    [0, 0.74],
  ],
  b: [
    ...base(0.32),
    [0.15, 0.34],
    [0.1, 0.6],
    [0.18, 0.64],
    [0.18, 0.67],
    [0.1, 0.7],
    ...arc(0, 0.86, 0.15, -Math.PI / 2 + 0.4, Math.PI / 2 - 0.25),
    ...arc(0, 1.06, 0.05, -Math.PI / 2, Math.PI / 2, 6),
  ],
  q: [
    ...base(0.35),
    [0.17, 0.36],
    [0.11, 0.76],
    [0.21, 0.8],
    [0.21, 0.84],
    [0.12, 0.87],
    [0.15, 0.98],
    [0.22, 1.08],
    [0.16, 1.08],
    [0.08, 1.04],
    ...arc(0, 1.12, 0.07, -Math.PI / 2, Math.PI / 2, 8),
  ],
  k: [
    ...base(0.36),
    [0.18, 0.38],
    [0.12, 0.84],
    [0.22, 0.88],
    [0.22, 0.92],
    [0.13, 0.95],
    [0.18, 1.1],
    [0.14, 1.14],
    [0, 1.14],
  ],
};

function lathe(points: Point[]): THREE.BufferGeometry {
  const geometry = new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    64,
  );
  geometry.computeVertexNormals();
  return geometry;
}

function knightHead(): THREE.BufferGeometry {
  // Side silhouette of a horse's head, facing +x.
  const outline: Point[] = [
    [-0.22, 0],
    [0.22, 0],
    [0.2, 0.1],
    [0.1, 0.24],
    [0.14, 0.3],
    [0.3, 0.38],
    [0.36, 0.45],
    [0.35, 0.53],
    [0.27, 0.58],
    [0.12, 0.62],
    [0.1, 0.72],
    [0.04, 0.78],
    [-0.02, 0.7],
    [-0.1, 0.68],
    [-0.2, 0.58],
    [-0.26, 0.42],
    [-0.27, 0.24],
    [-0.24, 0.1],
  ];
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 6,
    curveSegments: 10,
  });
  geometry.translate(0, 0, -0.1);
  geometry.computeVertexNormals();
  return geometry;
}

interface PieceParts {
  geometry: THREE.BufferGeometry;
  /** Extra parts: the knight's head, the king's cross. y offset applied. */
  extras: { geometry: THREE.BufferGeometry; y: number }[];
}

let cache: Record<PieceType, PieceParts> | null = null;

function parts(): Record<PieceType, PieceParts> {
  if (cache) return cache;
  const crossBar = new THREE.BoxGeometry(0.22, 0.06, 0.07);
  const crossPost = new THREE.BoxGeometry(0.06, 0.24, 0.07);
  cache = {
    p: { geometry: lathe(PROFILES.p), extras: [] },
    r: { geometry: lathe(PROFILES.r), extras: [] },
    b: { geometry: lathe(PROFILES.b), extras: [] },
    q: { geometry: lathe(PROFILES.q), extras: [] },
    k: {
      geometry: lathe(PROFILES.k),
      extras: [
        { geometry: crossPost, y: 1.24 },
        { geometry: crossBar, y: 1.27 },
      ],
    },
    n: {
      geometry: lathe([...base(0.33), [0.21, 0.28], [0.2, 0.32], [0, 0.32]]),
      extras: [{ geometry: knightHead(), y: 0.28 }],
    },
  };
  return cache;
}

/** Polished ivory and ebony, like a tournament set. */
export const MATERIALS = {
  w: new THREE.MeshPhysicalMaterial({
    color: 0xe2d7c3,
    roughness: 0.4,
    clearcoat: 0.8,
    clearcoatRoughness: 0.14,
  }),
  b: new THREE.MeshPhysicalMaterial({
    color: 0x1a1512,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  }),
};

/** A piece as a group: shadows on, knights turned to face the other side. */
export function makePiece(type: PieceType, color: "w" | "b"): THREE.Group {
  const group = new THREE.Group();
  const { geometry, extras } = parts()[type];
  const material = MATERIALS[color];
  const body = new THREE.Mesh(geometry, material);
  group.add(body);
  for (const extra of extras) {
    const mesh = new THREE.Mesh(extra.geometry, material);
    mesh.position.y = extra.y;
    group.add(mesh);
  }
  // White plays up the board (towards -z), black down it. The knight's head faces +x.
  if (type === "n") group.rotation.y = color === "w" ? Math.PI / 2 : -Math.PI / 2;
  group.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  return group;
}
