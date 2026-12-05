const CONFIG = {
  SCRIPT_URL: "https://script.google.com/macros/s/AKfycbysD_lVR1Zm2xz_r4wprY6G4z6OobisqLJWiMFtHATnhSwRse-4yOvrrfvf22vTj8OBbw/exec",
  ADMIN_PASS: "123456",
  DEFAULT_CENTER: [29.3084, 30.8428],
  REFRESH_INTERVAL: 15000
};

const state = {
  orders: [],
  drivers: [],
  offers: [],
  settings: {
    basePrivate: 15,
    kmPrivate: 5,
    baseTaxi: 12,
    kmTaxi: 4,
    baseEco: 8,
    kmEco: 3
  },
  selectedVehicle: "ملاكي",
  distanceKm: 3.0,
  durationMin: 8,
  finalPrice: 25,
  discountApplied: 0,
  appliedPromo: "",
  pickupLatLng: null,
  dropoffLatLng: null,
  mapMode: "pickup",
  currentDriver: null
};

function showToast(msg) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.innerText = msg;
  t.style.display = "block";
  setTimeout(() => {
    t.style.display = "none";
  }, 3200);
}

async function apiCall(payload) {
  if (!CONFIG.SCRIPT_URL || CONFIG.SCRIPT_URL.includes("ضع_رابط")) {
    showToast("يرجى ضبط رابط Google Apps Script في ملف js/config.js");
    return null;
  }
  const res = await fetch(CONFIG.SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });
  return await res.json();
}

async function loadData() {
  if (!CONFIG.SCRIPT_URL || CONFIG.SCRIPT_URL.includes("ضع_رابط")) return;
  try {
    const res = await fetch(`${CONFIG.SCRIPT_URL}?action=getInitialData`);
    const data = await res.json();
    if (data.status === "success") {
      state.orders = data.orders || [];
      state.drivers = data.drivers || [];
      state.offers = data.offers || [];
      if (data.settings && data.settings.basePrivate) {
        state.settings = data.settings;
      }
      renderCurrentPage();
    }
  } catch (err) {
    console.error("Error loading data:", err);
  }
}

function renderCurrentPage() {
  if (document.getElementById("map")) {
    updatePrices();
    renderPromoBanner();
    renderRiderTracking();
  }
  if (document.getElementById("driver-dashboard") && state.currentDriver) {
    renderDriverDashboard();
  }
  if (document.getElementById("admin-panel")) {
    renderAdminPanel();
  }
}
