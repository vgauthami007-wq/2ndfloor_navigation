export function createAdjacency(graph) {
  const adjacency = new Map(graph.nodes.map((node) => [node.id, []]));

  for (const edge of graph.edges) {
    if (!adjacency.has(edge.from) || !adjacency.has(edge.to)) {
      throw new Error(`Edge ${edge.id} references an unknown node.`);
    }
    if (!Number.isFinite(edge.distanceM) || edge.distanceM < 0) {
      throw new Error(`Edge ${edge.id} has an invalid distance.`);
    }

    adjacency.get(edge.from).push({ nodeId: edge.to, edge });
    adjacency.get(edge.to).push({ nodeId: edge.from, edge });
  }

  return adjacency;
}

export function findRoute(graph, startId, destinationId) {
  const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));
  if (!nodesById.has(startId) || !nodesById.has(destinationId)) {
    return null;
  }
  if (startId === destinationId) {
    return { nodeIds: [startId], edges: [], distanceM: 0 };
  }

  const adjacency = createAdjacency(graph);
  const distances = new Map(graph.nodes.map((node) => [node.id, Infinity]));
  const previous = new Map();
  const unsettled = new Set(nodesById.keys());
  distances.set(startId, 0);

  while (unsettled.size > 0) {
    let currentId = null;
    let currentDistance = Infinity;
    for (const nodeId of unsettled) {
      const distance = distances.get(nodeId);
      if (distance < currentDistance) {
        currentId = nodeId;
        currentDistance = distance;
      }
    }

    if (currentId === null || currentDistance === Infinity) {
      break;
    }
    if (currentId === destinationId) {
      break;
    }
    unsettled.delete(currentId);

    for (const { nodeId, edge } of adjacency.get(currentId)) {
      if (!unsettled.has(nodeId)) {
        continue;
      }
      const candidate = currentDistance + edge.distanceM;
      if (candidate < distances.get(nodeId)) {
        distances.set(nodeId, candidate);
        previous.set(nodeId, { nodeId: currentId, edge });
      }
    }
  }

  const distanceM = distances.get(destinationId);
  if (!Number.isFinite(distanceM)) {
    return null;
  }

  const nodeIds = [destinationId];
  const edges = [];
  let cursor = destinationId;
  while (cursor !== startId) {
    const step = previous.get(cursor);
    if (!step) {
      return null;
    }
    edges.unshift(step.edge);
    cursor = step.nodeId;
    nodeIds.unshift(cursor);
  }

  return { nodeIds, edges, distanceM };
}

export function searchDestinations(graph, query, limit = 8) {
  const normalize = (value) => value.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
  const normalized = normalize(query);
  if (!normalized) {
    return [];
  }
  const floorNames = `${graph.floorName} ${graph.floorId} floor 2 floor 02 level 02`;
  const matchesFloor = normalize(floorNames).includes(normalized);

  return graph.nodes
    .filter(
      (node) =>
        matchesFloor ||
        normalize(`${node.id} ${node.name} ${node.floorId}`).includes(normalized),
    )
    .sort((left, right) => {
      const leftIdMatch = normalize(left.id).startsWith(normalized);
      const rightIdMatch = normalize(right.id).startsWith(normalized);
      if (leftIdMatch !== rightIdMatch) {
        return leftIdMatch ? -1 : 1;
      }
      return left.name.localeCompare(right.name);
    })
    .slice(0, limit);
}

export function buildDirections(graph, route) {
  if (!route || route.nodeIds.length === 0) {
    return [];
  }

  const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));
  if (route.edges.length === 0 || route.distanceM === 0) {
    const node = nodesById.get(route.nodeIds[route.nodeIds.length - 1]);
    return [{ title: "You are at your destination", detail: node.name }];
  }

  return route.edges
    .map((edge, index) => {
      const from = nodesById.get(route.nodeIds[index]);
      const to = nodesById.get(route.nodeIds[index + 1]);
      const distance = edge.distanceM === 0 ? "0 m" : `about ${edge.distanceM} m`;
      const approach = index > 0 ? nodesById.get(route.nodeIds[index - 1]) : null;
      const turn =
        approach && from.type === "junction"
          ? calculateTurn(
              approach.mapCoordinates,
              from.mapCoordinates,
              to.mapCoordinates,
            )
          : null;

      if (edge.kind === "room-access") {
        const room = to.type === "room" ? to : from;
        const junction = to.type === "junction" ? to : from;
        return {
          title: `${turn ? `Turn ${turn} at ${junction.id}, then ` : `From ${junction.id}, `}follow the room access to ${room.name}`,
          detail: `${distance} · ${edge.segment}`,
        };
      }

      if (edge.kind === "entrance-access") {
        return to.type === "entrance"
          ? {
              title: "Arrive at the Main Entrance",
              detail: "At J01 · West spine south",
            }
          : null;
      }

      const nextJunction = to.type === "junction" ? to : from;
      return {
        title: turn
          ? `Turn ${turn} at ${from.id}, then continue to ${nextJunction.id} · ${nextJunction.name}`
          : `Continue to ${nextJunction.id} · ${nextJunction.name}`,
        detail: `${distance} · ${edge.segment}`,
      };
    })
    .filter(Boolean);
}

function calculateTurn(previous, current, next) {
  const incomingX = current.x - previous.x;
  const incomingY = current.y - previous.y;
  const outgoingX = next.x - current.x;
  const outgoingY = next.y - current.y;
  const incomingLength = Math.hypot(incomingX, incomingY);
  const outgoingLength = Math.hypot(outgoingX, outgoingY);
  if (incomingLength === 0 || outgoingLength === 0) {
    return null;
  }

  const cross = incomingX * outgoingY - incomingY * outgoingX;
  if (Math.abs(cross) < incomingLength * outgoingLength * 0.18) {
    return null;
  }
  return cross > 0 ? "right" : "left";
}

export function estimateWalkMinutes(distanceM) {
  if (distanceM <= 0) {
    return 0;
  }
  return Math.max(1, Math.ceil(distanceM / 72));
}
