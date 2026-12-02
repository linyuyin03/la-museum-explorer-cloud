// LA Museum & Aquarium Explorer — Project 5
// Data loads live from LA County's public ArcGIS REST service (no copy is stored in this repository).
const serviceUrl = "https://public.gis.lacounty.gov/public/rest/services/LACounty_Dynamic/LMS_Data_Public/MapServer/6";
const baseWhere = "cat2 = 'Museums and Aquariums'";
const fields = ["OBJECTID", "name", "addrln1", "city", "zip", "url", "description", "latitude", "longitude"];
const NO_CITY = "__none__";

const statusElement = document.getElementById("status");
const citySelect = document.getElementById("city-filter");
const nameInput = document.getElementById("name-search");
const nearButton = document.getElementById("near-me");
const resetButton = document.getElementById("reset");
const listElement = document.getElementById("venue-list");
const listCount = document.getElementById("list-count");
const listPanel = document.getElementById("list-panel");

let allVenues = [];      // graphics returned by queryFeatures
let userPoint = null;    // { latitude, longitude } once the user taps "Near me"

// Collapse the list on small screens so the map stays visible.
if (window.matchMedia("(max-width: 760px)").matches) listPanel.open = false;

function text(value) {
  return value == null || String(value).trim() === "" ? "" : String(value).trim();
}

