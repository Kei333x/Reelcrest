/**
 * Captain Reelcrest, the cockatiel, drawn as SVG from a few numbers: the crest, the goggles, the lean
 * of the body… Plain DOM and not React, because the numbers change on every animation frame.
 */

const NS = "http://www.w3.org/2000/svg";
const CREST = "#FFDC55";
const CREST_SHADE = "#F2BE2E";
const CHEEK = "#F2641C";
const INK = "#12181F";
const WHITE = "#FBFBF6";
const FILM = "#2A1420";
const PLUMAGE = {
  body: "#FFF3CF",
  shade: "#EBD594",
  wing: "#F6DF9A",
  cover: "#FFF0BE",
  tail: "#E8C765",
  tailLight: "#F3D982",
  beak: "#D9A58C",
  beakLow: "#B77E68",
  leg: "#D99C86",
};

/** The body is smaller than the head: a big head reads as a character. */
const BODY_SCALE = 0.9;

export interface Pose {
  /** Crest: 0 = flat, 3 = upright. */
  lift: number;
  /** Length of the crest. */
  crest: number;
  /** Goggles: 0 = on the forehead, 1 = on the eyes. */
  goggles: number;
  lean: number;
  nod: number;
  /** Size of the video held in the beak, 0 = none. */
  carry: number;
  lookX: number;
  lookY: number;
  blink: number;
}

export const REST: Pose = {
  lift: 1,
  crest: 1,
  goggles: 0,
  lean: 18,
  nod: 0,
  carry: 0,
  lookX: 0,
  lookY: 0,
  blink: 0,
};

/** x, y and, with a third value, a corner instead of a smooth point. */
type Point = readonly [number, number, 1?];

