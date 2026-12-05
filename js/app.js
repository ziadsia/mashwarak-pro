let map, pickupMarker, dropoffMarker, routeLine;

function initMap() {
  map = L.map("map").setView(CONFIG.DEFAULT_CENTER, 14);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap"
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
  document.getElementById("btn-set-pickup").classList.toggle("active-pickup", mode === "pickup");
  document.getElementById("btn-set-dropoff").classList.toggle("active-dropoff", mode === "dropoff");
}

async function setPickupPoint(lat, lng) {
  state.pickupLatLng = [lat, lng];
  if (pickupMarker) map.removeLayer(pickupMarker);
  pickupMarker = L.marker([lat, lng]).addTo(map).bindPopup("نقطة الانطلاق").openPopup();
  const addr = await reverseGeocode(lat, lng);
  if (addr) document.getElementById("pickupText").value = addr;
  calculateRoute();
}

async function setDropoffPoint(lat, lng) {
  state.dropoffLatLng = [lat, lng];
  if (dropoffMarker) map.removeLayer(dropoffMarker);
  dropoffMarker = L.marker([lat, lng]).addTo(map).bindPopup("نقطة الوصول").openPopup();
  const addr = await reverseGeocode(lat, lng);
  if (addr) document.getElementById("dropoffText").value = addr;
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
    () => showToast("تعذر الوصول للموقع، حدده يدوياً على الخريطة")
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
      state.distanceKm = Math.max(1, (route.distance / 1000).toFixed(1));
      state.durationMin = Math.max(3, Math.round(route.duration / 60));

      if (routeLine) map.removeLayer(routeLine);
      routeLine = L.geoJSON(route.geometry, { style: { color: "#10b981", weight: 5 } }).addTo(map);
      map.fitBounds(routeLine.getBounds(), { padding: [30, 30] });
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

  document.getElementById("price-private").innerText = pPriv + " ج";
  document.getElementById("price-taxi").innerText = pTaxi + " ج";
  document.getElementById("price-eco").innerText = pEco + " ج";

  let rawPrice = pPriv;
  if (state.selectedVehicle === "تاكسي") rawPrice = pTaxi;
  if (state.selectedVehicle === "اقتصادي") rawPrice = pEco;

  state.finalPrice = Math.max(5, rawPrice - state.discountApplied);
  document.getElementById("disp-dist").innerText = d + " كم";
  document.getElementById("disp-time").innerText = state.durationMin + " دقيقة";
  document.getElementById("disp-price").innerText = state.finalPrice + " ج.م";
}

function selectVehicle(type, el) {
  state.selectedVehicle = type;
  document.querySelectorAll(".v-card").forEach((c) => c.classList.remove("selected"));
  el.classList.add("selected");
  updatePrices();
}

function renderPromoBanner() {
  const activeOffer = state.offers.find((o) => o.status === "نشط");
  const area = document.getElementById("promo-area");
  if (activeOffer) {
    area.innerHTML = `
      <div class="promo-banner">
        <div><strong>عرض خاص:</strong> ${activeOffer.title}</div>
        <div class="promo-code-badge" onclick="copyPromo('${activeOffer.code}')">${activeOffer.code}</div>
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
    showToast(`تم تطبيق خصم ${found.discount} جنيه!`);
  } else {
    showToast("كود الخصم غير صحيح أو منتهي");
  }
}

async function submitOrder() {
  const name = document.getElementById("riderName").value.trim();
  const phone = document.getElementById("riderPhone").value.trim();
  const pickupText = document.getElementById("pickupText").value.trim();
  const dropoffText = document.getElementById("dropoffText").value.trim();

  if (!name || !phone || !pickupText || !dropoffText) {
    return showToast("من فضلك أكمل بيانات الاسم والموبايل والعنوان");
  }

  const btn = document.getElementById("btn-order");
  btn.disabled = true;
  btn.innerText = "جاري إرسال طلبك للكباتن...";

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
  btn.innerText = "تأكيد وطلب الكابتن الآن";

  if (res && res.status === "success") {
    localStorage.setItem("lastOrderId", res.orderId);
    showToast("تم إرسال طلبك بنجاح! جاري البحث عن أقرب كابتن...");
    loadData();
  }
}

function renderRiderTracking() {
  const lastId = localStorage.getItem("lastOrderId");
  if (!lastId) return;
  const order = state.orders.find((o) => o.id === lastId);
  if (!order) return;

  const card = document.getElementById("rider-tracking-card");
  card.style.display = "block";
  const driverHtml = order.driverName
    ? `<div style="margin-top:8px; padding:10px; background:rgba(16,185,129,0.1); border-radius:10px;">
         <strong>الكابتن:</strong> ${order.driverName} | <strong>الموبايل:</strong> <a href="tel:${order.driverPhone}" style="color:#34d399;">${order.driverPhone}</a>
       </div>`
    : `<div style="color:#fbbf24; margin-top:6px;">في انتظار قبول أقرب كابتن...</div>`;

  document.getElementById("rider-tracking-info").innerHTML = `
    <div><strong>رقم الطلب:</strong> ${order.id} | <strong>الحالة:</strong> <span class="badge badge-active">${order.status}</span></div>
    <div style="font-size:13px; color:var(--muted); margin-top:4px;">من: ${order.pickupText} ← إلى: ${order.dropoffText} (${order.price} ج.م)</div>
    ${driverHtml}
  `;
}