function websiteHref(raw) {
  const value = text(raw);
  if (!value) return "";
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function directionsHref(attributes) {
  return `https://www.google.com/maps/dir/?api=1&destination=${attributes.latitude},${attributes.longitude}`;
}

// Great-circle distance in kilometres.
function distanceKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

function formatDistance(km) {
  const miles = km * 0.621371;
  return miles < 10 ? `${miles.toFixed(1)} mi` : `${Math.round(miles)} mi`;
}

function buildPopup(feature) {
  const attributes = feature.graphic.attributes;
  const wrapper = document.createElement("div");
  const details = document.createElement("dl");
  details.className = "venue-details";
  details.style.cssText = "margin:0;";
  const address = [text(attributes.addrln1), text(attributes.city), text(attributes.zip)].filter(Boolean).join(", ");
  const rows = [
    ["Address", address],
    ["About", text(attributes.description)]
  ];
  for (const [label, value] of rows) {
    if (label === "About" && !value) continue;
    const term = document.createElement("dt");
    term.textContent = label;
    term.style.cssText = "font-weight:700;margin-top:10px;";
    const description = document.createElement("dd");
    description.textContent = value || "Not provided by source";
    description.style.cssText = "margin:3px 0 0;line-height:1.5;";
    details.append(term, description);
  }
  wrapper.append(details);

  const links = document.createElement("p");
  links.className = "popup-links";
  // The popup renders inside a shadow root, so page CSS does not reach it: style inline.
  links.style.cssText = "display:flex;gap:18px;margin:14px 0 0;font-weight:600;";
  const site = websiteHref(attributes.url);
  if (site) {
    const a = document.createElement("a");
    a.href = site;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = "Website";
    links.append(a);
  }
  const directions = document.createElement("a");
  directions.href = directionsHref(attributes);
  directions.target = "_blank";
  directions.rel = "noopener noreferrer";
  directions.textContent = "Directions";
  links.append(directions);
  wrapper.append(links);
  return wrapper;
}

try {
  const [FeatureLayer, Graphic] = await Promise.all([
    $arcgis.import("@arcgis/core/layers/FeatureLayer.js"),
    $arcgis.import("@arcgis/core/Graphic.js")
  ]);
  const viewElement = document.querySelector("arcgis-map");
  await viewElement.viewOnReady();

  const museums = new FeatureLayer({
    url: serviceUrl,
    title: "Museums and aquariums",
    outFields: fields,
    minScale: 0,
    maxScale: 0,
    definitionExpression: baseWhere,
    renderer: {
      type: "simple",
      symbol: {
        type: "simple-marker",
        style: "circle",
        color: "#7545eb",
        size: 10,
        outline: { color: "#ffffff", width: 1.25 }
      }
    },
    popupTemplate: {
      title: "{name}",
      outFields: fields,
      content: buildPopup
    }
  });

  viewElement.map.add(museums);
  const layerView = await viewElement.whenLayerView(museums);

  // One live query brings every venue to the browser so the list, filter and distance sort run client-side.
  const result = await museums.queryFeatures({
    where: baseWhere,
    outFields: fields,
    returnGeometry: true,
    outSpatialReference: viewElement.spatialReference
  });
  allVenues = result.features
    .map((graphic) => {
      graphic.popupTemplate = museums.popupTemplate;
      return graphic;
    })
    .sort((a, b) => text(a.attributes.name).localeCompare(text(b.attributes.name)));

  // City dropdown, built from the data itself.
  const cityCounts = new Map();
  for (const venue of allVenues) {
    const city = text(venue.attributes.city) || NO_CITY;
    cityCounts.set(city, (cityCounts.get(city) || 0) + 1);
  }
  const cities = [...cityCounts.keys()].filter((c) => c !== NO_CITY).sort();
  for (const city of cities) citySelect.add(new Option(`${city} (${cityCounts.get(city)})`, city));
  if (cityCounts.has(NO_CITY)) citySelect.add(new Option(`City not listed (${cityCounts.get(NO_CITY)})`, NO_CITY));

  const userLayerGraphic = new Graphic({
    symbol: { type: "simple-marker", style: "circle", color: "#1f7ae0", size: 12, outline: { color: "#ffffff", width: 2 } }
  });

  function currentMatches() {
    const city = citySelect.value;
    const query = nameInput.value.trim().toLowerCase();
    let matches = allVenues.filter((venue) => {
      const venueCity = text(venue.attributes.city) || NO_CITY;
      if (city && venueCity !== city) return false;
      if (query && !text(venue.attributes.name).toLowerCase().includes(query)) return false;
      return true;
    });
    if (userPoint) {
      matches = matches
        .map((venue) => ({ venue, km: distanceKm(userPoint, venue.attributes) }))
        .sort((a, b) => a.km - b.km)
        .map(({ venue, km }) => {
          venue.__km = km;
          return venue;
        });
    }
    return matches;
  }

  async function showVenue(venue) {
    await viewElement.goTo({ target: venue.geometry, zoom: Math.max(viewElement.zoom, 14) });
    viewElement.openPopup({ features: [venue], location: venue.geometry });
  }

  function renderList(matches) {
    listElement.replaceChildren();
    for (const venue of matches) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      const name = document.createElement("span");
      name.className = "venue-name";
      name.textContent = text(venue.attributes.name) || "Unnamed venue";
      const meta = document.createElement("span");
      meta.className = "venue-meta";
      const parts = [text(venue.attributes.city) || "City not listed"];
      if (userPoint && venue.__km != null) parts.unshift(formatDistance(venue.__km));
      meta.textContent = parts.join(" · ");
      button.append(name, meta);
      button.addEventListener("click", () => showVenue(venue));
      item.append(button);
      listElement.append(item);
    }
    if (!matches.length) {
      const empty = document.createElement("li");
      empty.className = "empty";
      empty.textContent = "No venues match. Try another city or name.";
      listElement.append(empty);
    }
    listCount.textContent = `${matches.length} of ${allVenues.length} venues${userPoint ? ", nearest first" : ""}`;
  }

  async function applyFilters({ zoom = true } = {}) {
    const matches = currentMatches();
    const filtered = matches.length !== allVenues.length;
    layerView.filter = filtered ? { objectIds: matches.map((v) => v.attributes.OBJECTID) } : null;
    renderList(matches);
    statusElement.textContent = `${matches.length} of ${allVenues.length} venues shown | Live from LA County`;
    if (zoom && filtered && matches.length) {
      const target = matches.length === 1 ? { target: matches[0].geometry, zoom: 14 } : matches.map((v) => v.geometry);
      await viewElement.goTo(target).catch(() => {});
    }
  }

  let searchTimer;
  citySelect.addEventListener("change", () => applyFilters());
  nameInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => applyFilters(), 250);
  });

  nearButton.addEventListener("click", () => {
    if (!("geolocation" in navigator)) {
      statusElement.textContent = "This browser cannot share a location.";
      return;
    }
    nearButton.disabled = true;
    nearButton.textContent = "Locating…";
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        userPoint = { latitude: position.coords.latitude, longitude: position.coords.longitude };
        userLayerGraphic.geometry = { type: "point", latitude: userPoint.latitude, longitude: userPoint.longitude };
        viewElement.graphics.remove(userLayerGraphic);
        viewElement.graphics.add(userLayerGraphic);
        nearButton.disabled = false;
        nearButton.textContent = "Near me ✓";
        listPanel.open = true;
        await applyFilters({ zoom: false });
        const nearest = currentMatches().slice(0, 3).map((v) => v.geometry);
        await viewElement.goTo([userLayerGraphic.geometry, ...nearest]).catch(() => {});
      },
      (error) => {
        nearButton.disabled = false;
        nearButton.textContent = "Near me";
        statusElement.textContent = error.code === error.PERMISSION_DENIED
          ? "Location permission was declined, so the list stays alphabetical."
          : "Your location could not be found. Try again outdoors or on Wi-Fi.";
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  });

  resetButton.addEventListener("click", async () => {
    citySelect.value = "";
    nameInput.value = "";
    userPoint = null;
    viewElement.graphics.remove(userLayerGraphic);
    nearButton.textContent = "Near me";
    viewElement.closePopup();
    await applyFilters({ zoom: false });
    await viewElement.goTo({ center: [-118.25, 34.05], zoom: 9 }).catch(() => {});
  });

  for (const control of [citySelect, nameInput, nearButton, resetButton]) control.disabled = false;
  await applyFilters({ zoom: false });
} catch (error) {
  statusElement.dataset.state = "error";
  statusElement.textContent = "The map could not load. Refresh this page or check the data source link.";
  console.error("Museum map loading error:", error);
}
