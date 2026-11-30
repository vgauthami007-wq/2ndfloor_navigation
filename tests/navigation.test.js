import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildDirections, createAdjacency, estimateWalkMinutes, findRoute, searchDestinations } from "../src/navigation.js";
import { parseLocationCode } from "../src/location-code.js";
import JSZip from "jszip";
import { buildQrArchive } from "../src/qr-generator.js";

const graph = JSON.parse(
  await readFile(new URL("../src/data/hospital-second-floor.json", import.meta.url), "utf8"),
);

test("the imported floor graph retains every registered node and edge", () => {
  assert.equal(graph.nodes.length, 82);
  assert.equal(graph.edges.length, 87);
  assert.equal(graph.edges.filter((edge) => edge.kind === "corridor").length, 27);
  assert.equal(graph.edges.filter((edge) => edge.kind === "room-access").length, 59);
  assert.equal(graph.nodes.find((node) => node.id === "MAIN_ENTRANCE").type, "entrance");
  assert.equal(graph.edges.find((edge) => edge.kind === "entrance-access").distanceM, 0);

  const adjacency = createAdjacency(graph);
  for (const node of graph.nodes) {
    assert.ok(Array.isArray(node.connectedNodes), `${node.id} has no connections`);
    assert.deepEqual(
      node.connectedNodes.map((connection) => connection.nodeId).sort(),
      adjacency.get(node.id).map((connection) => connection.nodeId).sort(),
    );
  }
});

test("the demonstration from J02 to the EEE lab uses its registered access edge", () => {
  const route = findRoute(graph, "J02", "R15");
  assert.deepEqual(route.nodeIds, ["J02", "R15"]);
  assert.equal(route.distanceM, 2);
  assert.equal(buildDirections(graph, route).length, 1);
});

test("the entrance QR routes from the user-selected J01 position", () => {
  const route = findRoute(graph, "MAIN_ENTRANCE", "R15");
  assert.deepEqual(route.nodeIds, ["MAIN_ENTRANCE", "J01", "J02", "R15"]);
  assert.equal(route.distanceM, 50);
  assert.ok(buildDirections(graph, route).some((step) => step.title.includes("J02")));
  assert.equal(findRoute(graph, "MAIN_ENTRANCE", "J01").distanceM, 0);
});

test("room-to-room routes follow junction corridors and can be recalculated", () => {
  const roomRoute = findRoute(graph, "R15", "R59");
  assert.ok(roomRoute.nodeIds.length > 4);
  assert.ok(roomRoute.distanceM > 0);

  const recalculated = findRoute(graph, "J10", "R15");
  assert.equal(recalculated.distanceM, 20);
  assert.deepEqual(recalculated.nodeIds, ["J10", "J02", "R15"]);
  const directions = buildDirections(graph, recalculated);
  assert.ok(directions.some((step) => step.title.includes("Turn right at J02")));
  assert.ok(directions[0].title.startsWith("Continue to J02"));
});

test("search finds partial room names and punctuation-free room numbers", () => {
  assert.ok(searchDestinations(graph, "N205A").some((node) => node.id === "R15"));
  assert.ok(searchDestinations(graph, "physics lab").some((node) => node.id === "R02"));
  assert.ok(searchDestinations(graph, "second floor").length > 0);
  assert.deepEqual(searchDestinations(graph, "not a room"), []);
});

test("QR parsing accepts registered IDs and JSON but rejects unknown and wrong-floor codes", () => {
  assert.equal(parseLocationCode("j07", graph).id, "J07");
  assert.equal(
    parseLocationCode(
      JSON.stringify({
        location_id: "J02",
        floor_id: "SECOND_FLOOR",
        location_name: "West Spine Lower Junction",
      }),
      graph,
    ).id,
    "J02",
  );
  assert.equal(
    parseLocationCode('{"location_id":"MAIN_ENTRANCE"}', graph).id,
    "MAIN_ENTRANCE",
  );
  assert.throws(() => parseLocationCode('{"location_id":"UNKNOWN"}', graph), /not registered/);
  assert.throws(
    () => parseLocationCode('{"location_id":"J02","floor_id":"FIRST_FLOOR"}', graph),
    /different floor/,
  );
});

test("walk-time estimates handle zero-distance and positive routes", () => {
  assert.equal(estimateWalkMinutes(0), 0);
  assert.equal(estimateWalkMinutes(2), 1);
  assert.equal(estimateWalkMinutes(145), 3);
});

test("unconnected nodes do not produce a fabricated route", () => {
  const disconnectedGraph = {
    nodes: graph.nodes.filter((node) => ["J01", "J17"].includes(node.id)),
    edges: [],
  };
  assert.equal(findRoute(disconnectedGraph, "J01", "J17"), null);
});

test("QR archive contains a PNG for every registered map location", async () => {
  const archiveBlob = await buildQrArchive(graph);
  const archive = await JSZip.loadAsync(archiveBlob);
  const files = Object.values(archive.files).filter((file) => !file.dir);
  assert.equal(files.length, 82);

  const checkpoint = await archive.file("J02-west-spine-lower.png").async("uint8array");
  assert.deepEqual(Array.from(checkpoint.slice(0, 8)), [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(archive.file("MAIN_ENTRANCE-main-entrance.png"));
});
