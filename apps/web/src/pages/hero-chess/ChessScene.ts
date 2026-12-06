/**
 * The landing page's 3D chessboard. With nobody touching it, it plays a real game against itself
 * (legal moves from chess.js, a short lookahead so the play looks sensible). Tap or click a piece
 * to take over that side: its legal moves light up, and the board answers for the other side.
 * Leave it alone for a while and it goes back to playing itself. Dragging sideways turns the board.
 */
import { Chess, type Move, type Square } from "chess.js";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import { makePiece, type PieceType } from "./pieces.js";
import { contactShadowTexture, woodTexture } from "./textures.js";

export interface SceneStatus {
  mode: "auto" | "player";
  /** The side the visitor plays, in player mode. */
  side: "w" | "b" | null;
  turn: "w" | "b";
  check: boolean;
  /** Set when the game is over: "Checkmate. White wins", "Stalemate"... */
  result: string | null;
}

const FILES = "abcdefgh";
const MINT = 0x18efb1;
const VALUE: Record<PieceType, number> = { p: 1, n: 3, b: 3.2, r: 5, q: 9, k: 0 };

const AUTO_DELAY_MS = 1_300;
const REPLY_DELAY_MS = 650;
const HAND_BACK_MS = 10_000;
const RESTART_MS = 3_500;
const MAX_PLIES = 160;

/** Shared geometry and materials for the square highlights. */
const MARK = {
  plane: new THREE.PlaneGeometry(0.96, 0.96),
  selected: new THREE.RingGeometry(0.4, 0.47, 48),
  capture: new THREE.RingGeometry(0.34, 0.44, 48),
  dot: new THREE.CircleGeometry(0.13, 32),
  glow: new THREE.MeshBasicMaterial({ color: MINT, transparent: true, opacity: 0.28 }),
  solid: new THREE.MeshBasicMaterial({ color: MINT }),
  target: new THREE.MeshBasicMaterial({ color: MINT, transparent: true, opacity: 0.85 }),
};

// The camera orbits the board: theta turns around it, phi tilts from overhead (0) to the side.
const BASE_PHI = Math.atan2(12.6, 13.6);
/** The board with its pieces fits in a sphere about this big, from any angle. */
const BOARD_SPHERE = 5.7;
const PHI_MIN = 0.12;
const PHI_MAX = 1.32;
const IDLE_MS = 8_000;
/** One full turn of the board when nobody is touching it. */
const SPIN_MS = 60_000;

const squareAt = (file: number, rank: number) => `${FILES[file]}${rank + 1}` as Square;
const coords = (square: Square) => ({
  file: FILES.indexOf(square[0]!),
  rank: Number(square[1]) - 1,
});
const position = (square: Square, y = 0.1) => {
  const { file, rank } = coords(square);
  return new THREE.Vector3(file - 3.5, y, 3.5 - rank);
};

interface Tween {
  object: THREE.Object3D;
  from: THREE.Vector3;
  to: THREE.Vector3;
  start: number;
  duration: number;
  lift: number;
  fade?: boolean;
  done?: () => void;
}

