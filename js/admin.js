function unlockAdmin() {
  if (document.getElementById("adminPassInput").value === CONFIG.ADMIN_PASS) {
    document.getElementById("admin-lock-box").style.display = "none";
    document.getElementById("admin-panel").style.display = "block";
    renderAdminPanel();
  } else {
    showToast("كلمة المرور غير صحيحة");
  }
}

function switchAdminTab(tab, el) {
  document.querySelectorAll("#admin-panel .sub-tab").forEach((t) => t.classList.remove("active"));
  el.classList.add("active");
  ["orders", "drivers", "offers", "pricing"].forEach((t) => {
    document.getElementById(`adm-tab-${t}`).style.display = t === tab ? "block" : "none";
  });
}

function renderAdminPanel() {
  document.getElementById("adm-total-orders").innerText = state.orders.length;
  document.getElementById("adm-active-orders").innerText = state.orders.filter(
    (o) => o.status !== "مكتمل" && o.status !== "ملغي"
  ).length;
  document.getElementById("adm-total-drivers").innerText = state.drivers.length;

  const rev = state.orders
    .filter((o) => o.status === "مكتمل")
    .reduce((sum, o) => sum + Number(o.price || 0), 0);
  document.getElementById("adm-revenue").innerText = rev + " ج";

  document.getElementById("admin-orders-list").innerHTML =
    state.orders
      .map(
        (o) => `
        <div class="order-item">
          <div style="display:flex; justify-content:space-between;">
            <strong>${o.id} | ${o.riderName} (${o.riderPhone})</strong>
            <span class="badge badge-active">${o.status}</span>
          </div>
          <div style="font-size:13px; margin:5px 0;">${o.vehicle} | من: ${o.pickupText} ← إلى: ${o.dropoffText} | <strong>${o.price} ج.م</strong></div>
          <div style="font-size:12px; color:var(--muted);">الكابتن: ${o.driverName || "لم يُعيّن بعد"}</div>
          <div style="display:flex; gap:6px; margin-top:8px;">
            <button class="btn btn-primary btn-sm" onclick="adminUpdateOrder('${o.id}', 'مكتمل')">تحديد كمكتمل</button>
            <button class="btn btn-danger btn-sm" onclick="adminUpdateOrder('${o.id}', 'ملغي')">إلغاء الطلب</button>
          </div>
        </div>`
      )
      .join("") || "لا توجد طلبات";

  document.getElementById("admin-drivers-list").innerHTML =
    state.drivers
      .map(
        (d) => `
        <div class="order-item" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div>
            <strong>${d.name}</strong> (${d.phone}) - <span style="color:var(--primary);">${d.vehicleType} | ${d.carModel}</span>
            <div style="font-size:12px; color:var(--muted);">المنطقة: ${d.area} | الحالة: ${d.approval} | إجمالي الشغل: ${d.earnings || 0} ج</div>
          </div>
          <div>
            ${
              d.approval !== "مفعل"
                ? `<button class="btn btn-primary btn-sm" onclick="toggleDriverApproval('${d.id}', 'مفعل')">تفعيل الكابتن</button>`
                : `<button class="btn btn-danger btn-sm" onclick="toggleDriverApproval('${d.id}', 'موقوف')">إيقاف</button>`
            }
          </div>
        </div>`
      )
      .join("") || "لا يوجد كباتن";

  document.getElementById("admin-offers-list").innerHTML = state.offers
    .map(
      (off) => `
      <div class="order-item" style="display:flex; justify-content:space-between; align-items:center;">
        <div><strong>${off.code}</strong> - خصم ${off.discount} ج (${off.title})</div>
        <button class="btn btn-danger btn-sm" onclick="deleteOffer('${off.code}')">حذف</button>
      </div>`
    )
    .join("");

  document.getElementById("set-basePrivate").value = state.settings.basePrivate;
  document.getElementById("set-kmPrivate").value = state.settings.kmPrivate;
  document.getElementById("set-baseTaxi").value = state.settings.baseTaxi;
  document.getElementById("set-kmTaxi").value = state.settings.kmTaxi;
  document.getElementById("set-baseEco").value = state.settings.baseEco;
  document.getElementById("set-kmEco").value = state.settings.kmEco;
}

async function adminUpdateOrder(orderId, status) {
  await apiCall({ action: "updateOrderStatus", orderId, status });
  showToast("تم تحديث حالة الطلب");
  loadData();
}

async function toggleDriverApproval(driverId, approval) {
  await apiCall({ action: "toggleDriverApproval", driverId, approval });
  showToast(`تم تغيير حالة الكابتن إلى: ${approval}`);
  loadData();
}

async function addOffer() {
  const code = document.getElementById("newOfferCode").value.trim();
  const discount = document.getElementById("newOfferDiscount").value;
  const title = document.getElementById("newOfferTitle").value.trim();
  if (!code || !discount || !title) return showToast("أكمل بيانات العرض");
  await apiCall({ action: "addOffer", code, discount, title });
  showToast("تم نشر العرض بنجاح!");
  loadData();
}

async function deleteOffer(code) {
  await apiCall({ action: "deleteOffer", code });
  showToast("تم حذف العرض");
  loadData();
}

async function saveSettings() {
  const payload = {
    action: "saveSettings",
    basePrivate: document.getElementById("set-basePrivate").value,
    kmPrivate: document.getElementById("set-kmPrivate").value,
    baseTaxi: document.getElementById("set-baseTaxi").value,
    kmTaxi: document.getElementById("set-kmTaxi").value,
    baseEco: document.getElementById("set-baseEco").value,
    kmEco: document.getElementById("set-kmEco").value
  };
  await apiCall(payload);
  showToast("تم حفظ التسعيرة الجديدة!");
  loadData();
}
