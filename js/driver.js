function toggleDriverAuth(mode, el) {
  document.querySelectorAll("#driver-auth-box .tab-pill").forEach((t) => t.classList.remove("active"));
  el.classList.add("active");
  document.getElementById("driver-login-form").style.display = mode === "login" ? "block" : "none";
  document.getElementById("driver-reg-form").style.display = mode === "register" ? "block" : "none";
}

async function registerDriver() {
  const payload = {
    action: "registerDriver",
    name: document.getElementById("regName").value.trim(),
    phone: document.getElementById("regPhone").value.trim(),
    pin: document.getElementById("regPin").value.trim(),
    vehicleType: document.getElementById("regVehicleType").value,
    carModel: document.getElementById("regCarModel").value.trim(),
    area: document.getElementById("regArea").value.trim()
  };

  if (!payload.name || !payload.phone || !payload.pin) {
    return showToast("أكمل البيانات الأساسية");
  }

  const res = await apiCall(payload);
  if (res && res.status === "success") {
    showToast("تم إرسال طلبك! سيتم تفعيله قريباً");
    loadData();
  }
}

function loginDriver() {
  const phone = document.getElementById("drvLoginPhone").value.trim();
  const pin = document.getElementById("drvLoginPin").value.trim();
  const drv = state.drivers.find((d) => String(d.phone) === phone && String(d.pin) === pin);

  if (!drv) return showToast("بيانات الدخول غير صحيحة");
  if (drv.approval !== "مفعل") return showToast("حسابك قيد المراجعة حالياً");

  state.currentDriver = drv;
  localStorage.setItem("savedDriverPhone", phone);
  document.getElementById("driver-auth-box").style.display = "none";
  document.getElementById("driver-dashboard").style.display = "block";
  renderDriverDashboard();
}

function logoutDriver() {
  state.currentDriver = null;
  localStorage.removeItem("savedDriverPhone");
  document.getElementById("driver-auth-box").style.display = "block";
  document.getElementById("driver-dashboard").style.display = "none";
}

function renderDriverDashboard() {
  const drv = state.drivers.find((d) => d.id === state.currentDriver.id) || state.currentDriver;
  state.currentDriver = drv;

  document.getElementById("drv-welcome").innerText = `كابتن ${drv.name} • ${drv.vehicleType}`;
  document.getElementById("drv-status-text").innerText = `الحالة: ${drv.onlineStatus}`;
  document.getElementById("drv-earnings").innerText = `${drv.earnings || 0} ج`;

  const myOrders = state.orders.filter((o) => String(o.driverPhone) === String(drv.phone));
  document.getElementById("drv-trips-count").innerText = myOrders.filter((o) => o.status === "مكتمل").length;

  const available = state.orders.filter((o) => o.status === "قيد الانتظار");
  const availBox = document.getElementById("driver-available-orders");
  availBox.innerHTML = available.length
    ? available
        .map(
          (o) => `
          <div class="trip-box">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong style="font-size:15px; color:var(--primary);">${o.price} ج.م • ${o.vehicle}</strong>
              <span class="status-badge st-wait">${o.distance} كم</span>
            </div>
            <div style="font-size:13px; margin:8px 0; line-height:1.6;">
              <div><strong>من:</strong> ${o.pickupText}</div>
              <div><strong>إلى:</strong> ${o.dropoffText}</div>
            </div>
            <button class="btn btn-primary btn-sm" onclick="acceptOrder('${o.id}')">قبول الرحلة</button>
          </div>`
        )
        .join("")
    : `<p style="color:var(--muted); font-size:13px;">لا توجد رحلات متاحة الآن</p>`;

  const myBox = document.getElementById("driver-my-orders");
  myBox.innerHTML = myOrders.length
    ? myOrders
        .map((o) => {
          const navLink = o.pickupCoords
            ? `https://www.google.com/maps/dir/?api=1&destination=${o.pickupCoords}`
            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.pickupText)}`;
          const badgeCls = o.status === "مكتمل" ? "st-done" : "st-run";
          return `
            <div class="trip-box">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>${o.riderName} (${o.riderPhone})</strong>
                <span class="status-badge ${badgeCls}">${o.status}</span>
              </div>
              <div style="font-size:13px; margin:6px 0;">${o.pickupText} ← ${o.dropoffText} • <strong>${o.price} ج.م</strong></div>
              ${
                o.status === "جاري التنفيذ"
                  ? `<div style="display:flex; gap:8px; margin-top:8px; flex-wrap:wrap;">
                       <a href="tel:${o.riderPhone}" class="btn btn-secondary btn-sm">اتصال</a>
                       <a href="${navLink}" target="_blank" class="btn btn-secondary btn-sm">الملاحة</a>
                       <button class="btn btn-primary btn-sm" onclick="completeOrder('${o.id}')">إنهاء الرحلة</button>
                     </div>`
                  : ""
              }
            </div>`;
        })
        .join("")
    : `<p style="color:var(--muted); font-size:13px;">لا توجد رحلات مسجلة لك بعد.</p>`;
}

async function acceptOrder(orderId) {
  const res = await apiCall({
    action: "acceptOrder",
    orderId,
    driverName: state.currentDriver.name,
    driverPhone: state.currentDriver.phone
  });
  if (res && res.status === "success") {
    showToast("تم قبول الرحلة! تواصل مع العميل");
    loadData();
  } else {
    showToast(res ? res.message : "حدث خطأ");
    loadData();
  }
}

async function completeOrder(orderId) {
  const res = await apiCall({
    action: "completeOrder",
    orderId,
    driverPhone: state.currentDriver.phone
  });
  if (res && res.status === "success") {
    showToast("تم إنهاء الرحلة وتسجيل قيمتها!");
    loadData();
  }
}

async function toggleDriverOnline() {
  const nextStatus = state.currentDriver.onlineStatus === "متاح" ? "مشغول" : "متاح";
  await apiCall({
    action: "toggleDriverOnline",
    driverId: state.currentDriver.id,
    onlineStatus: nextStatus
  });
  showToast(`الحالة الآن: ${nextStatus}`);
  loadData();
}
