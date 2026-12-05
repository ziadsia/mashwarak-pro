const CONFIG = {
  SCRIPT_URL: "https://script.google.com/macros/s/AKfycbysD_lVR1Zm2xz_r4wprY6G4z6OobisqLJWiMFtHATnhSwRse-4yOvrrfvf22vTj8OBbw/exec",
  ADMIN_PASS: "123456", // غيّرها لباسوردك الخاص
  DEFAULT_CENTER: [29.3084, 30.8428], // مركز المحافظة
  REFRESH_INTERVAL: 8000 // تحديث أسرع كل 8 ثواني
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
  baseTripPrice: 25,
  customPrice: null, // لدعم السعر المقترح بأسلوب إندرايف
  finalPrice: 25,
  discountApplied: 0,
  appliedPromo: "",
  pickupLatLng: null,
  dropoffLatLng: null,
  mapMode: "pickup",
  currentDriver: null,
  lastPendingCount: 0
};

function showToast(msg) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.innerText = msg;
  t.classList.add("show");
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => {
    t.classList.remove("show");
  }, 3200);
}

// نغمة تنبيه خفيفة بدون ملفات خارجية
function playAlertSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(740, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(980, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.28);
  } catch (e) {}
}

async function apiCall(payload) {
  if (!CONFIG.SCRIPT_URL || CONFIG.SCRIPT_URL.includes("ضع_رابط")) {
    showToast("اضبط رابط السكريبت في js/config.js");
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
    const res = await fetch(`${CONFIG.SCRIPT_URL}?action=getInitialData&_t=${Date.now()}`);
    const data = await res.json();
    if (data.status === "success") {
      state.orders = data.orders || [];
      state.drivers = data.drivers || [];
      state.offers = data.offers || [];
      if (data.settings && data.settings.basePrivate) {
        state.settings = data.settings;
      }

      const pendingNow = state.orders.filter((o) => o.status === "قيد الانتظار").length;
      if (state.lastPendingCount > 0 && pendingNow > state.lastPendingCount) {
        playAlertSound();
        showToast("وصل طلب مشوار جديد!");
      }
      state.lastPendingCount = pendingNow;

      renderCurrentPage();
    }
  } catch (err) {
    console.error("Load error:", err);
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