const round = (v: number) => Math.round(v * 10) / 10;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Smooth curve through the points. */
export function curve(points: readonly Point[], closed = true): string {
  const n = points.length;
  const at = (i: number): Point =>
    points[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))] ?? [0, 0];
  const start = at(0);
  let d = `M${round(start[0])},${round(start[1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const before = at(i - 1);
    const from = at(i);
    const to = at(i + 1);
    const after = at(i + 2);
    const a = from[2] ? from : before;
    const b = to[2] ? to : after;
    const kFrom = from[2] ? 0.26 : 1 / 6;
    const kTo = to[2] ? 0.26 : 1 / 6;
    d += `C${round(from[0] + (to[0] - a[0]) * kFrom)},${round(from[1] + (to[1] - a[1]) * kFrom)}`;
    d += ` ${round(to[0] - (b[0] - from[0]) * kTo)},${round(to[1] - (b[1] - from[1]) * kTo)}`;
    d += ` ${round(to[0])},${round(to[1])}`;
  }
  return closed ? `${d}Z` : d;
}

interface FeatherShape {
  x: number;
  y: number;
  /** Direction at the root and at the tip, in degrees (0 = right, 90 = up). */
  from: number;
  to: number;
  length: number;
  width: number;
  curl?: number;
  peak?: number;
  base?: number;
}

/** Tapered feather. */
function feather(shape: FeatherShape): string {
  const { x, y, from, to, length, width, curl = 0, peak = 0.36, base = 0.6 } = shape;
  const steps = 32;
  const samples = 8;
  const angle = (t: number) => {
    const u = Math.max(0, (t - 0.5) / 0.5);
    return radians(from + (to - from) * Math.min(1, t * 1.5) ** 1.1 - curl * u * u * (3 - 2 * u));
  };
  const spine: [number, number][] = [[x, y]];
  let tip: [number, number] = [x, y];
  for (let i = 0; i < steps; i++) {
    const a = angle((i + 0.5) / steps);
    tip = [tip[0] + (Math.cos(a) * length) / steps, tip[1] - (Math.sin(a) * length) / steps];
    spine.push(tip);
  }
  const left: Point[] = [];
  const right: Point[] = [];
  for (let j = 0; j < samples; j++) {
    const t = j / samples;
    const [px, py] = spine[Math.round(t * steps)] ?? tip;
    const nx = -Math.sin(angle(t));
    const ny = -Math.cos(angle(t));
    const half =
      t < peak
        ? width * (base + (1 - base) * Math.sin(((t / peak) * Math.PI) / 2))
        : width * ((1 - t) / (1 - peak)) ** 0.8;
    left.push([px + nx * half, py + ny * half]);
    right.push([px - nx * half, py - ny * half]);
  }
  return curve([...left, [tip[0], tip[1], 1], ...right.reverse()]);
}

interface CrestStage {
  /** Root and tip direction of the front feather, then of the back one. */
  front: [number, number];
  back: [number, number];
  length: number;
  curl: number;
}
const FLAT: CrestStage = { front: [150, 178], back: [166, 196], length: 1.12, curl: 14 };
const CREST_STAGES: CrestStage[] = [
  FLAT,
  { front: [126, 149], back: [156, 170], length: 1, curl: 42 },
  { front: [96, 124], back: [140, 152], length: 1.06, curl: 34 },
  { front: [68, 80], back: [116, 124], length: 1.14, curl: -14 },
];
/** Root, relative length and width of each crest feather. */
const CREST_FEATHERS = [
  [58, -66, 0.54, 9.5],
  [46, -76, 0.8, 11.5],
  [32, -83, 1, 12.5],
  [15, -88, 0.94, 12],
  [-2, -91, 0.78, 11.5],
  [-18, -91, 0.56, 10],
] as const;

export function crestPaths(lift: number, size = 1): string[] {
  const i = Math.max(0, Math.min(CREST_STAGES.length - 2, Math.floor(lift)));
  const t = lift - i;
  const a = CREST_STAGES[i] ?? FLAT;
  const b = CREST_STAGES[i + 1] ?? FLAT;
  return CREST_FEATHERS.map(([x, y, length, width], k) => {
    const s = k / (CREST_FEATHERS.length - 1);
    const direction = (end: 0 | 1) =>
      mix(mix(a.front[end], b.front[end], t), mix(a.back[end], b.back[end], t), s);
    return feather({
      x,
      y: y + 12,
      from: direction(0),
      to: direction(1),
      length: 215 * size * length * mix(a.length, b.length, t),
      width,
      curl: mix(a.curl, b.curl, t) * (1 - 0.3 * s),
    });
  });
}

const HEAD = curve([
  [-20, -98],
  [38, -90],
  [78, -60],
  [96, -14],
  [92, 36],
  [66, 82],
  [10, 104],
  [-52, 94],
  [-92, 48],
  [-101, -12],
  [-78, -66],
]);
const FACE = curve([
  [-34, -95],
  [4, -99],
  [44, -88],
  [80, -58],
  [97, -12],
  [93, 38],
  [68, 80],
  [24, 100],
  [-14, 86],
  [-38, 48],
  [-44, 4],
  [-30, -46],
]);
const BEAK = curve([
  [78, -40, 1],
  [104, -26],
  [121, 4],
  [113, 52, 1],
  [99, 38],
  [76, 36, 1],
]);
const BEAK_LOW = curve([
  [72, 30, 1],
  [99, 38],
  [95, 54],
  [72, 60, 1],
]);
const BODY = curve([
  [-88, -44],
  [-104, 0],
  [-112, 60],
  [-124, 120],
  [-134, 200],
  [-124, 290],
  [-94, 368],
  [-48, 420],
  [6, 432],
  [62, 406],
  [108, 340],
  [134, 250],
  [134, 160],
  [112, 84],
  [90, 20],
  [40, -60],
  [-50, -70],
]);
const THROAT = curve([
  [-20, 98, 1],
  [26, 103],
  [62, 88],
  [94, 34, 1],
  [108, 82],
  [72, 128],
  [14, 136],
]);
const WING = curve([
  [-44, 118],
  [22, 122],
  [58, 172],
  [58, 250],
  [26, 350],
  [-26, 444],
  [-80, 520, 1],
  [-112, 440],
  [-134, 340],
  [-140, 230],
  [-112, 146],
]);
const WING_COVER = curve([
  [-44, 118],
  [24, 120],
  [62, 170],
  [62, 222],
  [40, 262, 1],
  [16, 248],
  [4, 290, 1],
  [-24, 270],
  [-38, 314, 1],
  [-64, 290],
  [-80, 330, 1],
  [-106, 296],
  [-134, 308, 1],
  [-140, 215],
  [-112, 146],
]);
const WING_BAR = curve([
  [44, 138, 1],
  [72, 186],
  [68, 256],
  [34, 350],
  [-26, 436, 1],
  [2, 344],
  [24, 270],
  [32, 206],
]);
/** Offset, direction, length, width and "dark" of the tail feathers. */
const TAIL = [
  [-18, -98, 250, 19, true],
  [10, -88, 250, 19, true],
  [-10, -95, 330, 19, false],
  [4, -91, 330, 18, true],
  [-3, -93, 400, 16, false],
] as const;
const FEET = [
  [8, 420],
  [44, 412],
] as const;

/** Film perforations: position and rotation. */
type Hole = readonly [number, number, number];
const SCARF_END_HOLES: Hole[] = [
  [-124, 104, 0],
  [-164, 114, -26],
  [-200, 136, -30],
  [-238, 146, 2],
  [-274, 138, 14],
];
const SCARF_HOLES: Hole[] = [
  [-86, 100, 32],
  [-52, 120, 22],
  [-14, 131, 8],
  [26, 128, -10],
  [64, 110, -26],
  [96, 84, -38],
];

function element(
  tag: string,
  attributes: Record<string, string | number>,
  parent: Element,
): SVGElement {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  parent.append(node);
  return node;
}

const group = (parent: Element) => element("g", {}, parent);
const path = (
  parent: Element,
  d: string,
  fill: string,
  more: Record<string, string | number> = {},
) => element("path", { d, fill, ...more }, parent);
const line = (parent: Element, d: string, stroke: string, width: number, opacity = 1) =>
  element(
    "path",
    {
      d,
      fill: "none",
      stroke,
      "stroke-width": width,
      "stroke-opacity": opacity,
      "stroke-linecap": "round",
    },
    parent,
  );

function perforate(parent: Element, holes: readonly Hole[]) {
  for (const [x, y, turn] of holes) {
    element(
      "rect",
      {
        x: x - 8,
        y: y - 7,
        width: 16,
        height: 14,
        rx: 3,
        fill: CREST,
        transform: `rotate(${turn} ${x} ${y})`,
      },
      parent,
    );
  }
}

function drawBody(trunk: Element): SVGElement[] {
  const tail = group(trunk);
  for (const [dx, angle, length, width, dark] of TAIL) {
    const d = feather({
      x: -46 + dx,
      y: 372,
      from: angle,
      to: angle,
      length,
      width,
      peak: 0.35,
      base: 0.9,
    });
    path(tail, d, dark ? PLUMAGE.tail : PLUMAGE.tailLight);
  }
  path(trunk, BODY, PLUMAGE.body);
  path(trunk, THROAT, PLUMAGE.shade, { "fill-opacity": 0.6 });
  const feet = FEET.map(() => {
    const foot = group(trunk);
    for (const dx of [-17, 17, 0]) {
      const toe = curve([
        [dx - 10, -10],
        [dx, -18],
        [dx + 10, -10],
        [dx + 9, 20],
        [dx, 32],
        [dx - 9, 20],
      ]);
      path(foot, toe, PLUMAGE.leg);
    }
    return foot;
  });
  for (const [x, angle, length] of [
    [-66, -96, 250],
    [-46, -99, 215],
  ] as const) {
    const d = feather({
      x,
      y: 372,
      from: angle,
      to: angle,
      length,
      width: 20,
      peak: 0.4,
      base: 0.9,
    });
    path(trunk, d, PLUMAGE.tail);
  }
  path(trunk, WING, PLUMAGE.wing);
  path(trunk, WING_COVER, PLUMAGE.cover, { stroke: PLUMAGE.cover, "stroke-width": 4 });
  path(trunk, WING_BAR, WHITE);
  return feet;
}

/** The scarf is a strip of film; its loose end flaps while something downloads (see `index.css`). */
function drawScarf(trunk: Element) {
  const end = element("g", { class: "captain-scarf" }, trunk);
  path(
    end,
    "M-84,92Q-150,66 -196,104Q-232,132 -286,112L-296,158Q-232,184 -178,150Q-140,122 -80,144Z",
    FILM,
  );
  perforate(end, SCARF_END_HOLES);
  path(trunk, "M-108,64Q-10,148 104,52L118,98Q0,196 -122,116Z", "#3B1D2D");
  perforate(trunk, SCARF_HOLES);
}

/** A finished video, held in the beak: a frame of film with a glider at sunset. */
function drawCarried(head: Element): SVGElement {
  const carried = group(head);
  element("rect", { x: -16, y: -12, width: 176, height: 112, rx: 10, fill: FILM }, carried);
  const picture = element(
    "svg",
    { x: -4, y: 7, width: 152, height: 74, viewBox: "0 8 160 78", preserveAspectRatio: "none" },
    carried,
  );
  path(picture, "M0 0h160v90H0z", "#F5D9A8");
  element("circle", { cx: 118, cy: 34, r: 15, fill: "#FFF6DC" }, picture);
  path(picture, "M0 62l40-20 34 16 40-22 46 24v30H0z", "#D88A6A");
  path(picture, "M0 76l50-16 40 12 70-14v32H0z", "#8C4A4F");
  path(picture, "M20 36l60-6 24-14 4 1-14 14 12 3-1 3-24 0-58 2z", "#2B3B52");
  for (let i = 0; i < 8; i++) {
    for (const y of [-7, 86]) {
      element("rect", { x: -6 + i * 20.5, y, width: 11, height: 9, rx: 2, fill: CREST }, carried);
    }
  }
  return carried;
}

function drawGoggles(head: Element): SVGElement {
  const goggles = group(head);
  path(goggles, "M20,-34Q-40,-50 -100,-38Q-106,-24 -101,-10Q-40,-22 20,-8Z", "#7A3B22");
  const glass = { fill: "#BFE6EA", stroke: FILM };
  element("ellipse", { cx: 92, cy: -25, rx: 10, ry: 25, "stroke-width": 9, ...glass }, goggles);
  element(
    "circle",
    { cx: 43, cy: -20, r: 28, "fill-opacity": 0.42, "stroke-width": 11, ...glass },
    goggles,
  );
  element(
    "circle",
    { cx: 43, cy: -20, r: 34.5, fill: "none", stroke: CREST_SHADE, "stroke-width": 4 },
    goggles,
  );
  line(goggles, "M25,-27Q30,-40 44,-40", WHITE, 7);
  return goggles;
}

export interface Bird {
  /** Pose currently drawn. */
  pose: Pose;
  draw: (pose: Pose) => void;
}

/** Draws the Captain inside `svg` (`CAPTAIN_VIEW_BOX`); the returned `draw` changes the pose. */
export function buildCaptain(svg: SVGSVGElement, initial: Pose = REST): Bird {
  const root = group(svg);
  const trunk = group(root);
  const feet = drawBody(trunk);
  drawScarf(trunk);

  const head = group(root);
  const crest = group(head);
  const feathers: SVGElement[] = [];
  // Back to front: the odd ones, darker, stay behind.
  for (const i of [5, 3, 1, 4, 2, 0]) feathers[i] = path(crest, "", i % 2 ? CREST_SHADE : CREST);
  path(head, BEAK_LOW, PLUMAGE.beakLow);
  const carried = drawCarried(head);
  path(head, BEAK, PLUMAGE.beak);
  line(head, "M97,-17Q108,-10 111,5", WHITE, 5, 0.4);
  path(head, HEAD, PLUMAGE.body);
  path(head, FACE, CREST);
  element("circle", { cx: -2, cy: 32, r: 30, fill: CHEEK }, head);

  const eye = element("g", { transform: "translate(43 -20)" }, head);
  const ball = group(eye);
  element("circle", { r: 18.5, fill: INK }, ball);
  const glint = element("circle", { r: 5.4, fill: WHITE }, ball);
  const lid = line(eye, "M-17,-1Q0,13 17,-1", INK, 6.5);
  const goggles = drawGoggles(head);

  const bird: Bird = {
    pose: initial,
    draw(pose) {
      bird.pose = pose;
      crestPaths(pose.lift, pose.crest).forEach((d, i) => feathers[i]?.setAttribute("d", d));
      trunk.setAttribute("transform", `rotate(${round(pose.lean)}) scale(${BODY_SCALE})`);
      feet.forEach((foot, i) => {
        const [x, y] = FEET[i] ?? [0, 0];
        foot.setAttribute("transform", `translate(${x} ${y}) rotate(${round(-pose.lean)})`);
      });
      head.setAttribute("transform", `rotate(${round(pose.nod)})`);
      const closed = pose.blink > 0.5;
      ball.setAttribute(
        "transform",
        `translate(${round(pose.lookX * 4)} ${round(pose.lookY * 3)})`,
      );
      ball.setAttribute("opacity", closed ? "0" : "1");
      lid.setAttribute("opacity", closed ? "1" : "0");
      glint.setAttribute("cx", String(round(5.5 + pose.lookX * 3)));
      glint.setAttribute("cy", String(round(-6 + pose.lookY * 3)));
      goggles.setAttribute("transform", `rotate(${round(-33 * (1 - pose.goggles))} -100 -20)`);
      const size = Math.max(0, Math.min(1.15, pose.carry));
      carried.setAttribute(
        "transform",
        `translate(98 34) rotate(7) scale(${(size * 1.2).toFixed(3)})`,
      );
      carried.setAttribute("opacity", size < 0.04 ? "0" : "1");
    },
  };
  bird.draw(initial);
  return bird;
}

export const CAPTAIN_VIEW_BOX = "-330 -330 640 890";
