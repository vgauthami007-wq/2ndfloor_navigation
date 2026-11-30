import graph from "./data/hospital-second-floor.json";
import {
  buildDirections,
  estimateWalkMinutes,
  findRoute,
  searchDestinations,
} from "./navigation.js";
import { QrCheckpointPositioningProvider } from "./positioning.js";
import { loadSavedState, saveState } from "./storage.js";
import { renderMap, setupMapControls } from "./map.js";
import "./styles.css";

const app = document.querySelector("#app");
const modalRoot = document.querySelector("#modal-root");
const toastRoot = document.querySelector("#toast-root");
const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));
const state = loadSavedState(graph);
const positioning = new QrCheckpointPositioningProvider();
let scannerCleanup = null;
let modalToken = null;
let toastTimer = null;

const icons = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  cross: '<path d="M12 3v18M3 12h18"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8z"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3m8 0h3a1 1 0 0 1 1 1v3M4 16v3a1 1 0 0 0 1 1h3m8 0h3a1 1 0 0 0 1-1v-3M4 12h16"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.3 1.8c-1.1 1.1-1.9 1.3-1.9 3m0 3h.01"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};

function icon(name, className = "") {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] ?? ""}</svg>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function formatDistance(distanceM) {
  return `${Math.round(distanceM)} m`;
}

function locationStatus() {
  if (state.locationSource === "sample") {
    return { label: "Sample route · not live", className: "is-sample" };
  }
  if (state.locationSource === "qr") {
    return { label: "QR checkpoint confirmed", className: "is-confirmed" };
  }
  return { label: "Manually confirmed", className: "is-manual" };
}

function persist() {
  try {
    saveState(state);
  } catch (error) {
    console.error("Could not save your navigation choices.", error);
    showToast("Your browser could not save this location on this device.");
  }
}

function confirmLocation(nodeId, source) {
  positioning.confirmCheckpoint(nodeId, source);
}

positioning.start((update) => {
  state.currentLocationId = update.nodeId;
  state.locationSource = update.source;
  state.confirmedAt = update.confirmedAt;
  persist();
  renderApp();
});

function renderSearchResults(query) {
  const resultsElement = document.querySelector("#search-results");
  if (!resultsElement) {
    return;
  }

  const matches = searchDestinations(graph, query, 8);
  if (!query.trim()) {
    resultsElement.innerHTML = "";
    resultsElement.hidden = true;
    return;
  }

  resultsElement.hidden = false;
  resultsElement.innerHTML = matches.length
    ? matches
        .map(
          (node) => `
            <button class="search-result" type="button" data-action="select-destination" data-node-id="${node.id}">
              <span class="result-type">${node.type === "room" ? "ROOM" : node.type === "entrance" ? "ENTRANCE" : "JUNCTION"}</span>
              <span class="result-copy"><strong>${escapeHtml(node.name)}</strong><small>${node.id}</small></span>
              ${icon("arrow", "result-arrow")}
            </button>
          `,
        )
        .join("")
    : '<p class="search-empty">No registered locations match that search.</p>';
}

function renderInstructions(directions, route) {
  if (route === undefined) {
    return "";
  }
  if (!route) {
    return `
      <div class="directions-empty">
        <span class="empty-route-mark">${icon("compass")}</span>
        <strong>No walkable route found</strong>
        <p>These map connections may need verification. Choose another location or ask staff.</p>
      </div>
    `;
  }
  if (!directions.length) {
    return "";
  }
  return `<ol class="direction-list">${directions
    .map(
      (step, index) => `
        <li class="direction-step">
          <span class="step-index">${String(index + 1).padStart(2, "0")}</span>
          <span class="step-content"><strong>${escapeHtml(step.title)}</strong><small>${escapeHtml(step.detail)}</small></span>
        </li>
      `,
    )
    .join("")}</ol>`;
}

