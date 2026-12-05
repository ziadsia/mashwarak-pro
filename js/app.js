let map, pickupMarker, dropoffMarker, routeLine, searchTimer;

function initMap() {
  map = L.map("map", { zoomControl: false }).setView(CONFIG.DEFAULT_CENTER, 14);
  L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
    attribution: "© OpenStreetMap © CARTO"
  }).addTo(map);

  map.on("click", function (e) {
    if (state.mapMode === "pickup") {
      setPickupPoint(e.latlng.lat, e.latlng.lng);
      setMapMode("dropoff");
    } else {
      setDropoffPoint(e.latlng.lat, e.latlng.lng);
    }
  });
}

function setMapMode(mode) {
  state.mapMode = mode;
  document.getElementById("mode-pickup").classList.toggle("active-pickup", mode === "pickup");
  document.getElementById("mode-dropoff").classList.toggle("active-dropoff", mode === "dropoff");
}

async function setPickupPoint(lat, lng, labelText = "") {
  state.pickupLatLng = [lat, lng];
  if (pickupMarker) map.removeLayer(pickupMarker);
  pickupMarker = L.circleMarker([lat, lng], {
    radius: 9,
    fillColor: "#10b981",
    color: "#ffffff",
    weight: 2.5,
    fillOpacity: 1
  }).addTo(map).bindPopup("نقطة الانطلاق").openPopup();

  if (labelText) {
    document.getElementById("pickupText").value = labelText;
  } else {
    const addr = await reverseGeocode(lat, lng);
    if (addr) document.getElementById("pickupText").value = addr;
  }
  calculateRoute();
}

async function setDropoffPoint(lat, lng, labelText = "") {
  state.dropoffLatLng = [lat, lng];
  if (dropoffMarker) map.removeLayer(dropoffMarker);
  dropoffMarker = L.circleMarker([lat, lng], {
    radius: 9,
    fillColor: "#f87171",
    color: "#ffffff",
    weight: 2.5,
    fillOpacity: 1
  }).addTo(map).bindPopup("الوجهة").openPopup();

  if (labelText) {
    document.getElementById("dropoffText").value = labelText;
  } else {
    const addr = await reverseGeocode(lat, lng);
    if (addr) document.getElementById("dropoffText").value = addr;
  }
  calculateRoute();
}

function locateUser() {
  if (!navigator.geolocation) return showToast("المتصفح لا يدعم GPS");
  showToast("جاري تحديد موقعك...");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      map.setView([latitude, longitude], 15);
      setPickupPoint(latitude, longitude);
      setMapMode("dropoff");
    },
    () => showToast("تعذر الوصول للموقع، اختر من الخريطة أو البحث")
  );
}

async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=ar`
    );
    const data = await res.json();
    return data.display_name ? data.display_name.split(",").slice(0, 3).join("، ") : "";
  } catch (e) {
    return "";
  }
}

function handlePlaceSearch(type) {
  clearTimeout(searchTimer);
  const inputId = type === "pickup" ? "pickupText" : "dropoffText";
  const listId = type === "pickup" ? "pickup-suggestions" : "dropoff-suggestions";
  const query = document.getElementById(inputId).value.trim();
  const listEl = document.getElementById(listId);

  if (query.length < 3) {
    listEl.style.display = "none";
    return;
  }

  searchTimer = setTimeout(async () => {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        query + " مصر"
      )}&accept-language=ar&limit=5`;
      const res = await fetch(url);
      const places = await res.json();

      if (!places.length) {
        listEl.style.display = "none";
        return;
      }

      listEl.innerHTML = places
        .map((p) => {
          const shortName = p.display_name.split(",").slice(0, 3).join("، ");
          return `<div class="suggestion-item" onclick="pickSearchPlace('${type}', ${p.lat}, ${p.lon}, '${shortName.replace(
            /'/g,
            ""
          )}')">${shortName}</div>`;
        })
        .join("");
      listEl.style.display = "block";
    } catch (e) {
      listEl.style.display = "none";
    }
  }, 350);
}

function pickSearchPlace(type, lat, lon, name) {
  const listId = type === "pickup" ? "pickup-suggestions" : "dropoff-suggestions";
  document.getElementById(listId).style.display = "none";
  map.setView([lat, lon], 15);
  if (type === "pickup") {
    setPickupPoint(lat, lon, name);
    setMapMode("dropoff");
  } else {
    setDropoffPoint(lat, lon, name);
  }
}

async function calculateRoute() {
  if (!state.pickupLatLng || !state.dropoffLatLng) return;
  const [lat1, lon1] = state.pickupLatLng;
  const [lat2, lon2] = state.dropoffLatLng;
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${lon1},${lat1};${lon2},${lat2}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      state.distanceKm = Math.max(1, Number((route.distance / 1000).toFixed(1)));
      state.durationMin = Math.max(3, Math.round(route.duration / 60));

      if (routeLine) map.removeLayer(routeLine);
      routeLine = L.geoJSON(route.geometry, {
        style: { color: "#10b981", weight: 5, opacity: 0.9 }
      }).addTo(map);
      map.fitBounds(routeLine.getBounds(), { padding: [32, 32] });
      updatePrices();
    }
  } catch (e) {
    console.error(e);
  }
}

