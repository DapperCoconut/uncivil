// The plan of the Fort map (Fort Sumter): the fort's outline, its heights, and the lie of its island. Kept apart from
// shared/fort.js (which builds it) so the terrain and the trains can know it without importing the builders.
//
// Local coordinates, about FORT_X. The fort stands on a low island in the harbour: its gorge (the long rear wall) to
// the south, its sea face to the north with the three wooden gates in it, and the beach before that face where the
// Confederates land. The Union's golems fly in along the top of the gorge wall; the Confederate steamer runs in along
// z = FORT.steam.z, past the landing stage behind the gunboat moored off the beach.

// the fort's outer faces (the foot of the scarp), in order round the fort: the gorge A-B, the east flank B-C, the
// north-east face C-D, the sea face D-E (the gates), the north-west face E-F and the west flank F-A
export const FORT = {
  poly: [[-45, -60], [45, -60], [62, -24], [44, 12], [-44, 12], [-62, -24]],
  // each wall's thickness, outer face to inner face (the gorge is deeper: the officers' quarters stand in it)
  thick: [12, 10, 10, 10, 10, 10],
  // heights: the parade (and the first tier of casemates), the second tier's floor, the terreplein (the rampart's top,
  // where the barbette guns stand), and the parapet along its outer edge
  parade: 0, tier2: 5.4, top: 10.4, parapet: 1.3,
  // the gates in the sea face (x), and the openings' width and height
  gates: [-22, 0, 22], gateW: 4.4, gateH: 4.4,
  // the golem train's line over the gorge wall (z), and the height it flies at (its chassis just clear of the
  // terreplein); the steamer's lane off the beach
  land: { z: -55.4, y: 10.15 },
  steam: { z: 70 },
  // the gunboat moored off the beach (her centre line, half her length, half her beam, her main deck's height)
  ship: { x: 0, z: 48, half: 25, beam: 5.5, deck: 3.2 },
  // the landing stage the steamer comes alongside, between the gunboat and the lane
  stage: { x0: -24, x1: 38, z0: 53.6, z1: 67.8, y: 1.1 },
};

// how far (x, z) lies outside the fort's outer faces (negative inside): the convex outline's signed distance
export function fortOutside(x, z) {
  const P = FORT.poly;
  let d = -Infinity;
  for (let i = 0; i < P.length; i++) {
    const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length];
    const L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
    d = Math.max(d, -((x - ax) * nx + (z - az) * nz));
  }
  return d;
}

// The island's ground (local x, z): level at the parade's height inside the fort and on a narrow ledge of rip-rap
// round its walls, then falling steeply into the harbour; before the sea face, a broad beach of sand running down
// into the shallows and on out into deep water under the gunboat. The harbour bed is at `bed`.
export function fortGround(x, z, bed = -6) {
  const out = fortOutside(x, z);
  let h = out < 3 ? FORT.parade : FORT.parade - (out - 3) * 0.9;
  if (z > 0 && Math.abs(x) < 110) {
    let b = z < 27 ? 0 : z < 35 ? -(z - 27) * 0.08 : -0.64 - (z - 35) * 0.6;
    const ax = Math.abs(x);
    if (ax > 62) b -= (ax - 62) * 0.14;
    h = Math.max(h, b);
  }
  return Math.max(bed, h);
}