/** Picks a move for the side to play: material and checks two plies deep, with some variety. */
function chooseMove(chess: Chess): Move | null {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;
  let best: Move = moves[0]!;
  let bestScore = -Infinity;
  for (const move of moves) {
    let score = move.captured ? VALUE[move.captured] : 0;
    if (move.promotion) score += 8;
    chess.move(move);
    if (chess.isCheckmate()) score += 1_000;
    else if (chess.isDraw()) score -= 2;
    else {
      if (chess.inCheck()) score += 0.4;
      // The opponent's best capture in reply.
      let worst = 0;
      for (const reply of chess.moves({ verbose: true })) {
        if (reply.captured) worst = Math.max(worst, VALUE[reply.captured]);
      }
      score -= worst * 0.9;
      // Develop pieces and take the centre early on.
      const { file, rank } = coords(move.to);
      score += (3.5 - Math.abs(3.5 - file)) * 0.04 + (3.5 - Math.abs(3.5 - rank)) * 0.04;
    }
    chess.undo();
    score += Math.random() * 0.6;
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}

export class ChessScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  private readonly table = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly chess = new Chess();
  private readonly pieces = new Map<Square, THREE.Group>();
  private readonly squares: THREE.Mesh[] = [];
  private readonly markers = new THREE.Group();
  private readonly lastMove = new THREE.Group();
  private readonly tweens: Tween[] = [];
  private readonly observer: ResizeObserver;

  private mode: SceneStatus["mode"] = "auto";
  private side: "w" | "b" | null = null;
  private selected: Square | null = null;
  private hovered: THREE.Group | null = null;
  private busy = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private lastTouch = 0;
  private readonly orbit = { theta: 0, phi: BASE_PHI };
  private readonly aim = { theta: 0, phi: BASE_PHI };
  private radius = 20;
  private drag: { x: number; y: number; theta: number; phi: number; moved: boolean } | null = null;
  private running = false;
  private frame = 0;
  private lastFrame = 0;
  private disposed = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly onStatus: (status: SceneStatus) => void,
    private readonly reducedMotion = false,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const canvas = this.renderer.domElement;
    // Dragging turns the board in any direction, so the board keeps touches to itself.
    canvas.style.touchAction = "none";
    canvas.setAttribute("aria-label", "A 3D chessboard. Select a piece to move it.");
    host.appendChild(canvas);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.buildLights();
    this.buildBoard();
    this.scene.add(this.table);
    this.table.add(this.markers, this.lastMove);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointercancel", this.onPointerCancel);
    canvas.addEventListener("pointerleave", this.onPointerLeave);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();

    this.setUpPieces(true);
    this.emit();
    this.schedule(AUTO_DELAY_MS);
  }

  // -------------------------------------------------------------------------------------------
  // Building the scene
  // -------------------------------------------------------------------------------------------

  private buildLights() {
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x0b0b0d, 0.35));
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(-5, 12, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -6.5;
    key.shadow.camera.right = 6.5;
    key.shadow.camera.top = 6.5;
    key.shadow.camera.bottom = -6.5;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    this.scene.add(key);
    // A cool mint rim from behind, so the black pieces separate from the dark page.
    const rim = new THREE.DirectionalLight(MINT, 1.1);
    rim.position.set(4, 5, -9);
    this.scene.add(rim);
  }

  /**
   * A real wooden board standing on its own: maple and walnut squares, each cut from a different
   * part of the grain, varnished, on a solid walnut base with rounded edges, and a soft shadow
   * beneath it. No frame, no table.
   */
  private buildBoard() {
    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const maple = woodTexture("#dcb68b", "#a9784c", "#f0d3a8", 7, anisotropy);
    const walnut = woodTexture("#8b5a36", "#4e2e17", "#a8774f", 11, anisotropy);
    const base = woodTexture("#5c3a22", "#2f1c0e", "#7a5234", 23, anisotropy);
    const random = (() => {
      let seed = 42;
      return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    })();

    const slab = new THREE.Mesh(
      new RoundedBoxGeometry(8.24, 0.36, 8.24, 4, 0.06),
      new THREE.MeshPhysicalMaterial({
        map: base,
        roughness: 0.5,
        clearcoat: 0.6,
        clearcoatRoughness: 0.35,
      }),
    );
    slab.position.y = -0.18;
    slab.castShadow = true;
    slab.receiveShadow = true;
    this.table.add(slab);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 13),
      new THREE.MeshBasicMaterial({
        map: contactShadowTexture(),
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.4;
    this.table.add(shadow);

    const geometry = new THREE.BoxGeometry(1, 0.1, 1);
    for (let rank = 0; rank < 8; rank++) {
      for (let file = 0; file < 8; file++) {
        const square = squareAt(file, rank);
        const isDark = (file + rank) % 2 === 0;
        const map = (isDark ? walnut : maple).clone();
        map.repeat.set(0.3, 0.3);
        map.offset.set(random(), random());
        const mesh = new THREE.Mesh(
          geometry,
          new THREE.MeshPhysicalMaterial({
            map,
            roughness: isDark ? 0.42 : 0.48,
            clearcoat: 0.7,
            clearcoatRoughness: 0.22,
          }),
        );
        mesh.position.copy(position(square, 0.05));
        mesh.receiveShadow = true;
        mesh.userData.square = square;
        this.squares.push(mesh);
        this.table.add(mesh);
      }
    }
  }

  /** Puts every piece on its square for the current position. `drop` animates them in. */
  private setUpPieces(drop: boolean) {
    for (const piece of this.pieces.values()) this.table.remove(piece);
    this.pieces.clear();
    const now = performance.now();
    let i = 0;
    for (const row of this.chess.board()) {
      for (const cell of row) {
        if (!cell) continue;
        const piece = makePiece(cell.type, cell.color);
        piece.userData.square = cell.square;
        const to = position(cell.square);
        piece.position.copy(to);
        this.table.add(piece);
        this.pieces.set(cell.square, piece);
        if (drop && !this.reducedMotion) {
          piece.position.y = 3;
          this.tweens.push({
            object: piece,
            from: piece.position.clone(),
            to,
            start: now + i * 28,
            duration: 520,
            lift: 0,
          });
        }
        i++;
      }
    }
  }

  // -------------------------------------------------------------------------------------------
  // Play
  // -------------------------------------------------------------------------------------------

  private schedule(ms: number) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.tick(), ms);
  }

  /** The board's own move, when it is the board's turn. */
  private tick() {
    this.timer = null;
    if (this.disposed) return;
    if (this.mode === "player" && Date.now() - this.lastTouch > HAND_BACK_MS) {
      this.mode = "auto";
      this.side = null;
      this.clearSelection();
      this.emit();
    }
    if (this.busy || !this.running) return this.schedule(400);
    if (this.mode === "player" && this.chess.turn() === this.side) return this.schedule(1_000);
    if (this.chess.isGameOver() || this.chess.history().length >= MAX_PLIES) return this.restart();
    const move = chooseMove(this.chess);
    if (move) this.play(move);
  }

  private restart() {
    this.clearSelection();
    this.lastMove.clear();
    this.chess.reset();
    this.mode = "auto";
    this.side = null;
    this.setUpPieces(true);
    this.emit();
    this.schedule(AUTO_DELAY_MS + 600);
  }

  private play(move: Move) {
    // Promotions are always to a queen.
    const made = this.chess.move(
      move.promotion
        ? { from: move.from, to: move.to, promotion: "q" }
        : { from: move.from, to: move.to },
    );
    this.busy = true;
    this.clearSelection();
    this.markLastMove(made.from, made.to);

    // Captured piece: on the target square, or behind it for en passant.
    const capturedOn = made.isEnPassant() ? (`${made.to[0]}${made.from[1]}` as Square) : made.to;
    const captured = made.captured ? this.pieces.get(capturedOn) : undefined;
    if (captured) {
      this.pieces.delete(capturedOn);
      this.tweens.push({
        object: captured,
        from: captured.position.clone(),
        to: captured.position.clone().add(new THREE.Vector3(0, -0.4, 0)),
        start: performance.now() + 260,
        duration: 320,
        lift: 0,
        fade: true,
        done: () => this.table.remove(captured),
      });
    }

    const piece = this.pieces.get(made.from)!;
    this.pieces.delete(made.from);
    this.pieces.set(made.to, piece);
    piece.userData.square = made.to;
    const lift = made.piece === "n" ? 1 : 0.35;
    this.tweens.push({
      object: piece,
      from: piece.position.clone(),
      to: position(made.to),
      start: performance.now(),
      duration: this.reducedMotion ? 1 : 520,
      lift,
      done: () => {
        if (made.promotion) {
          this.table.remove(piece);
          const queen = makePiece("q", made.color);
          queen.position.copy(position(made.to));
          queen.userData.square = made.to;
          this.table.add(queen);
          this.pieces.set(made.to, queen);
        }
        this.busy = false;
        this.emit();
        const over = this.chess.isGameOver() || this.chess.history().length >= MAX_PLIES;
        if (over) this.schedule(RESTART_MS);
        else if (this.mode === "auto") this.schedule(AUTO_DELAY_MS);
        else if (this.chess.turn() !== this.side) this.schedule(REPLY_DELAY_MS);
        else this.schedule(HAND_BACK_MS);
      },
    });

    // Castling moves the rook too.
    if (made.isKingsideCastle() || made.isQueensideCastle()) {
      const rank = made.from[1]!;
      const [rookFrom, rookTo] = made.isKingsideCastle()
        ? ([`h${rank}`, `f${rank}`] as Square[])
        : ([`a${rank}`, `d${rank}`] as Square[]);
      const rook = this.pieces.get(rookFrom!)!;
      this.pieces.delete(rookFrom!);
      this.pieces.set(rookTo!, rook);
      rook.userData.square = rookTo;
      this.tweens.push({
        object: rook,
        from: rook.position.clone(),
        to: position(rookTo!),
        start: performance.now() + 180,
        duration: 480,
        lift: 0.5,
      });
    }
  }

  private markLastMove(from: Square, to: Square) {
    this.lastMove.clear();
    for (const square of [from, to]) {
      const glow = new THREE.Mesh(MARK.plane, MARK.glow);
      glow.rotation.x = -Math.PI / 2;
      glow.position.copy(position(square, 0.102));
      this.lastMove.add(glow);
    }
  }

  private clearSelection() {
    this.selected = null;
    this.markers.clear();
  }

  private select(square: Square) {
    this.clearSelection();
    this.selected = square;
    const ring = new THREE.Mesh(MARK.selected, MARK.solid);
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(position(square, 0.104));
    this.markers.add(ring);
    for (const move of this.chess.moves({ square, verbose: true })) {
      const target = new THREE.Mesh(move.captured ? MARK.capture : MARK.dot, MARK.target);
      target.rotation.x = -Math.PI / 2;
      target.position.copy(position(move.to, 0.106));
      target.userData.square = move.to;
      this.markers.add(target);
    }
  }

  // -------------------------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------------------------

  /** The square under the pointer, if any (pieces count as their square). */
  private pick(event: PointerEvent): { square: Square; piece: THREE.Group | null } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(pointer, this.camera);
    const targets = [...this.pieces.values(), ...this.squares];
    for (const hit of this.raycaster.intersectObjects(targets, true)) {
      let object: THREE.Object3D | null = hit.object;
      while (object && !object.userData.square) object = object.parent;
      if (!object) continue;
      const square = object.userData.square as Square;
      return { square, piece: this.pieces.get(square) ?? null };
    }
    return null;
  }

  /** Can the visitor move the piece on this square right now? */
  private movable(square: Square) {
    const piece = this.chess.get(square);
    if (!piece || this.busy || this.chess.isGameOver()) return false;
    if (piece.color !== this.chess.turn()) return false;
    if (this.mode === "player" && piece.color !== this.side) return false;
    return this.chess.moves({ square }).length > 0;
  }

  private onPointerDown = (event: PointerEvent) => {
    this.renderer.domElement.setPointerCapture(event.pointerId);
    this.drag = {
      x: event.clientX,
      y: event.clientY,
      theta: this.aim.theta,
      phi: this.aim.phi,
      moved: false,
    };
  };

  private onPointerMove = (event: PointerEvent) => {
    if (this.drag) {
      const dx = event.clientX - this.drag.x;
      const dy = event.clientY - this.drag.y;
      if (Math.hypot(dx, dy) > 6) this.drag.moved = true;
      if (this.drag.moved) {
        const { clientWidth: width, clientHeight: height } = this.renderer.domElement;
        // A full drag across the board is one full turn; up and down tilts it.
        this.aim.theta = this.drag.theta - (dx / (width || 1)) * Math.PI * 2;
        this.aim.phi = THREE.MathUtils.clamp(
          this.drag.phi - (dy / (height || 1)) * 2.4,
          PHI_MIN,
          PHI_MAX,
        );
        this.lastTouch = Date.now();
        this.renderer.domElement.style.cursor = "grabbing";
      }
      return;
    }
    if (event.pointerType !== "mouse") return;
    const hit = this.pick(event);
    const piece = hit?.piece && this.movable(hit.square) ? hit.piece : null;
    this.renderer.domElement.style.cursor =
      piece || (hit && this.selected && this.isTarget(hit.square)) ? "pointer" : "grab";
    this.hovered = piece;
  };

  private onPointerUp = (event: PointerEvent) => {
    const drag = this.drag;
    this.drag = null;
    if (drag?.moved) return;
    const hit = this.pick(event);
    if (!hit) return this.clearSelection();
    this.lastTouch = Date.now();
    if (this.selected && this.isTarget(hit.square)) {
      const move = this.chess
        .moves({ square: this.selected, verbose: true })
        .find((m) => m.to === hit.square);
      if (move) {
        this.mode = "player";
        this.side = move.color;
        if (this.timer) clearTimeout(this.timer);
        this.play(move);
      }
      return;
    }
    if (this.movable(hit.square) && hit.square !== this.selected) {
      if (this.mode === "auto") {
        // Taking over: the board stops playing that side.
        this.mode = "player";
        this.side = this.chess.turn();
        this.emit();
      }
      this.select(hit.square);
    } else {
      this.clearSelection();
    }
  };

  private onPointerCancel = () => {
    this.drag = null;
  };

  private onPointerLeave = () => {
    this.hovered = null;
  };

  private isTarget(square: Square) {
    return (
      this.selected !== null &&
      this.chess.moves({ square: this.selected, verbose: true }).some((m) => m.to === square)
    );
  }

  // -------------------------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------------------------

  private emit() {
    const chess = this.chess;
    let result: string | null = null;
    if (chess.isCheckmate()) result = `Checkmate. ${chess.turn() === "w" ? "Black" : "White"} wins`;
    else if (chess.isStalemate()) result = "Stalemate";
    else if (chess.isDraw()) result = "Draw";
    else if (chess.history().length >= MAX_PLIES) result = "Draw";
    this.onStatus({
      mode: this.mode,
      side: this.side,
      turn: chess.turn(),
      check: chess.inCheck(),
      result,
    });
  }

  private resize() {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (!width || !height) return;
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.camera.aspect = width / height;
    // Just far enough back that the whole board fits from every angle (the narrower field of
    // view decides), so a turning, tilting board is never cut off.
    const halfFov = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const fit = Math.min(
      Math.sin(halfFov),
      Math.sin(Math.atan(Math.tan(halfFov) * this.camera.aspect)),
    );
    this.radius = BOARD_SPHERE / fit;
    this.camera.updateProjectionMatrix();
  }

  /** Starts or pauses rendering (off-screen or hidden tabs cost nothing). */
  setRunning(running: boolean) {
    if (running === this.running || this.disposed) return;
    this.running = running;
    if (running) this.frame = requestAnimationFrame(this.render);
    else cancelAnimationFrame(this.frame);
  }

  private render = (now: number) => {
    if (!this.running) return;
    this.frame = requestAnimationFrame(this.render);

    // Tweens: moves arc up and over; captures sink and fade.
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tween = this.tweens[i]!;
      const t = Math.min(Math.max((now - tween.start) / tween.duration, 0), 1);
      if (now < tween.start) continue;
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      tween.object.position.lerpVectors(tween.from, tween.to, e);
      tween.object.position.y += Math.sin(Math.PI * t) * tween.lift;
      if (tween.fade) tween.object.scale.setScalar(1 - e * 0.9);
      if (t >= 1) {
        this.tweens.splice(i, 1);
        tween.done?.();
      }
    }

    // A movable piece under the mouse rises a little.
    for (const piece of this.pieces.values()) {
      const square = piece.userData.square as Square;
      const resting = position(square).y;
      const lifted = piece === this.hovered || square === this.selected ? resting + 0.18 : resting;
      if (!this.tweens.some((tw) => tw.object === piece)) {
        piece.position.y += (lifted - piece.position.y) * 0.18;
      }
    }

    // Left alone, the board turns slowly all the way round, and tilts back to the home angle.
    const dt = Math.min(now - (this.lastFrame || now), 100);
    this.lastFrame = now;
    const idle = !this.drag && Date.now() - this.lastTouch > IDLE_MS;
    if (idle) {
      if (!this.reducedMotion) this.aim.theta += (dt / SPIN_MS) * Math.PI * 2;
      this.aim.phi = BASE_PHI;
    }
    const ease = idle ? 0.04 : 0.14;
    this.orbit.theta += (this.aim.theta - this.orbit.theta) * ease;
    this.orbit.phi += (this.aim.phi - this.orbit.phi) * ease;
    const { theta, phi } = this.orbit;
    this.camera.position.set(
      this.radius * Math.sin(phi) * Math.sin(theta),
      this.radius * Math.cos(phi),
      this.radius * Math.sin(phi) * Math.cos(theta),
    );
    this.camera.lookAt(0, 0, 0);

    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    this.setRunning(false);
    if (this.timer) clearTimeout(this.timer);
    this.observer.disconnect();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("pointerdown", this.onPointerDown);
    canvas.removeEventListener("pointermove", this.onPointerMove);
    canvas.removeEventListener("pointerup", this.onPointerUp);
    canvas.removeEventListener("pointercancel", this.onPointerCancel);
    canvas.removeEventListener("pointerleave", this.onPointerLeave);
    this.scene.environment?.dispose();
    this.renderer.dispose();
    canvas.remove();
  }
}