function renderApp() {
  const current = nodesById.get(state.currentLocationId);
  const destination = state.destinationId ? nodesById.get(state.destinationId) : null;
  const route = destination
    ? findRoute(graph, state.currentLocationId, destination.id)
    : null;
  const directions = route ? buildDirections(graph, route) : [];
  const status = locationStatus();
  const destinationLabel = destination
    ? escapeHtml(destination.name)
    : "Choose a destination";
  const routeSummary = route
    ? `${formatDistance(route.distanceM)} · ${estimateWalkMinutes(route.distanceM)} min walk`
    : route === null && destination
      ? "No route through the registered corridors"
      : "Search for a room to plan a route";
  const confirmedTime =
    state.locationSource !== "sample" && state.confirmedAt
      ? new Date(state.confirmedAt).toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        })
      : null;

  app.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <a class="brand" href="/" aria-label="Second Floor Wayfinding home">
          <span class="brand-mark">${icon("cross")}</span>
          <span class="brand-copy"><strong>WAYFINDER</strong><small>HOSPITAL · INDOOR GUIDE</small></span>
        </a>
        <div class="topbar-right">
          <span class="floor-chip"><span class="floor-chip-dot"></span> LEVEL 02 <i></i> SECOND FLOOR</span>
          <span class="connection-chip" id="connection-chip" aria-live="polite"></span>
          <button class="icon-button help-button" type="button" data-action="help" aria-label="Help">${icon("question")}</button>
        </div>
      </header>

      <main class="workspace">
        <section class="guide-column" aria-label="Route planning">
          <div class="intro">
            <div class="eyebrow"><span class="eyebrow-line"></span> A CALMER WAY THROUGH</div>
            <h1>Find your way.<br><em>We’ll draw the line.</em></h1>
            <p class="intro-copy">A clear route across the second floor, one junction at a time.</p>
          </div>

          <section class="location-card">
            <div class="location-card-top">
              <div class="location-icon">${icon("pin")}</div>
              <div class="location-info">
                <span class="micro-label">YOUR LAST CONFIRMED POINT</span>
                <strong>${escapeHtml(current.name)}</strong>
                <small>${current.id}${confirmedTime ? ` · checked ${confirmedTime}` : ""}</small>
              </div>
              <span class="location-status ${status.className}"><span></span>${status.label}</span>
            </div>
            <div class="location-actions">
              <button class="button button-dark" type="button" data-action="scan">
                ${icon("scan")} Scan a junction QR
              </button>
              <button class="button button-quiet" type="button" data-action="manual-location">Update manually</button>
            </div>
            <p class="location-note">QR scanning confirms a checkpoint; it does not track movement between scans.</p>
            ${current.verificationNote ? `<p class="location-note entrance-caveat">${escapeHtml(current.verificationNote)}</p>` : ""}
          </section>

          <section class="destination-section">
            <div class="section-heading">
              <span class="section-number">01</span>
              <div><h2>Where to?</h2><p>Room number, lab, or department</p></div>
            </div>
            <div class="search-wrap">
              <label class="search-box" for="destination-search">
                ${icon("search")}
                <input id="destination-search" type="search" autocomplete="off" placeholder="Try “N-205A” or “Physics lab”" aria-label="Search destinations" />
                <kbd>⌕</kbd>
              </label>
              <div id="search-results" class="search-results" hidden></div>
            </div>
            <div class="quick-picks">
              <div class="quick-picks-label">QUICK FINDS <span>·</span> popular on this floor</div>
              <div class="quick-pick-list">
                ${
                  state.recentDestinationIds.length
                    ? `<div class="recent-picks"><span class="recent-picks-label">RECENT</span>${state.recentDestinationIds
                        .map((id) => {
                          const node = nodesById.get(id);
                          return `<button type="button" class="recent-pick" data-action="select-destination" data-node-id="${node.id}">${escapeHtml(node.name)}</button>`;
                        })
                        .join("")}</div>`
                    : ""
                }
                ${["R15", "R34", "R46", "R53"]
                  .map((id) => {
                    const node = nodesById.get(id);
                    return `<button type="button" class="quick-pick ${state.destinationId === id ? "is-selected" : ""}" data-action="select-destination" data-node-id="${id}"><span>${node.id}</span>${escapeHtml(node.name)}</button>`;
                  })
                  .join("")}
              </div>
            </div>
          </section>

          <section class="route-card" aria-live="polite">
            <div class="route-card-top">
              <div class="route-heading">
                <span class="section-number">02</span>
                <div><h2>Your route</h2><p>${routeSummary}</p></div>
              </div>
              <span class="route-badge">${route ? "SHORTEST WALK" : "ROUTE"}</span>
            </div>
            <div class="route-destination">
              <span class="destination-dot"></span>
              <span><small>DESTINATION</small><strong>${destinationLabel}</strong></span>
              ${destination ? `<button type="button" class="clear-destination" data-action="clear-destination" aria-label="Clear destination">${icon("close")}</button>` : ""}
            </div>
            ${route ? renderInstructions(directions, route) : renderInstructions([], destination ? null : undefined)}
            <p class="distance-caveat">${escapeHtml(graph.distanceNote)}${route?.edges.some((edge) => edge.kind === "entrance-access") ? " The entrance-at-J01 placement is user-specified and must be checked on site." : ""}</p>
          </section>
        </section>

        <section class="map-column" aria-label="Second floor map">
          <div class="map-heading">
            <div>
              <div class="eyebrow"><span class="live-dot"></span> YOUR WALK, MADE CLEAR</div>
              <h2>Second floor <span>·</span> route map</h2>
            </div>
            <button class="qr-admin-button" type="button" data-action="qr-admin">${icon("download")} QR studio</button>
          </div>
          <div class="map-card">
            <div class="map-card-top">
              <div class="map-map-title"><span class="map-compass">N</span><span>SECOND FLOOR PLAN<small>Drag to pan · scroll or + to zoom</small></span></div>
              <div class="map-controls" aria-label="Map controls">
                <button type="button" data-map-zoom="in" aria-label="Zoom in">+</button>
                <button type="button" data-map-zoom="out" aria-label="Zoom out">−</button>
                <button type="button" data-map-reset aria-label="Reset map view">${icon("compass")}</button>
              </div>
            </div>
            <div class="map-frame" id="map-frame">
              <svg id="floor-map" class="floor-map" viewBox="80 105 670 1010" role="img" aria-label="Floor map showing the route from ${escapeHtml(current.name)} to ${destinationLabel}" preserveAspectRatio="xMidYMid meet"></svg>
              <div class="map-orientation"><span>N</span><i></i></div>
            </div>
            <div class="map-legend">
              <span><i class="legend-current"></i> LAST CONFIRMED</span>
              <span><i class="legend-route"></i> WALKABLE ROUTE</span>
              <span><i class="legend-destination"></i> DESTINATION</span>
            </div>
            <div class="map-footnote"><span>MAP SOURCE</span><p>Supplied second-floor plan · route lengths are approximate, not a surveyed measurement.</p></div>
          </div>
          <div class="positioning-note">${icon("pin")}<span><strong>Position updates only at checkpoints.</strong> Scan the next junction QR as you walk to refresh your location and recalculate.</span></div>
        </section>
      </main>
      <footer class="footer"><span>WAYFINDER <i>·</i> SECOND FLOOR</span><span>Built for visitors. Designed for confidence.</span><button type="button" data-action="help">How this works</button></footer>
    </div>
  `;

  const svg = document.querySelector("#floor-map");
  renderMap(svg, graph, route, state.currentLocationId, state.destinationId);
  setupMapControls(document.querySelector("#map-frame"), svg);
}

function showToast(message) {
  toastRoot.innerHTML = `<div class="toast">${icon("pin")}<span>${escapeHtml(message)}</span></div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastRoot.innerHTML = "";
  }, 4200);
}

