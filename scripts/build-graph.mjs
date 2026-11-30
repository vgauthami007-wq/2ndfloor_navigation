import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const floorId = "SECOND_FLOOR";

const junctions = [
  ["J01", "West spine south", 446, 960],
  ["J02", "West spine lower", 446, 716],
  ["J03", "West spine middle", 446, 545],
  ["J04", "West spine north", 446, 340],
  ["J05", "West north cross", 340, 340],
  ["J06", "West upper junction", 340, 545],
  ["J07", "West lower junction", 340, 716],
  ["J08", "West south junction", 340, 960],
  ["J09", "East spine south", 536, 960],
  ["J10", "East spine lower", 536, 716],
  ["J11", "East spine middle", 536, 545],
  ["J12", "East spine north", 536, 340],
  ["J13", "East north cross", 640, 340],
  ["J14", "East upper junction", 640, 545],
  ["J15", "East lower junction", 640, 716],
  ["J16", "East south junction", 640, 960],
  ["J17", "West wing end", 250, 545],
  ["J18", "East wing end", 723, 545],
  ["J19", "West lab wing end", 250, 340],
  ["J20", "East lab wing end", 723, 340],
  ["J21", "West N204 upper passage", 340, 684],
  ["J22", "West N204 lower passage", 340, 730],
];

const rooms = [
  ["R01", "N-211A Electronics lab", "J04", 24, 446, 219],
  ["R02", "N-211A ECE/EEE/Physics labs", "J04", 13, 446, 273],
  ["R03", "N-211A Power Systems Lab", "J04", 3, 446, 324],
  ["R04", "N-210 Dept. of Electronics & Communications", "J04", 14, 446, 412],
  ["R05", "N-209E Classroom", "J05", 5, 340, 365],
  ["R06", "N-209D Classroom", "J05", 12, 340, 403],
  ["R07", "N-209C Classroom", "J06", 20, 340, 443],
  ["R08", "N-209B Classroom", "J06", 12, 340, 481],
  ["R09", "N-209A Classroom", "J06", 5, 340, 520],
  ["R10", "N-208", "J03", 10, 446, 494],
  ["R11", "N-207", "J03", 5, 446, 570],
  ["R12", "N-206", "J02", 16, 446, 634],
  ["R13", "N-205B (upper)", "J02", 8, 446, 676],
  ["R14", "N-205B (lower)", "J02", 4, 446, 692],
  ["R15", "N-205A EEE Lab", "J02", 2, 446, 704],
  ["R16", "N-204G OBC lab", "J21", 36, 154, 684],
  ["R17", "N-204H", "J21", 21, 231, 684],
  ["R18", "N-204(I)", "J21", 6, 308, 684],
  ["R19", "N-204D Chemistry Dept.", "J22", 25, 212, 730],
  ["R20", "N-204C", "J22", 15, 264, 730],
  ["R21", "N-204B", "J22", 8, 308, 730],
  ["R22", "N-204A", "J22", 2, 330, 730],
  ["R23", "N-203 Classroom", "J02", 9, 446, 762],
  ["R24", "N-202 Classroom", "J02", 21, 446, 826],
  ["R25", "N-201 Classroom", "J01", 15, 446, 884],
  ["R26", "A-207A", "J08", 19, 340, 863],
  ["R27", "A-207B", "J08", 9, 340, 916],
  ["R28", "A-207C M.Tech E-learning Lab", "J08", 0, 340, 960],
  ["R29", "A-206 AMBA Seminar Room", "J08", 8, 382, 960],
  ["R30", "A-205 Language Lab", "J01", 2, 446, 960],
  ["R31", "A-204 CIR Office / Staff Room", "J01", 12, 487, 999],
  ["R32", "A-203 Lecture Hall", "J09", 0, 487, 960],
  ["R33", "A-202 Tejus Computing Centre", "J09", 9, 582, 960],
  ["R34", "S-212B Microwave Lab", "J12", 31, 536, 180],
  ["R35", "S-212A DSP & Communication Lab", "J12", 22, 536, 229],
  ["R36", "S-211B Digital Lab", "J12", 12, 536, 276],
  ["R37", "S-211A Electronics Lab", "J12", 3, 536, 324],
  ["R38", "S-210B B.Tech VLSI Lab", "J12", 6, 536, 369],
  ["R39", "S-210A B.Tech VLSI Lab", "J12", 14, 536, 411],
  ["R40", "S-209A CREATE Research Centre", "J13", 8, 640, 379],
  ["R41", "S-209B IQAC", "J14", 6, 640, 512],
  ["R42", "S-207 Classroom", "J11", 9, 536, 500],
  ["R43", "S-206 Classroom", "J11", 6, 536, 577],
  ["R44", "S-205C Classroom", "J10", 16, 536, 634],
  ["R45", "S-205B Classroom", "J10", 9, 536, 673],
  ["R46", "S-205A Opto-electronics & Sensor Lab", "J10", 3, 536, 701],
  ["R47", "S-204G CAD Lab", "J15", 16, 640, 634],
  ["R48", "S-204F", "J15", 9, 640, 673],
  ["R49", "S-204E", "J15", 1, 640, 716],
  ["R50", "S-204D", "J15", 6, 640, 750],
  ["R51", "S-204C", "J15", 14, 640, 788],
  ["R52", "S-204B", "J16", 26, 640, 826],
  ["R53", "S-204A Metrology Lab", "J16", 18, 640, 863],
  ["R54", "S-203 Classroom", "J10", 9, 536, 762],
  ["R55", "S-202 Classroom", "J10", 21, 536, 826],
  ["R56", "S-201 Classroom", "J10", 32, 536, 884],
  ["R57", "A-201A Lecture Hall", "J16", 19, 640, 868],
  ["R58", "A-201B Lecture Hall", "J16", 9, 640, 916],
  ["R59", "A-201C Lecture Hall", "J16", 0, 640, 960],
];