function updatePrices() {
  const s = state.settings;
  const d = Number(state.distanceKm);
  const pPriv = Math.round(s.basePrivate + d * s.kmPrivate);
  const pTaxi = Math.round(s.baseTaxi + d * s.kmTaxi);
  const pEco = Math.round(s.baseEco + d * s.kmEco);

  document.getElementById("fare-private").innerText = pPriv + " ج";
  document.getElementById("fare-taxi").innerText = pTaxi + " ج";
  document.getElementById("fare-eco").innerText = pEco + " ج";

  let chosenBase = pPriv;
  if (state.selectedVehicle === "تاكسي") chosenBase = pTaxi;
  if (state.selectedVehicle === "اقتصادي") chosenBase = pEco;

  const offerInputVal = Number(document.getElementById("customFareInput")?.value || 0);
  const activeFare = offerInputVal > 0 ? offerInputVal : chosenBase;

  state.baseTripPrice = activeFare;
  state.finalPrice = Math.max(5, activeFare - state.discountApplied);

  document.getElementById("sum-dist").innerText = d + " كم";
  document.getElementById("sum-time").innerText = state.durationMin + " د";
  document.getElementById("sum-price").innerText = state.finalPrice + " ج.م";
}

function selectVehicle(type, el) {
  state.selectedVehicle = type;
  document.querySelectorAll(".fleet-item").forEach((c) => c.classList.remove("active"));
  el.classList.add("active");
  updatePrices();
}

function renderPromoBanner() {
  const activeOffer = state.offers.find((o) => o.status === "نشط");
  const area = document.getElementById("promo-area");
  if (activeOffer) {
    area.innerHTML = `
      <div class="promo-card">
        <div>
          <div style="font-size:13px; font-weight:800;">${activeOffer.title}</div>
          <div style="font-size:11px; color:var(--muted);">اضغط على الكود لتطبيقه فوراً</div>
        </div>
        <div class="promo-chip" onclick="copyPromo('${activeOffer.code}')">${activeOffer.code}</div>
      </div>`;
  } else {
    area.innerHTML = "";
  }
}

function copyPromo(code) {
  document.getElementById("promoInput").value = code;
  applyPromo();
}

function applyPromo() {
  const code = document.getElementById("promoInput").value.trim().toUpperCase();
  const found = state.offers.find((o) => o.code === code && o.status === "نشط");
  if (found) {
    state.discountApplied = Number(found.discount);
    state.appliedPromo = code;
    updatePrices();
    showToast(`تم خصم ${found.discount} جنيه!`);
  } else {
    showToast("الكود غير صحيح أو منتهي");
  }
}

async function submitOrder() {
  const name = document.getElementById("riderName").value.trim();
  const phone = document.getElementById("riderPhone").value.trim();
  const pickupText = document.getElementById("pickupText").value.trim();
  const dropoffText = document.getElementById("dropoffText").value.trim();

  if (!name || !phone || !pickupText || !dropoffText) {
    return showToast("أكمل بياناتك ونقطة الانطلاق والوجهة");
  }

  const btn = document.getElementById("btn-order");
  btn.disabled = true;
  btn.innerText = "جاري البحث عن كابتن...";

  const payload = {
    action: "createOrder",
    riderName: name,
    riderPhone: phone,
    vehicle: state.selectedVehicle,
    pickupText,
    pickupCoords: state.pickupLatLng ? state.pickupLatLng.join(",") : "",
    dropoffText,
    dropoffCoords: state.dropoffLatLng ? state.dropoffLatLng.join(",") : "",
    distance: state.distanceKm,
    price: state.finalPrice,
    promoCode: state.appliedPromo
  };

  const res = await apiCall(payload);
  btn.disabled = false;
  btn.innerText = "اطلب الكابتن الآن";

  if (res && res.status === "success") {
    localStorage.setItem("lastOrderId", res.orderId);
    showToast("تم إرسال طلبك! جاري توصيلك بأقرب كابتن");
    loadData();
  }
}

function renderRiderTracking() {
  const lastId = localStorage.getItem("lastOrderId");
  if (!lastId) return;
  const order = state.orders.find((o) => o.id === lastId);
  if (!order) return;

  const badgeClass =
    order.status === "مكتمل" ? "st-done" : order.status === "جاري التنفيذ" ? "st-run" : "st-wait";

  const driverBox = order.driverName
    ? `<div style="margin-top:10px; padding:12px; border-radius:14px; background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.35);">
         <div style="font-weight:800; color:#34d399;">الكابتن في طريقه إليك: ${order.driverName}</div>
         <div style="margin-top:6px;">
           <a href="tel:${order.driverPhone}" class="btn btn-primary btn-sm">اتصال بالكابتن (${order.driverPhone})</a>
         </div>
       </div>`
    : `<div style="margin-top:8px; font-size:13px; color:var(--warning);">جاري البحث عن كابتن قريب... سيتم تحديث الحالة تلقائياً</div>`;

  const card = document.getElementById("rider-tracking-card");
  card.style.display = "block";
  document.getElementById("rider-tracking-content").innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center;">
      <strong>طلب #${order.id}</strong>
      <span class="status-badge ${badgeClass}">${order.status}</span>
    </div>
    <div style="font-size:13px; color:var(--muted); margin-top:6px;">
      ${order.pickupText} ← ${order.dropoffText} • <strong>${order.price} ج.م</strong>
    </div>
    ${driverBox}
  `;
}