async function closeModal() {
  modalToken = null;
  if (scannerCleanup) {
    const cleanup = scannerCleanup;
    scannerCleanup = null;
    await cleanup();
  }
  modalRoot.innerHTML = "";
}

function openSimpleModal(title, body, className = "") {
  modalRoot.innerHTML = `
    <div class="modal-backdrop" data-action="backdrop-close">
      <section class="modal-card ${className}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <button class="modal-close" type="button" data-action="close-modal" aria-label="Close">${icon("close")}</button>
        <div class="modal-eyebrow">WAYFINDER · FLOOR 02</div>
        <h2 id="modal-title">${title}</h2>
        ${body}
      </section>
    </div>
  `;
}

async function openScanner() {
  await closeModal();
  const token = {};
  modalToken = token;
  openSimpleModal(
    "Scan a location QR",
    `<p class="modal-copy">Point your camera at a registered junction or room code. Your location updates only after a valid code is read.</p>
      <div id="qr-reader" class="qr-reader"></div>
      <p id="scanner-feedback" class="scanner-feedback" role="status">Starting camera…</p>
      <div class="qr-image-option">
        <label class="button button-quiet" for="qr-image-input">Choose a QR image</label>
        <input id="qr-image-input" class="qr-image-input" type="file" accept="image/*" />
        <span>For a QR shown on this laptop, select its PNG image.</span>
      </div>
      <div id="qr-file-reader" class="qr-file-reader" aria-hidden="true"></div>
      <p id="qr-image-feedback" class="scanner-feedback" role="status"></p>
      <p class="camera-permission-note">Camera access requires permission and a secure connection (HTTPS, or localhost).</p>`,
    "scanner-modal",
  );

  try {
    const { startQrScanner } = await import("./qr-scanner.js");
    const cleanup = await startQrScanner(
      "qr-reader",
      graph,
      (node) => {
        confirmLocation(node.id, "qr");
        showToast(`Location confirmed at ${node.id} · ${node.name}`);
        if (modalToken === token) {
          void closeModal();
        }
      },
      (error) => {
        const feedback = document.querySelector("#scanner-feedback");
        if (feedback && modalToken === token) {
          feedback.textContent = error.message;
          feedback.classList.add("is-error");
        }
      },
    );
    if (modalToken === token) {
      scannerCleanup = cleanup;
      const feedback = document.querySelector("#scanner-feedback");
      if (feedback) {
        feedback.textContent = "Camera ready · hold a junction QR inside the frame.";
      }
    } else {
      await cleanup();
    }
  } catch (error) {
    console.error("Could not start the QR camera.", error);
    const feedback = document.querySelector("#scanner-feedback");
    if (feedback && modalToken === token) {
      feedback.textContent =
        "Camera unavailable. Allow camera access on HTTPS, or use Update manually instead.";
      feedback.classList.add("is-error");
    }
  }
}