const corridors = [
  ["E01", "J01", "J02", 48, "West spine south to West spine lower"],
  ["E02", "J02", "J03", 34, "West spine lower to West spine middle"],
  ["E03", "J03", "J04", 40, "West spine middle to West spine north"],
  ["E04", "J04", "J05", 21, "West spine north to West north cross"],
  ["E05", "J05", "J06", 40, "West north cross to West upper junction"],
  ["E06", "J06", "J07", 34, "West upper junction to West lower junction"],
  ["E07", "J07", "J08", 48, "West lower junction to West south junction"],
  ["E08", "J09", "J10", 48, "East spine south to East spine lower"],
  ["E09", "J10", "J11", 34, "East spine lower to East spine middle"],
  ["E10", "J11", "J12", 40, "East spine middle to East spine north"],
  ["E11", "J12", "J13", 20, "East spine north to East north cross"],
  ["E12", "J13", "J14", 40, "East north cross to East upper junction"],
  ["E13", "J14", "J15", 34, "East upper junction to East lower junction"],
  ["E14", "J15", "J16", 48, "East lower junction to East south junction"],
  ["E15", "J02", "J07", 21, "West spine lower to West lower junction"],
  ["E16", "J03", "J06", 21, "West spine middle to West upper junction"],
  ["E17", "J10", "J15", 20, "East spine lower to East lower junction"],
  ["E18", "J11", "J14", 20, "East spine middle to East upper junction"],
  ["E19", "J17", "J06", 18, "West wing end to West upper junction"],
  ["E20", "J18", "J14", 16, "East wing end to East upper junction"],
  ["E21", "J19", "J05", 18, "West lab wing end to West north cross"],
  ["E22", "J20", "J13", 16, "East lab wing end to East north cross"],
  ["E23", "J04", "J12", 18, "West spine north to East spine north"],
  ["E24", "J03", "J11", 18, "West spine middle to East spine middle"],
  ["E25", "J02", "J10", 18, "West spine lower to East spine lower"],
  ["E26", "J21", "J07", 6, "West N204 upper passage to West lower junction"],
  ["E27", "J07", "J22", 2, "West lower junction to West N204 lower passage"],
];

const entranceEdge = {
  id: "X01",
  from: "MAIN_ENTRANCE",
  to: "J01",
  distanceM: 0,
  segment: "Main Entrance at J01",
  kind: "entrance-access",
  verified: false,
  verificationNote:
    "Entrance placement at J01 was specified by the user; verify the exact physical entrance on site.",
};

const edges = [
  entranceEdge,
  ...corridors.map(([id, from, to, distanceM, segment]) => ({
    id,
    from,
    to,
    distanceM,
    segment,
    kind: "corridor",
    verified: false,
    verificationNote: "Approximate scale estimate from the supplied PDF.",
  })),
  ...rooms.map(([roomId, name, junctionId, distanceM], index) => ({
    id: `A${String(index + 1).padStart(2, "0")}`,
    from: junctionId,
    to: roomId,
    distanceM,
    segment: `Room access to ${name}`,
    kind: "room-access",
    verified: false,
    verificationNote: "Approximate access distance and door-side position; verify on site.",
  })),
];

const junctionNodes = junctions.map(([id, name, x, y]) => ({
  id,
  type: "junction",
  name,
  floorId,
  mapCoordinates: { x, y },
}));
const entranceJunction = junctionNodes.find((node) => node.id === "J01");

const nodes = [
  ...junctionNodes,
  {
    id: "MAIN_ENTRANCE",
    type: "entrance",
    name: "Main Entrance",
    floorId,
    mapCoordinates: { ...entranceJunction.mapCoordinates },
    verificationNote:
      "Placed at J01 per user instruction; verify that this is the physical entrance before deployment.",
  },
  ...rooms.map(([id, name, , , x, y]) => ({
    id,
    type: "room",
    name,
    floorId,
    mapCoordinates: { x, y },
    ...(id === "R48" || id === "R49" || id === "R50" || id === "R51"
      ? {
          verificationNote:
            "The plan groups S-204F/E/D/C/B; verify the exact door-side position for this sub-room.",
        }
      : {}),
  })),
];

const connections = new Map(nodes.map(({ id }) => [id, []]));
for (const edge of edges) {
  connections.get(edge.from).push({
    nodeId: edge.to,
    edgeId: edge.id,
    distanceM: edge.distanceM,
  });
  connections.get(edge.to).push({
    nodeId: edge.from,
    edgeId: edge.id,
    distanceM: edge.distanceM,
  });
}

for (const node of nodes) {
  node.connectedNodes = connections.get(node.id);
}

const graph = {
  floorId,
  floorName: "Second Floor",
  mapImage: "/floor-plan-second-floor.png",
  mapCoordinateSystem: {
    width: 841.89,
    height: 1190.55,
    units: "PDF points",
    note: "Node positions are approximate placements on the supplied plan.",
  },
  distanceNote:
    "All corridor and room-access lengths are approximate scale estimates from the supplied PDF. Verify on site before operational use.",
  sourceNote:
    "Room names, corridor connectivity, and approximate lengths transcribed from second-floor-room-only-navigation-map.pdf. MAIN_ENTRANCE is co-located with J01 per user instruction; verify its physical placement on site.",
  nodes,
  edges,
};

const output = resolve(root, "src/data/hospital-second-floor.json");
await mkdir(dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify(graph, null, 2)}\n`, "utf8");
console.log(`Wrote ${nodes.length} nodes and ${edges.length} edges to ${output}`);