async function openManualLocation() {
  await closeModal();
  const groupedNodes = [
    ["Entrance", graph.nodes.filter((node) => node.type === "entrance")],
    ["Junctions", graph.nodes.filter((node) => node.type === "junction")],
    ["Rooms and destinations", graph.nodes.filter((node) => node.type === "room")],
  ];
  const options = groupedNodes
    .map(
      ([label, nodes]) =>
        `<optgroup label="${label}">${nodes
          .map(
            (node) =>
              `<option value="${node.id}" ${node.id === state.currentLocationId ? "selected" : ""}>${node.id} · ${escapeHtml(node.name)}</option>`,
          )
          .join("")}</optgroup>`,
    )
    .join("");
  openSimpleModal(
    "Set your current point",
    `<p class="modal-copy">Choose a registered place on the supplied second-floor map. This marks a manual checkpoint; it is not live positioning.</p>
      <label class="field-label" for="manual-location-select">CURRENT LOCATION</label>
      <select id="manual-location-select" class="modal-select">${options}</select>
      <button class="button button-dark modal-primary" type="button" data-action="confirm-manual-location">Confirm location ${icon("arrow")}</button>`,
  );
}

async function openHelp() {
  await closeModal();
  openSimpleModal(
    "A guide, not a tracker.",
    `<div class="help-steps">
      <div><span>01</span><p><strong>Confirm where you are.</strong> Scan a registered QR checkpoint, or set your location manually.</p></div>
      <div><span>02</span><p><strong>Choose a room.</strong> Search by room number, department, or lab name.</p></div>
      <div><span>03</span><p><strong>Follow the route.</strong> The app calculates the shortest path through the map’s connected corridors.</p></div>
      <div><span>04</span><p><strong>Refresh at the next junction.</strong> A scan updates your last confirmed point; QR codes alone do not provide continuous tracking.</p></div>
    </div>
    <div class="help-warning">The Main Entrance is provisionally placed at J01 as requested. Verify its actual position before using this route for visitors.</div>`,
  );
}

async function openQrStudio() {
  await closeModal();
  openSimpleModal(
    "Make checkpoint QR codes",
    `<p class="modal-copy">Download one ZIP containing a PNG for every registered map location. Each code includes its location ID, floor ID, and display name.</p>
      <div class="qr-pack-summary"><span class="qr-pack-count">${graph.nodes.length}</span><span>registered locations<small>${graph.nodes.filter((node) => node.type === "entrance").length} entrance · ${graph.nodes.filter((node) => node.type === "junction").length} junctions · ${graph.nodes.filter((node) => node.type === "room").length} rooms</small></span></div>
      <div class="qr-progress" id="qr-progress" hidden><span></span></div>
      <p class="qr-progress-text" id="qr-progress-text" role="status"></p>
      <button class="button button-dark modal-primary" type="button" data-action="download-qr-pack">${icon("download")} Generate & download ZIP</button>
      <p class="camera-permission-note">The entrance QR is placed at J01 per your instruction. Verify the physical placement and every printed code on site.</p>`,
  );
}

async function downloadQrPack(button) {
  button.disabled = true;
  const progress = document.querySelector("#qr-progress");
  const progressFill = progress?.querySelector("span");
  const progressText = document.querySelector("#qr-progress-text");
  progress.hidden = false;
  progressText.textContent = "Preparing QR images…";

  try {
    const { buildQrArchive } = await import("./qr-generator.js");
    const blob = await buildQrArchive(graph, (complete, total) => {
      progressFill.style.width = `${Math.round((complete / total) * 100)}%`;
      progressText.textContent = `Creating code ${complete} of ${total}…`;
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "second-floor-location-qr-codes.zip";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    progressText.textContent = "QR pack downloaded.";
    button.textContent = "Pack downloaded";
    showToast(`Created ${graph.nodes.length} location QR codes.`);
  } catch (error) {
    console.error("Could not generate the QR code pack.", error);
    progressText.textContent = "QR generation failed. Please try again.";
    button.disabled = false;
  }
}

function selectDestination(nodeId) {
  if (!nodesById.has(nodeId)) {
    showToast("That destination is not registered on this floor.");
    return;
  }
  state.destinationId = nodeId;
  state.recentDestinationIds = [
    nodeId,
    ...state.recentDestinationIds.filter((recentId) => recentId !== nodeId),
  ].slice(0, 5);
  persist();
  renderApp();
}

document.addEventListener("click", (event) => {
  const actionElement = event.target.closest("[data-action]");
  if (!actionElement) {
    return;
  }

  const { action, nodeId } = actionElement.dataset;
  if (action === "scan") {
    void openScanner();
  } else if (action === "manual-location") {
    void openManualLocation();
  } else if (action === "help") {
    void openHelp();
  } else if (action === "qr-admin") {
    void openQrStudio();
  } else if (action === "select-destination") {
    selectDestination(nodeId);
  } else if (action === "clear-destination") {
    state.destinationId = null;
    persist();
    renderApp();
  } else if (action === "close-modal") {
    void closeModal();
  } else if (action === "backdrop-close" && event.target === actionElement) {
    void closeModal();
  } else if (action === "confirm-manual-location") {
    const select = document.querySelector("#manual-location-select");
    if (select?.value && nodesById.has(select.value)) {
      const node = nodesById.get(select.value);
      confirmLocation(node.id, "manual");
      showToast(`Location set to ${node.id} · ${node.name}`);
      void closeModal();
    }
  } else if (action === "download-qr-pack") {
    void downloadQrPack(actionElement);
  }
});

document.addEventListener("input", (event) => {
  if (event.target.id === "destination-search") {
    renderSearchResults(event.target.value);
  }
});

document.addEventListener("change", async (event) => {
  if (event.target.id !== "qr-image-input" || !event.target.files?.[0]) {
    return;
  }

  const imageFile = event.target.files[0];
  const token = modalToken;
  const input = event.target;
  const feedback = document.querySelector("#qr-image-feedback");
  input.disabled = true;
  feedback.textContent = "Reading QR image…";
  feedback.classList.remove("is-error");

  try {
    if (scannerCleanup) {
      const cleanup = scannerCleanup;
      scannerCleanup = null;
      await cleanup();
    }

    const { scanQrImage } = await import("./qr-scanner.js");
    const node = await scanQrImage("qr-file-reader", imageFile, graph);
    if (modalToken !== token) {
      return;
    }
    confirmLocation(node.id, "qr");
    showToast(`Location confirmed at ${node.id} · ${node.name}`);
    void closeModal();
  } catch (error) {
    console.error("Could not read the selected QR image.", error);
    if (modalToken === token && feedback) {
      feedback.textContent = `${error.message} Choose another image, or close and reopen the scanner to use the camera.`;
      feedback.classList.add("is-error");
    }
  } finally {
    if (modalToken === token && input.isConnected) {
      input.disabled = false;
      input.value = "";
    }
  }
});

document.addEventListener("keydown", (event) => {
  if (event.target.id === "destination-search" && event.key === "Enter") {
    const firstResult = searchDestinations(graph, event.target.value, 1)[0];
    if (firstResult) {
      selectDestination(firstResult.id);
    } else if (event.target.value.trim()) {
      renderSearchResults(event.target.value);
    }
  }
  if (event.key === "Escape" && modalRoot.firstElementChild) {
    void closeModal();
  }
});

renderApp();

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("/sw.js").catch((error) => {
    console.error("Could not register the offline app shell.", error);
  });
}

function updateConnectionStatus() {
  const chip = document.querySelector("#connection-chip");
  if (!chip) {
    return;
  }
  const hasOfflineCopy = Boolean(navigator.serviceWorker?.controller);
  const label = navigator.onLine
    ? "ONLINE"
    : hasOfflineCopy
      ? "OFFLINE · SAVED"
      : "OFFLINE · KEEP OPEN";
  chip.className = `connection-chip ${navigator.onLine ? "is-online" : "is-offline"}`;
  chip.textContent = label;
}

window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("controllerchange", updateConnectionStatus);
}
updateConnectionStatus();
