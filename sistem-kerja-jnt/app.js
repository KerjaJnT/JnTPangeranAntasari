(() => {
  "use strict";

  const STORAGE_KEY = "sistem_kerja_jnt_mdp_v1";
  const STORAGE_KEY_DELIVERY = "sistem_kerja_jnt_delivery_v1";
  const AUTH_STORAGE_KEY = "sistem_kerja_jnt_tab_sessions_v1";
  const AUTH_SALT = "jnt_mdp_salt:";
  const ACCOUNT_HASHES = {
    GUDANG: "91acb6ccd4367c32e1515b14cc63075bfe2d84dc9bacf8b132b459bb146575f3",
    PIC: "42aa61045ca38b72bbfeae530114fc3393d7fc64fa7ff1f93efda0a26e7239ca"
  };

  const SHIFTS = [
    { id: "SUBUH", label: "SUBUH", hint: "03:00 – 07:59" },
    { id: "PAGI", label: "PAGI", hint: "08:00 – 11:59" },
    { id: "SIANG", label: "SIANG", hint: "12:00 – 16:59" },
    { id: "MALAM", label: "MALAM", hint: "17:00 – 02:59" }
  ];

  const MONTHS_ID = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  const DEFAULT_TASKS = [
    // SUBUH
    { id: "subuh_1", shift: "SUBUH", title: "FOTO MOBIL" },
    { id: "subuh_2", shift: "SUBUH", title: "CEK PPS" },
    { id: "subuh_3", shift: "SUBUH", title: "CEK MONITOR PU" },
    { id: "subuh_4", shift: "SUBUH", title: "CEK MONITOR KIRIM" },
    { id: "subuh_5", shift: "SUBUH", title: "CEK ARBITRASE 2 HARI" },
    { id: "subuh_6", shift: "SUBUH", title: "CEK KONFIRMASI RETUR" },
    { id: "subuh_7", shift: "SUBUH", title: "CEK FOLLOW UP PLATFORM" },
    { id: "subuh_8", shift: "SUBUH", title: "CLEARKAN HASIL AUDIT H-1 (MALAM TADI)" },
    { id: "subuh_9", shift: "SUBUH", title: "LAPORAN BAGING STAY 1" },
    { id: "subuh_10", shift: "SUBUH", title: "CEK CCTV SS" },
    { id: "subuh_11", shift: "SUBUH", title: "CEK TPTW NORMAL DAN RETUR" },

    // PAGI
    { id: "pagi_1", shift: "PAGI", title: "KEBERSIHAN" },
    { id: "pagi_2", shift: "PAGI", title: "FOTO GUDANG" },
    { id: "pagi_3", shift: "PAGI", title: "CEK STUCK SAMPAI" },
    { id: "pagi_4", shift: "PAGI", title: "CEK PAKET STUCK 1-7 HARI" },
    { id: "pagi_5", shift: "PAGI", title: "CEK KONFIRMASI RETUR DAN TEMPEL RETURAN SBLM STAY 2" },

    // SIANG
    { id: "siang_1", shift: "SIANG", title: "FOTO GUDANG" },
    { id: "siang_2", shift: "SIANG", title: "CEK STUCK SAMPAI" },
    { id: "siang_3", shift: "SIANG", title: "CEK STUCK SAMPAI STAY 2" },

    // MALAM
    { id: "malam_1", shift: "MALAM", title: "AUDIT" },
    { id: "malam_2", shift: "MALAM", title: "INVENTORY" },
    { id: "malam_3", shift: "MALAM", title: "CEK MONITOR PU" },
    { id: "malam_4", shift: "MALAM", title: "CEK MONITOR KIRIM" },
    { id: "malam_5", shift: "MALAM", title: "CEK ARBITRASE 2 HARI" },
    { id: "malam_6", shift: "MALAM", title: "CEK KONFIRMASI RETUR" },
    { id: "malam_7", shift: "MALAM", title: "CEK FOLLOW UP PLATFORM" }
  ];

  const now = new Date();
  const state = {
    sessions: loadSessions(),
    activeModule: "kerja", // "kerja" | "mdp" | "pic"
    kerjaTab: "monitor-delivery", // "monitor-delivery" | "menu-lainnya"
    mdpView: "checklist",
    picView: "settings",
    view: "checklist",
    year: now.getFullYear(),
    month: now.getMonth(), // 0-indexed
    day: now.getDate(),
    shiftFilter: "ALL",
    searchQuery: "",
    matrixShiftFilter: "ALL",
    reportShift: "ALL",
    activeNoteTaskId: null,
    editingTaskId: null,
    data: loadStorage(),
    md: loadDeliveryState()
  };

  function getWitaTimeLabel() {
    try {
      const parts = new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Makassar",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).format(new Date()).replace(".", ":");
      return `${parts} WITA`;
    } catch {
      return `${getNowTimeStr()} WITA`;
    }
  }

  function loadDeliveryState() {
    const fallback = {
      rows: [],
      dateRange: "",
      reportDate: "",
      dpName: "",
      agentName: "",
      reportTime: getWitaTimeLabel(),
      search: "",
      category: "ALL",
      sort: "DELIVERY_DESC",
      filterTtdPos: false,
      filterAktif: false,
      filterOff: false,
      filterBelowTarget: false,
      targetPct: 89,
      waLabelMode: "CODE",
      outputTab: "table"
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY_DELIVERY);
      if (raw) {
        const p = JSON.parse(raw);
        if (Array.isArray(p.rows)) {
          return { ...fallback, ...p, reportTime: p.reportTime || fallback.reportTime };
        }
      }
    } catch {
      // ignore storage read error
    }
    return fallback;
  }

  function saveDeliveryState() {
    try {
      localStorage.setItem(STORAGE_KEY_DELIVERY, JSON.stringify({
        rows: state.md.rows,
        dateRange: state.md.dateRange,
        reportDate: state.md.reportDate,
        dpName: state.md.dpName,
        agentName: state.md.agentName,
        reportTime: state.md.reportTime,
        targetPct: state.md.targetPct,
        waLabelMode: state.md.waLabelMode
      }));
    } catch {
      // ignore storage write error
    }
  }

  function loadSessions() {
    try {
      // Hapus sesi lama di localStorage agar tidak terbuka otomatis tanpa PW
      localStorage.removeItem("sistem_kerja_jnt_auth_v1");
      localStorage.removeItem("sistem_kerja_jnt_sessions_v2");
      const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return { mdp: Boolean(p.mdp), pic: Boolean(p.pic) };
      }
    } catch {
      // ignore storage read errors
    }
    return { mdp: false, pic: false };
  }

  function saveSessions() {
    try {
      sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state.sessions));
    } catch {
      // ignore storage write errors
    }
  }

  function isModuleUnlocked(mod = state.activeModule) {
    if (mod === "kerja") return true;
    if (mod === "mdp") return Boolean(state.sessions.mdp);
    if (mod === "pic") return Boolean(state.sessions.pic);
    return false;
  }

  function isPic() {
    return state.activeModule === "pic" && Boolean(state.sessions.pic);
  }

  function requirePic() {
    if (!isPic()) {
      showToast("Akses khusus menu PIC");
      return false;
    }
    return true;
  }

  // Pure-JS SHA-256 fallback so login works on https://, http://, and file://
  function sha256HexSync(ascii) {
    const rightRotate = (val, amount) => (val >>> amount) | (val << (32 - amount));
    const utf8 = unescape(encodeURIComponent(ascii));
    const bitLen = utf8.length * 8;
    const totalWords = (((bitLen + 64) >> 9) << 4) + 16;
    const words = new Array(totalWords).fill(0);
    const hash = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const k = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    for (let i = 0; i < utf8.length; i++) {
      words[i >> 2] |= utf8.charCodeAt(i) << ((3 - (i % 4)) * 8);
    }
    words[bitLen >> 5] |= 0x80 << (24 - (bitLen % 32));
    words[totalWords - 1] = bitLen;

    for (let j = 0; j < words.length; j += 16) {
      const w = words.slice(j, j + 16);
      let [a, b, c, d, e, f, g, h] = hash;
      for (let i = 0; i < 64; i++) {
        if (i >= 16) {
          const s0 = rightRotate(w[i - 15], 7) ^ rightRotate(w[i - 15], 18) ^ (w[i - 15] >>> 3);
          const s1 = rightRotate(w[i - 2], 17) ^ rightRotate(w[i - 2], 19) ^ (w[i - 2] >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
        const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + k[i] + w[i]) | 0;
        const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      const vals = [a, b, c, d, e, f, g, h];
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + vals[i]) | 0;
    }
    return hash.map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
  }

  function verifyPassword(role, password) {
    const expected = ACCOUNT_HASHES[role];
    if (!expected) return false;
    return sha256HexSync(AUTH_SALT + password) === expected;
  }

  function updateLoginScreenCopy() {
    const logo = document.getElementById("loginLogo");
    const title = document.getElementById("loginTitle");
    const sub = document.getElementById("loginSubtitle");
    const submitBtn = document.getElementById("btnLoginSubmit");
    const pwInput = document.getElementById("loginPassword");
    const errEl = document.getElementById("loginError");

    if (state.activeModule === "pic") {
      if (logo) logo.textContent = "PIC";
      if (title) title.textContent = "MASUK MENU PIC";
      if (sub) sub.textContent = "Khusus PIC • Mengubah, menambah & mengelola semua data";
      if (submitBtn) submitBtn.textContent = "Masuk ke Menu PIC";
      if (pwInput) pwInput.placeholder = "Masukkan password PIC";
    } else {
      if (logo) logo.textContent = "MDP";
      if (title) title.textContent = "MASUK MENU MDP";
      if (sub) sub.textContent = "Khusus Gudang / MDP • Centang tugas & lihat rekap";
      if (submitBtn) submitBtn.textContent = "Masuk ke Menu MDP";
      if (pwInput) pwInput.placeholder = "Masukkan password MDP";
    }
    if (pwInput) pwInput.value = "";
    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = "";
    }
  }

  function applyAuthState() {
    switchModule(state.activeModule, true);
  }

  function logout() {
    if (state.activeModule === "mdp") {
      state.sessions.mdp = false;
      saveSessions();
      showToast("Keluar dari menu MDP");
    } else if (state.activeModule === "pic") {
      state.sessions.pic = false;
      saveSessions();
      showToast("Keluar dari menu PIC");
    }
    closeNoteModal();
    document.getElementById("addTaskModal").hidden = true;
    applyAuthState();
  }

  function loadStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          profile: {
            locationName: parsed.profile?.locationName || "",
            picName: parsed.profile?.picName || ""
          },
          tasks: Array.isArray(parsed.tasks) && parsed.tasks.length > 0
            ? parsed.tasks
            : cloneDefaultTasks(),
          records: parsed.records && typeof parsed.records === "object"
            ? parsed.records
            : {}
        };
      }
    } catch (e) {
      console.warn("Gagal membaca localStorage:", e);
    }
    return {
      profile: { locationName: "", picName: "" },
      tasks: cloneDefaultTasks(),
      records: {}
    };
  }

  function cloneDefaultTasks() {
    return DEFAULT_TASKS.map((t) => ({ ...t }));
  }

  function saveStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    } catch (e) {
      showToast("Gagal menyimpan ke perangkat");
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getDaysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
  }

  function getDateKey(year = state.year, month = state.month, day = state.day) {
    const mm = String(month + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    return `${year}-${mm}-${dd}`;
  }

  function getNowTimeStr() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  function getDayRecord(dateKey) {
    return state.data.records[dateKey] || {};
  }

  function isTaskChecked(dateKey, taskId) {
    const rec = getDayRecord(dateKey)[taskId];
    return Boolean(rec && rec.checked);
  }

  function toggleTask(taskId, dayOverride = null) {
    const targetDay = dayOverride ?? state.day;
    const dateKey = getDateKey(state.year, state.month, targetDay);
    if (!state.data.records[dateKey]) {
      state.data.records[dateKey] = {};
    }
    const existing = state.data.records[dateKey][taskId];
    if (existing && existing.checked) {
      state.data.records[dateKey][taskId] = {
        ...existing,
        checked: false,
        time: ""
      };
    } else {
      state.data.records[dateKey][taskId] = {
        checked: true,
        time: getNowTimeStr(),
        pic: (existing && existing.pic) || state.data.profile.picName || "",
        note: (existing && existing.note) || ""
      };
    }
    saveStorage();
    renderAll();
  }

  function showToast(msg) {
    const toast = document.getElementById("toast");
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toast.classList.remove("show");
    }, 2100);
  }

  function initPeriodSelectors() {
    const selMonth = document.getElementById("selectMonth");
    const selYear = document.getElementById("selectYear");

    selMonth.innerHTML = MONTHS_ID.map((m, idx) =>
      `<option value="${idx}">${escapeHtml(m)}</option>`
    ).join("");
    selMonth.value = String(state.month);

    const currentYear = new Date().getFullYear();
    const years = [currentYear - 1, currentYear, currentYear + 1];
    selYear.innerHTML = years.map((y) => `<option value="${y}">${y}</option>`).join("");
    selYear.value = String(state.year);

    selMonth.addEventListener("change", () => {
      state.month = Number(selMonth.value);
      const maxDays = getDaysInMonth(state.year, state.month);
      if (state.day > maxDays) state.day = maxDays;
      renderAll();
    });

    selYear.addEventListener("change", () => {
      state.year = Number(selYear.value);
      const maxDays = getDaysInMonth(state.year, state.month);
      if (state.day > maxDays) state.day = maxDays;
      renderAll();
    });
  }

  function renderHeader() {
    const sub = document.getElementById("headerBranchText");
    const loc = state.data.profile.locationName.trim();

    if (state.activeModule === "kerja") {
      sub.textContent = "Menu: KERJA (Tanpa Password)";
    } else if (state.activeModule === "pic") {
      sub.textContent = loc ? `MENU PIC • ${loc}` : "Menu: PIC (Kelola Penuh)";
    } else {
      sub.textContent = loc ? `MENU MDP • ${loc}` : "Menu: MDP (Hanya Centang)";
    }

    const mdpBtn = document.getElementById("btnTopModMdp");
    if (mdpBtn) {
      mdpBtn.textContent = state.sessions.mdp ? "MDP" : "MDP 🔒";
    }
    const picBtn = document.getElementById("btnTopModPic");
    if (picBtn) {
      picBtn.textContent = state.sessions.pic ? "PIC" : "PIC 🔒";
    }

    const chipLabel = document.getElementById("periodChipLabel");
    if (chipLabel) {
      chipLabel.textContent = state.activeModule === "pic" ? "KELOLA PIC" : "KERJA MDP";
    }

    const badge = document.getElementById("headerRoleBadge");
    if (badge) {
      const inPic = state.activeModule === "pic";
      badge.textContent = inPic ? "PIC" : "MDP";
      badge.classList.toggle("role-pic", inPic);
    }
  }

  function renderDateStrip() {
    const strip = document.getElementById("dateStrip");
    const maxDays = getDaysInMonth(state.year, state.month);
    const totalTasks = state.data.tasks.length;
    const todayNow = new Date();
    const isCurrentMonthYear =
      todayNow.getFullYear() === state.year && todayNow.getMonth() === state.month;

    let html = "";
    for (let d = 1; d <= maxDays; d++) {
      const key = getDateKey(state.year, state.month, d);
      const rec = getDayRecord(key);
      let doneCount = 0;
      for (const task of state.data.tasks) {
        if (rec[task.id]?.checked) doneCount++;
      }
      const cls = ["date-pill"];
      if (d === state.day) cls.push("active");
      if (isCurrentMonthYear && d === todayNow.getDate()) cls.push("is-today");
      if (totalTasks > 0 && doneCount === totalTasks) cls.push("has-full");
      else if (doneCount > 0) cls.push("has-partial");

      html += `
        <button type="button" class="${cls.join(" ")}" data-day="${d}" role="tab" aria-selected="${d === state.day}">
          <span class="day-num">${d}</span>
          <span class="day-dot"></span>
        </button>
      `;
    }
    strip.innerHTML = html;

    strip.querySelectorAll(".date-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.day = Number(btn.dataset.day);
        renderAll();
      });
    });

    const activePill = strip.querySelector(".date-pill.active");
    if (activePill) {
      activePill.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }

  function renderChecklistProgress() {
    const dateKey = getDateKey();
    const rec = getDayRecord(dateKey);
    const total = state.data.tasks.length;
    let done = 0;
    for (const t of state.data.tasks) {
      if (rec[t.id]?.checked) done++;
    }
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    document.getElementById("activeDateLabel").textContent =
      `Tanggal ${state.day} ${MONTHS_ID[state.month]} ${state.year}`;
    document.getElementById("dailyPercentBadge").textContent = `${done}/${total} (${pct}%)`;
    document.getElementById("dailyProgressFill").style.width = `${pct}%`;

    const subText = document.getElementById("progressSubText");
    if (done === 0) subText.textContent = "Belum ada tugas dicentang hari ini";
    else if (done === total) subText.textContent = "Mantap! Semua tugas MDP selesai";
    else subText.textContent = `${total - done} tugas lagi belum selesai`;
  }

  function renderShiftTabs() {
    const wrap = document.getElementById("shiftTabs");
    const dateKey = getDateKey();
    const rec = getDayRecord(dateKey);

    const allTotal = state.data.tasks.length;
    const allDone = state.data.tasks.filter((t) => rec[t.id]?.checked).length;

    let html = `
      <button type="button" class="shift-pill ${state.shiftFilter === "ALL" ? "active" : ""}" data-shift="ALL">
        Semua <span class="cnt">${allDone}/${allTotal}</span>
      </button>
    `;

    for (const s of SHIFTS) {
      const list = state.data.tasks.filter((t) => t.shift === s.id);
      const done = list.filter((t) => rec[t.id]?.checked).length;
      html += `
        <button type="button" class="shift-pill ${state.shiftFilter === s.id ? "active" : ""}" data-shift="${s.id}">
          ${escapeHtml(s.label)} <span class="cnt">${done}/${list.length}</span>
        </button>
      `;
    }

    wrap.innerHTML = html;
    wrap.querySelectorAll(".shift-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.shiftFilter = btn.dataset.shift;
        renderShiftTabs();
        renderChecklistGroups();
      });
    });

    const btnCheckShift = document.getElementById("btnCheckShift");
    btnCheckShift.textContent = state.shiftFilter === "ALL"
      ? "Centang Semua"
      : `Centang ${state.shiftFilter}`;
  }

  function renderChecklistGroups() {
    const container = document.getElementById("checklistContainer");
    const dateKey = getDateKey();
    const rec = getDayRecord(dateKey);
    const q = state.searchQuery.trim().toLowerCase();

    const targetShifts = state.shiftFilter === "ALL"
      ? SHIFTS
      : SHIFTS.filter((s) => s.id === state.shiftFilter);

    let html = "";
    let totalShown = 0;

    for (const shift of targetShifts) {
      const shiftTasks = state.data.tasks.filter((t) => {
        if (t.shift !== shift.id) return false;
        if (q && !t.title.toLowerCase().includes(q)) return false;
        return true;
      });
      if (shiftTasks.length === 0) continue;

      totalShown += shiftTasks.length;
      const doneCount = shiftTasks.filter((t) => rec[t.id]?.checked).length;

      html += `
        <div class="shift-group">
          <div class="shift-group-header shift-${shift.id}">
            <div class="shift-group-title">
              <span>${escapeHtml(shift.label)}</span>
              <span class="shift-time-hint">${escapeHtml(shift.hint)}</span>
            </div>
            <span class="shift-group-count">${doneCount}/${shiftTasks.length}</span>
          </div>
          <div class="task-list">
      `;

      for (const task of shiftTasks) {
        const entry = rec[task.id] || {};
        const isDone = Boolean(entry.checked);
        const hasNote = Boolean((entry.note && entry.note.trim()) || (entry.pic && entry.pic.trim()));

        html += `
          <div class="task-item ${isDone ? "done" : ""}">
            <div class="task-toggle-area" data-task-id="${escapeHtml(task.id)}" role="checkbox" aria-checked="${isDone}" tabindex="0">
              <div class="check-circle">
                ${isDone ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>` : ""}
              </div>
              <div class="task-content">
                <div class="task-title">${escapeHtml(task.title)}</div>
                ${(isDone && entry.time) || entry.pic || entry.note ? `
                  <div class="task-meta">
                    ${isDone && entry.time ? `<span class="meta-badge time">${escapeHtml(entry.time)}</span>` : ""}
                    ${entry.pic ? `<span class="meta-badge">PIC: ${escapeHtml(entry.pic)}</span>` : ""}
                    ${entry.note ? `<span class="meta-badge">${escapeHtml(entry.note)}</span>` : ""}
                  </div>
                ` : ""}
              </div>
            </div>
            ${isPic() ? `
            <button type="button" class="btn-note ${hasNote ? "has-note" : ""}" data-note-id="${escapeHtml(task.id)}" title="Tambah catatan / PIC">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 20h9"></path>
                <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
              </svg>
            </button>
            ` : ""}
          </div>
        `;
      }

      html += `</div></div>`;
    }

    if (totalShown === 0) {
      html = `<div class="empty-state">Tidak ada tugas MDP yang cocok dengan pencarian.</div>`;
    }

    container.innerHTML = html;

    container.querySelectorAll(".task-toggle-area").forEach((el) => {
      el.addEventListener("click", () => {
        toggleTask(el.dataset.taskId);
      });
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleTask(el.dataset.taskId);
        }
      });
    });

    container.querySelectorAll(".btn-note").forEach((btn) => {
      btn.addEventListener("click", () => {
        openNoteModal(btn.dataset.noteId);
      });
    });
  }

  function renderMatrixTable() {
    const table = document.getElementById("mdpMatrixTable");
    const monthName = MONTHS_ID[state.month].toUpperCase();
    const maxDaysInMonth = getDaysInMonth(state.year, state.month);

    document.getElementById("matrixSubtitle").textContent =
      `Bulan ${MONTHS_ID[state.month]} ${state.year} • Ketuk kotak tanggal untuk centang`;

    let thead = `
      <thead>
        <tr class="row-month">
          <th class="col-task">DAFTAR KERJA MDP</th>
          <th colspan="31">${escapeHtml(monthName)} ${state.year}</th>
        </tr>
        <tr class="row-days">
          <th class="col-task">PEKERJAAN</th>
    `;

    for (let d = 1; d <= 31; d++) {
      thead += `<th>${d}</th>`;
    }
    thead += `</tr></thead>`;

    const targetShifts = state.matrixShiftFilter === "ALL"
      ? SHIFTS
      : SHIFTS.filter((s) => s.id === state.matrixShiftFilter);

    let tbody = `<tbody>`;
    for (const shift of targetShifts) {
      const tasks = state.data.tasks.filter((t) => t.shift === shift.id);
      if (tasks.length === 0) continue;

      tbody += `
        <tr class="shift-banner-row">
          <td class="col-task">${escapeHtml(shift.label)}</td>
          <td colspan="31"></td>
        </tr>
      `;

      for (const task of tasks) {
        tbody += `<tr><td class="col-task">${escapeHtml(task.title)}</td>`;
        for (let d = 1; d <= 31; d++) {
          const validDay = d <= maxDaysInMonth;
          const dateKey = getDateKey(state.year, state.month, d);
          const checked = validDay && isTaskChecked(dateKey, task.id);
          const cls = ["day-cell", d % 2 === 1 ? "col-odd" : "col-even"];
          if (d === state.day) cls.push("col-today");
          if (checked) cls.push("checked");

          if (!validDay) {
            tbody += `<td class="${cls.join(" ")}" style="opacity:0.35;cursor:not-allowed">-</td>`;
          } else {
            tbody += `<td class="${cls.join(" ")}" data-day="${d}" data-task-id="${escapeHtml(task.id)}">${checked ? "✓" : ""}</td>`;
          }
        }
        tbody += `</tr>`;
      }
    }
    tbody += `</tbody>`;

    table.innerHTML = thead + tbody;

    table.querySelectorAll("td.day-cell[data-task-id]").forEach((cell) => {
      cell.addEventListener("click", () => {
        const d = Number(cell.dataset.day);
        const taskId = cell.dataset.taskId;
        toggleTask(taskId, d);
      });
    });
  }

  function buildWhatsAppText(shiftScope = "ALL") {
    const dateKey = getDateKey();
    const rec = getDayRecord(dateKey);
    const loc = state.data.profile.locationName.trim();
    const pic = state.data.profile.picName.trim();

    const lines = [];
    lines.push(`*LAPORAN KERJA MDP - J&T*`);
    if (loc) lines.push(`Lokasi: ${loc}`);
    lines.push(`Tanggal: ${state.day} ${MONTHS_ID[state.month]} ${state.year}`);
    if (pic) lines.push(`PIC: ${pic}`);
    lines.push("");

    const targetShifts = shiftScope === "ALL"
      ? SHIFTS
      : SHIFTS.filter((s) => s.id === shiftScope);

    let grandTotal = 0;
    let grandDone = 0;

    for (const shift of targetShifts) {
      const list = state.data.tasks.filter((t) => t.shift === shift.id);
      if (list.length === 0) continue;
      const done = list.filter((t) => rec[t.id]?.checked).length;
      grandTotal += list.length;
      grandDone += done;

      lines.push(`*[${shift.label}]* (${done}/${list.length})`);
      for (const task of list) {
        const entry = rec[task.id];
        const mark = entry?.checked ? "✅" : "⬜";
        let detail = "";
        if (entry?.checked && entry.time) detail += ` (${entry.time})`;
        if (entry?.note) detail += ` - ${entry.note}`;
        lines.push(`${mark} ${task.title}${detail}`);
      }
      lines.push("");
    }

    const pct = grandTotal > 0 ? Math.round((grandDone / grandTotal) * 100) : 0;
    lines.push(`Total Selesai: *${grandDone}/${grandTotal} (${pct}%)*`);
    return lines.join("\n");
  }

  function renderReportView() {
    const dateKey = getDateKey();
    const rec = getDayRecord(dateKey);
    document.getElementById("reportDateTitle").textContent =
      `${state.day} ${MONTHS_ID[state.month]} ${state.year}`;

    const grid = document.getElementById("reportShiftGrid");
    grid.innerHTML = SHIFTS.map((shift) => {
      const list = state.data.tasks.filter((t) => t.shift === shift.id);
      const done = list.filter((t) => rec[t.id]?.checked).length;
      const pct = list.length > 0 ? Math.round((done / list.length) * 100) : 0;
      return `
        <div class="shift-stat-card">
          <div class="name">${escapeHtml(shift.label)}</div>
          <div class="val">${done}/${list.length}</div>
          <div class="bar"><span style="width:${pct}%"></span></div>
        </div>
      `;
    }).join("");

    document.getElementById("waPreviewText").value = buildWhatsAppText(state.reportShift);
    const restoreWrap = document.getElementById("restoreBackupWrap");
    if (restoreWrap) restoreWrap.hidden = !isPic();
  }

  function renderSettingsView() {
    const roleText = document.getElementById("settingsRoleText");
    const roleDesc = document.getElementById("settingsRoleDesc");
    const gudangNotice = document.getElementById("gudangLockNotice");
    const picSection = document.getElementById("picManagementSection");

    if (isPic()) {
      roleText.textContent = "PIC (Akses Penuh)";
      roleDesc.textContent = "Dapat mengubah, menambah, dan mengelola seluruh data MDP.";
      gudangNotice.hidden = true;
      picSection.hidden = false;
    } else {
      roleText.textContent = "GUDANG (Hanya Centang)";
      roleDesc.textContent = "Hanya dapat mencentang tugas dan melihat/menyalin rekap.";
      gudangNotice.hidden = false;
      picSection.hidden = true;
      return;
    }

    document.getElementById("inputLocationName").value = state.data.profile.locationName;
    document.getElementById("inputPicName").value = state.data.profile.picName;

    const listEl = document.getElementById("manageTaskList");
    listEl.innerHTML = state.data.tasks.map((t) => `
      <div class="manage-task-row">
        <div class="manage-task-info">
          <span class="manage-shift-tag">${escapeHtml(t.shift)}</span>
          <div class="manage-task-name">${escapeHtml(t.title)}</div>
        </div>
        <div class="manage-task-actions">
          <button type="button" class="btn-edit-task" data-edit-id="${escapeHtml(t.id)}" title="Ubah tugas">Ubah</button>
          <button type="button" class="btn-del-task" data-del-id="${escapeHtml(t.id)}" title="Hapus tugas">&times;</button>
        </div>
      </div>
    `).join("");

    listEl.querySelectorAll(".btn-edit-task").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!requirePic()) return;
        openTaskModal(btn.dataset.editId);
      });
    });

    listEl.querySelectorAll(".btn-del-task").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!requirePic()) return;
        const id = btn.dataset.delId;
        const target = state.data.tasks.find((t) => t.id === id);
        if (!target) return;
        if (confirm(`Hapus tugas "${target.title}" dari shift ${target.shift}?`)) {
          state.data.tasks = state.data.tasks.filter((t) => t.id !== id);
          saveStorage();
          renderAll();
          showToast("Tugas dihapus");
        }
      });
    });
  }

  function openTaskModal(editTaskId = null) {
    if (!requirePic()) return;
    state.editingTaskId = editTaskId;
    const modalTitle = document.getElementById("addTaskModalTitle");
    const saveBtn = document.getElementById("btnAddTaskSave");
    const shiftSel = document.getElementById("newTaskShift");
    const titleInp = document.getElementById("newTaskTitle");

    if (editTaskId) {
      const task = state.data.tasks.find((t) => t.id === editTaskId);
      if (!task) return;
      modalTitle.textContent = "Ubah Tugas MDP";
      saveBtn.textContent = "Simpan Perubahan";
      shiftSel.value = task.shift;
      titleInp.value = task.title;
    } else {
      modalTitle.textContent = "Tambah Tugas MDP";
      saveBtn.textContent = "Tambah Tugas";
      shiftSel.value = "SUBUH";
      titleInp.value = "";
    }
    document.getElementById("addTaskModal").hidden = false;
  }

  function openNoteModal(taskId) {
    if (!requirePic()) return;
    const task = state.data.tasks.find((t) => t.id === taskId);
    if (!task) return;
    state.activeNoteTaskId = taskId;

    const entry = getDayRecord(getDateKey())[taskId] || {};
    document.getElementById("noteModalTaskName").textContent = task.title;
    document.getElementById("noteModalTaskMeta").textContent =
      `Shift ${task.shift} • ${state.day} ${MONTHS_ID[state.month]} ${state.year}`;
    document.getElementById("notePicInput").value = entry.pic || state.data.profile.picName || "";
    document.getElementById("noteTextInput").value = entry.note || "";

    document.getElementById("noteModal").hidden = false;
  }

  function closeNoteModal() {
    state.activeNoteTaskId = null;
    document.getElementById("noteModal").hidden = true;
  }

  function copyTextToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast(successMsg))
        .catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand("copy");
      showToast(successMsg);
    } catch {
      showToast("Gagal menyalin teks");
    }
    document.body.removeChild(ta);
  }

  function exportCsv() {
    const maxDays = getDaysInMonth(state.year, state.month);
    const monthName = MONTHS_ID[state.month].toUpperCase();
    const rows = [];

    const header = ["SHIFT", "DAFTAR KERJA MDP"];
    for (let d = 1; d <= 31; d++) header.push(String(d));
    rows.push(header);

    for (const shift of SHIFTS) {
      const tasks = state.data.tasks.filter((t) => t.shift === shift.id);
      for (const task of tasks) {
        const row = [shift.label, task.title];
        for (let d = 1; d <= 31; d++) {
          if (d > maxDays) {
            row.push("");
          } else {
            const key = getDateKey(state.year, state.month, d);
            row.push(isTaskChecked(key, task.id) ? "V" : "");
          }
        }
        rows.push(row);
      }
    }

    const csvContent = "\uFEFF" + rows.map((r) =>
      r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
    ).join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    downloadBlob(blob, `KERJA_MDP_${monthName}_${state.year}.csv`);
    showToast("File CSV berhasil diunduh");
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function switchModule(modName) {
    const valid = modName === "kerja" || modName === "pic" ? modName : "mdp";
    state.activeModule = valid;

    const shell = document.getElementById("appShell");
    shell.setAttribute("data-module", state.activeModule);
    const unlocked = isModuleUnlocked(state.activeModule);
    shell.setAttribute("data-auth", unlocked ? "unlocked" : "locked");

    document.querySelectorAll(".top-mod-btn").forEach((btn) => {
      const active = btn.dataset.module === state.activeModule;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    const kerjaSubnav = document.getElementById("kerjaSubnav");
    if (kerjaSubnav) kerjaSubnav.hidden = state.activeModule !== "kerja";

    renderHeader();

    if (state.activeModule === "kerja") {
      document.querySelectorAll(".view").forEach((el) => {
        el.classList.toggle("active", el.id === "view-kerja");
      });
      switchKerjaTab(state.kerjaTab);
    } else if (!unlocked) {
      updateLoginScreenCopy();
    } else {
      const targetView = state.activeModule === "pic" ? state.picView : state.mdpView;
      switchView(targetView);
    }
  }

  function switchKerjaTab(tabName) {
    if (tabName === "template-kerja") state.kerjaTab = "template-kerja";
    else if (tabName === "tukar-shift") state.kerjaTab = "tukar-shift";
    else state.kerjaTab = "monitor-delivery";

    document.querySelectorAll(".kerja-sub-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.kerjaTab === state.kerjaTab);
    });
    document.querySelectorAll(".kerja-pane").forEach((pane) => {
      pane.classList.toggle("active", pane.id === `kerja-pane-${state.kerjaTab}`);
    });
    if (state.kerjaTab === "monitor-delivery") {
      renderMonitorDelivery();
    } else if (state.kerjaTab === "template-kerja") {
      renderTemplateKerja();
    } else if (state.kerjaTab === "tukar-shift") {
      renderTukarShift();
    }
  }

  function switchView(viewName) {
    if (state.activeModule === "kerja") return;
    if (viewName === "settings" && !isPic()) viewName = "checklist";
    state.view = viewName;
    if (state.activeModule === "pic") state.picView = viewName;
    else state.mdpView = viewName;

    document.querySelectorAll(".view").forEach((el) => {
      el.classList.toggle("active", el.id === `view-${viewName}`);
    });
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });
    renderActiveView();
  }

  function renderActiveView() {
    if (state.activeModule === "kerja") {
      if (state.kerjaTab === "monitor-delivery") renderMonitorDelivery();
      else if (state.kerjaTab === "template-kerja") renderTemplateKerja();
      else if (state.kerjaTab === "tukar-shift") renderTukarShift();
      return;
    }
    if (state.view === "checklist") {
      renderDateStrip();
      renderChecklistProgress();
      renderShiftTabs();
      renderChecklistGroups();
    } else if (state.view === "matrix") {
      renderMatrixTable();
    } else if (state.view === "report") {
      renderReportView();
    } else if (state.view === "settings") {
      renderSettingsView();
    }
  }

  function renderAll() {
    renderHeader();
    renderActiveView();
  }

  /* ======================================================================
     MODULE: KERJA -> MONITOR DELIVERY
  ====================================================================== */
  const SAMPLE_DELIVERY_TSV = [
    "Tanggal\tAgent\tDP Delivery\tKode Sprinter Delivery\tSprinter Delivery\tTotal Delivery\tTotal\tAda Foto TTD\tTidak Ada Foto TTD\tTotal\tAda Foto TTD\tTidak Ada Foto TTD\tJumlah AWB\tJumlah Inventory\tTinggal Gudang\tPaket Bermasalah\tBelum Input AWB\tRasio TTD",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t548142\tAkhmad Adhi Kurniawan\t150\t105\t12\t93\t0\t0\t0\t45\t42\t0\t45\t0\t70.00%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t548147\tYusuf Muhammad\t214\t175\t34\t141\t3\t3\t0\t36\t28\t0\t36\t0\t83.18%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t548148\tTarmiji Muhammad\t139\t121\t22\t99\t2\t2\t0\t16\t15\t0\t16\t0\t88.49%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t548155\tMuhammad Indra\t113\t97\t37\t60\t1\t1\t0\t15\t12\t0\t15\t0\t86.73%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t548157\tAhmad Khusairi\t120\t100\t15\t85\t2\t2\t0\t18\t12\t0\t18\t0\t85.00%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t548176\tAzhari Gt. Muhammad Rizky\t137\t114\t3\t111\t0\t0\t0\t23\t12\t0\t23\t0\t83.21%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t548182\tMuhammad Ibrahim\t156\t113\t1\t112\t0\t0\t0\t43\t39\t0\t43\t0\t72.44%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t548185\tAulia Rahman\t123\t87\t3\t84\t0\t0\t0\t36\t32\t0\t36\t0\t70.73%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t1022171\tMuhammad Dimas Wahyudi\t219\t190\t19\t171\t0\t0\t0\t29\t20\t0\t29\t0\t86.76%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t1038696\tMuhammad Aris\t90\t79\t20\t59\t0\t0\t0\t11\t8\t0\t11\t0\t87.78%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t1830491\tFauzan Wardani\t76\t61\t0\t61\t0\t0\t0\t15\t8\t0\t15\t0\t80.26%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t1831590\tM. Sam'ani\t168\t145\t4\t141\t0\t0\t0\t23\t18\t0\t23\t0\t86.31%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t2133394\tZulhilmi Muntaha\t194\t117\t18\t99\t0\t0\t0\t77\t67\t0\t77\t0\t60.31%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\t2133396\tMuhaimin Mughni\t129\t115\t1\t114\t0\t0\t0\t14\t7\t0\t14\t0\t89.15%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\tBDJ170012\tFajryianor .\t162\t135\t44\t91\t2\t2\t0\t25\t20\t0\t25\t0\t84.57%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\tLS0000469856\tM Iqbal Bdj17 Freelance IKP\t66\t64\t62\t2\t0\t0\t0\t2\t2\t0\t2\t0\t96.97%",
    "2026-12-10 00:00:00~2026-12-10 23:59:59\t27-BALIKPAPAN-巴厘巴板\tPANGERAN_ANTASARI\tLS0000469862\tAdi Tri Santoso Freelance IKP\t52\t46\t0\t46\t0\t0\t0\t6\t6\t0\t6\t0\t88.46%"
  ].join("\n");

  function toNum(val) {
    if (typeof val === "number") return Number.isFinite(val) ? val : 0;
    const cleaned = String(val ?? "").replace(/[^\d.-]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }

  function parseCsvLine(line, delimiter) {
    const out = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  }

  function splitSpaceSeparatedLine(line) {
    const m = line.match(
      /^(\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2}:\d{2})?(?:~\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2}:\d{2})?)?)\s+(\S+)\s+(\S+)\s+(\S+)\s+(.+?)\s+((?:\d+\s+){12}\d+(?:[.,]\d+)?%?)$/
    );
    if (!m) return null;
    const nums = m[6].trim().split(/\s+/);
    return [m[1], m[2], m[3], m[4], m[5].trim(), ...nums];
  }

  function parseRawDeliveryText(text) {
    const lines = String(text || "")
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const matrix = [];
    for (const line of lines) {
      if (line.includes("\t")) {
        matrix.push(line.split("\t").map((c) => c.trim()));
      } else if (line.includes(";")) {
        matrix.push(parseCsvLine(line, ";"));
      } else if (line.includes(",") && /^\d{4}-\d{2}-\d{2}|^"?Tanggal/i.test(line)) {
        matrix.push(parseCsvLine(line, ","));
      } else {
        const spaceCols = splitSpaceSeparatedLine(line);
        if (spaceCols) matrix.push(spaceCols);
      }
    }
    return parseDeliveryRows(matrix);
  }

  function parseDeliveryRows(matrix) {
    const parsedRows = [];
    let detectedRange = "";
    let detectedDate = "";
    let detectedDp = "";
    let detectedAgent = "";

    for (const rawCols of matrix) {
      if (!Array.isArray(rawCols) || rawCols.length < 7) continue;
      const cols = rawCols.map((c) => String(c ?? "").trim());
      const c0 = cols[0] || "";

      // Skip headers and total rows
      if (
        /^tanggal$/i.test(c0) ||
        /^total$/i.test(c0) ||
        /^jumlah/i.test(c0) ||
        /^agent$/i.test(cols[1] || "")
      ) {
        continue;
      }

      const looksLikeDate = /\d{4}-\d{2}-\d{2}/.test(c0);
      const code = cols[3] || "";
      const name = cols[4] || "";
      if (!looksLikeDate && !code) continue;

      const totalDelivery = toNum(cols[5]);
      const ttdNormal = toNum(cols[6]);
      const ttdNormalFoto = toNum(cols[7]);
      const ttdNormalNoFoto = toNum(cols[8]);
      const ttdRetur = toNum(cols[9]);
      const ttdReturFoto = toNum(cols[10]);
      const ttdReturNoFoto = toNum(cols[11]);
      const belumAwb = toNum(cols[12]);
      const belumInv = toNum(cols[13]);
      const tinggalGudang = toNum(cols[14]);
      const bermasalah = toNum(cols[15]);
      const belumInput = toNum(cols[16]);

      const totalTtdAll = ttdNormal + ttdRetur;
      let rasioPct = 0;
      if (totalDelivery > 0) {
        rasioPct = (totalTtdAll / totalDelivery) * 100;
      } else if (cols[17]) {
        const rawRatio = String(cols[17]).replace(",", ".").replace("%", "").trim();
        const numRatio = Number(rawRatio);
        if (Number.isFinite(numRatio)) {
          rasioPct = numRatio <= 1 && !String(cols[17]).includes("%") ? numRatio * 100 : numRatio;
        }
      }

      if (!detectedRange && c0) {
        detectedRange = c0.replace(/~/g, " ~ ");
        const dateMatch = c0.match(/(\d{4}-\d{2}-\d{2})/);
        if (dateMatch) detectedDate = dateMatch[1];
      }
      if (!detectedAgent && cols[1]) detectedAgent = cols[1];
      if (!detectedDp && cols[2]) detectedDp = cols[2].replace(/_/g, " ");

      const isFreelance = /freelance/i.test(name) || /^LS/i.test(code);
      parsedRows.push({
        tanggal: c0,
        agent: cols[1] || "",
        dp: (cols[2] || "").replace(/_/g, " "),
        kode: code,
        nama: name || code,
        kat: isFreelance ? "FREELANCE" : "SHIFT 1",
        totalDelivery,
        ttdNormal,
        ttdNormalFoto,
        ttdNormalNoFoto,
        ttdRetur,
        ttdReturFoto,
        ttdReturNoFoto,
        belumAwb,
        belumInv,
        tinggalGudang,
        bermasalah,
        belumInput,
        rasioPct
      });
    }

    return {
      rows: parsedRows,
      dateRange: detectedRange || "-",
      reportDate: detectedDate || getDateKey(),
      dpName: detectedDp || "PANGERAN ANTASARI",
      agentName: detectedAgent || ""
    };
  }

  function applyParsedDelivery(result) {
    if (!result.rows.length) {
      showToast("Data tidak terbaca. Pastikan format Report Delivery J&T benar.");
      return;
    }
    state.md.rows = result.rows;
    state.md.dateRange = result.dateRange;
    state.md.reportDate = result.reportDate;
    state.md.dpName = result.dpName;
    state.md.agentName = result.agentName;
    state.md.reportTime = getWitaTimeLabel();
    saveDeliveryState();
    renderMonitorDelivery();
    showToast(`${result.rows.length} sprinter berhasil diproses!`);
  }

  function handleMonitorFile(file) {
    if (!file) return;
    const ext = file.name.split(".").pop().toLowerCase();
    if (ext === "csv" || ext === "tsv" || ext === "txt") {
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || "");
        document.getElementById("mdRawInput").value = text;
        applyParsedDelivery(parseRawDeliveryText(text));
      };
      reader.readAsText(file);
      return;
    }

    if (typeof window.XLSX === "undefined") {
      showToast("Pembaca Excel (.xlsx) butuh koneksi internet. Gunakan tempel data / CSV.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const wb = window.XLSX.read(data, { type: "array" });
        const firstSheet = wb.Sheets[wb.SheetNames[0]];
        const matrix = window.XLSX.utils.sheet_to_json(firstSheet, { header: 1, raw: true });
        applyParsedDelivery(parseDeliveryRows(matrix));
      } catch (err) {
        console.error(err);
        showToast("Gagal membaca file Excel");
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function formatIdInt(num) {
    return Math.round(Number(num) || 0).toLocaleString("id-ID");
  }

  function formatIdPct(num) {
    return `${(Number(num) || 0).toFixed(2).replace(".", ",")}%`;
  }

  function getPctEmoji(pct) {
    if (pct >= 89) return "🟢";
    if (pct >= 70) return "🟡";
    if (pct >= 50) return "🟠";
    return "🔴";
  }

  function getFilteredDeliveryRows() {
    const q = state.md.search.trim().toLowerCase();
    const targetPct = Number(state.md.targetPct) || 89;

    let list = state.md.rows.filter((r) => {
      if (q && !r.kode.toLowerCase().includes(q) && !r.nama.toLowerCase().includes(q)) return false;
      if (state.md.category !== "ALL" && r.kat !== state.md.category) return false;
      if (state.md.filterTtdPos && r.rasioPct <= 0) return false;
      if (state.md.filterAktif && r.totalDelivery <= 0) return false;
      if (state.md.filterOff && r.totalDelivery > 0) return false;
      if (state.md.filterBelowTarget && r.rasioPct >= targetPct) return false;
      return true;
    });

    const sortMode = state.md.sort;
    list.sort((a, b) => {
      if (sortMode === "DELIVERY_DESC") return b.totalDelivery - a.totalDelivery || b.rasioPct - a.rasioPct;
      if (sortMode === "DELIVERY_ASC") return a.totalDelivery - b.totalDelivery;
      if (sortMode === "PCT_DESC") return b.rasioPct - a.rasioPct;
      if (sortMode === "PCT_ASC") return a.rasioPct - b.rasioPct;
      if (sortMode === "TTD_DESC") return b.ttdNormal - a.ttdNormal;
      if (sortMode === "BELUM_DESC") return b.belumAwb - a.belumAwb;
      if (sortMode === "NAME_ASC") return a.nama.localeCompare(b.nama);
      return 0;
    });
    return list;
  }

  function computeDeliveryTotals(rows) {
    let totalDelivery = 0;
    let totalTtdNormal = 0;
    let totalTtdRetur = 0;
    let totalBelum = 0;
    for (const r of rows) {
      totalDelivery += r.totalDelivery;
      totalTtdNormal += r.ttdNormal;
      totalTtdRetur += r.ttdRetur;
      totalBelum += r.belumAwb;
    }
    const totalTtdAll = totalTtdNormal + totalTtdRetur;
    const rasioPct = totalDelivery > 0 ? (totalTtdAll / totalDelivery) * 100 : 0;
    const targetPct = Number(state.md.targetPct) || 89;
    const targetPaketNeeded = Math.max(0, Math.round(totalDelivery * (targetPct / 100)) - totalTtdAll);
    return { totalDelivery, totalTtdNormal, totalTtdRetur, totalTtdAll, totalBelum, rasioPct, targetPaketNeeded };
  }

  function buildMonitorWaText(rows) {
    const totals = computeDeliveryTotals(rows);
    const dp = (state.md.dpName || "PANGERAN ANTASARI").toUpperCase();
    const dateStr = state.md.reportDate || getDateKey();
    const timeStr = state.md.reportTime || getWitaTimeLabel();
    const mode = state.md.waLabelMode || "CODE";

    const lines = [];
    lines.push(`📊 *REPORT DELIVERY ${dp}*`);
    lines.push(`📅 *${dateStr}* (${timeStr})`);
    lines.push("");
    lines.push("*SPRINTER DELIVERY:*");

    rows.forEach((r, idx) => {
      let label = r.kode;
      if (mode === "NAME") label = r.nama;
      else if (mode === "BOTH") label = `${r.kode} - ${r.nama}`;

      const pctText = formatIdPct(r.rasioPct);
      const emoji = getPctEmoji(r.rasioPct);
      lines.push(`${idx + 1}. *${label}*: ${formatIdInt(r.totalDelivery)} Paket (TTD: ${r.ttdNormal} | *${pctText}* ${emoji})`);
    });

    lines.push("----------------------------------------");
    lines.push(`📦 *TOTAL DELIVERY:* *${formatIdInt(totals.totalDelivery)} Paket*`);
    lines.push(`✍️ *TOTAL TTD:* *${totals.totalTtdNormal}* (*${formatIdPct(totals.rasioPct)}*)`);
    lines.push(`🎯 *TARGET PAKET TTD:* *${formatIdInt(totals.targetPaketNeeded)} Paket*`);
    return lines.join("\n");
  }

  function renderMonitorDelivery() {
    const hasRows = state.md.rows.length > 0;
    document.getElementById("mdActionBar").hidden = !hasRows;
    document.getElementById("mdFilterCard").hidden = !hasRows;
    document.getElementById("mdOutputCard").hidden = !hasRows;

    if (!hasRows) return;

    // Sync filter inputs
    document.getElementById("mdSearchInput").value = state.md.search;
    document.getElementById("mdCategoryFilter").value = state.md.category;
    document.getElementById("mdSortSelect").value = state.md.sort;
    document.getElementById("mdTargetPct").value = String(state.md.targetPct);
    document.getElementById("mdWaLabelMode").value = state.md.waLabelMode;
    document.getElementById("mdReportTime").value = state.md.reportTime;

    document.getElementById("btnMdTtdPos").classList.toggle("active", state.md.filterTtdPos);
    document.getElementById("btnMdAktif").classList.toggle("active", state.md.filterAktif);
    document.getElementById("btnMdOff").classList.toggle("active", state.md.filterOff);
    document.getElementById("btnMdBelowTarget").classList.toggle("active", state.md.filterBelowTarget);

    const rows = getFilteredDeliveryRows();
    const totals = computeDeliveryTotals(rows);

    document.getElementById("mdInlineSummary").textContent =
      `Total Delivery: ${formatIdInt(totals.totalDelivery)} | TTD: ${totals.totalTtdNormal} (${formatIdPct(totals.rasioPct)}) • ${rows.length} Sprinter`;

    document.getElementById("mdReportRange").textContent = state.md.dateRange || state.md.reportDate;
    document.getElementById("mdReportTimeLabel").textContent = state.md.reportTime;
    document.getElementById("mdReportDpLabel").textContent = (state.md.dpName || "PANGERAN ANTASARI").toUpperCase();

    const table = document.getElementById("mdReportTable");
    const thead = `
      <thead>
        <tr>
          <th rowspan="2">No</th>
          <th rowspan="2">Posisi</th>
          <th rowspan="2">Kode Sprinter</th>
          <th rowspan="2">Nama</th>
          <th rowspan="2">Kat</th>
          <th colspan="4">Delivery</th>
        </tr>
        <tr>
          <th>Jumlah Delivery</th>
          <th>TTD Normal</th>
          <th>TTD Retur</th>
          <th>Persentase</th>
        </tr>
      </thead>
    `;

    const tbody = rows.length
      ? `<tbody>` + rows.map((r, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td>Sprinter</td>
            <td class="cell-code">${escapeHtml(r.kode)}</td>
            <td class="cell-name">${escapeHtml(r.nama)}</td>
            <td class="cell-kat">${escapeHtml(r.kat)}</td>
            <td class="cell-num">${formatIdInt(r.totalDelivery)}</td>
            <td class="cell-num">${formatIdInt(r.ttdNormal)}</td>
            <td class="cell-num">${r.ttdRetur > 0 ? formatIdInt(r.ttdRetur) : "-"}</td>
            <td class="cell-pct">${formatIdPct(r.rasioPct)}</td>
          </tr>
        `).join("") + `</tbody>`
      : `<tbody><tr><td colspan="9">Tidak ada sprinter yang cocok dengan filter.</td></tr></tbody>`;

    const tfoot = `
      <tfoot>
        <tr>
          <td colspan="5">TOTAL</td>
          <td>${formatIdInt(totals.totalDelivery)}</td>
          <td>${formatIdInt(totals.totalTtdNormal)}</td>
          <td>${totals.totalTtdRetur > 0 ? formatIdInt(totals.totalTtdRetur) : "-"}</td>
          <td class="cell-pct-total">${formatIdPct(totals.rasioPct)}</td>
        </tr>
      </tfoot>
    `;

    table.innerHTML = thead + tbody + tfoot;
    document.getElementById("mdWaPreview").value = buildMonitorWaText(rows);
  }

  function exportMonitorCsv() {
    const rows = getFilteredDeliveryRows();
    if (!rows.length) return;
    const totals = computeDeliveryTotals(rows);

    const csvRows = [
      ["No", "Posisi", "Kode Sprinter", "Nama Sprinter", "Kategori", "Jumlah Delivery", "TTD Normal", "TTD Retur", "Belum TTD", "Persentase"]
    ];
    rows.forEach((r, idx) => {
      csvRows.push([
        idx + 1,
        "Sprinter",
        r.kode,
        r.nama,
        r.kat,
        r.totalDelivery,
        r.ttdNormal,
        r.ttdRetur,
        r.belumAwb,
        formatIdPct(r.rasioPct)
      ]);
    });
    csvRows.push(["TOTAL", "", "", "", "", totals.totalDelivery, totals.totalTtdNormal, totals.totalTtdRetur, totals.totalBelum, formatIdPct(totals.rasioPct)]);

    const csvText = "\uFEFF" + csvRows.map((row) =>
      row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")
    ).join("\r\n");

    const dpSlug = (state.md.dpName || "DP").replace(/\s+/g, "_");
    downloadBlob(new Blob([csvText], { type: "text/csv;charset=utf-8;" }), `REPORT_DELIVERY_${dpSlug}_${state.md.reportDate || getDateKey()}.csv`);
    showToast("File Excel (.csv) diunduh");
  }

  function downloadMonitorTableImage() {
    const rows = getFilteredDeliveryRows();
    if (!rows.length) return;
    const totals = computeDeliveryTotals(rows);

    const cols = [
      { label: "No", w: 42 },
      { label: "Posisi", w: 72 },
      { label: "Kode Sprinter", w: 120 },
      { label: "Nama", w: 215 },
      { label: "Kat", w: 84 },
      { label: "Jumlah Delivery", w: 108 },
      { label: "TTD Normal", w: 92 },
      { label: "TTD Retur", w: 80 },
      { label: "Persentase", w: 96 }
    ];
    const tableW = cols.reduce((s, c) => s + c.w, 0);
    const padX = 24;
    const headerH = 96;
    const theadH = 52;
    const rowH = 28;
    const footH = 30;
    const padBottom = 20;
    const width = tableW + padX * 2;
    const height = headerH + theadH + rows.length * rowH + footH + padBottom;

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    // Titles
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.font = "800 18px Arial, sans-serif";
    ctx.fillText("REPORT DELIVERY", width / 2, 28);
    ctx.font = "700 12px Arial, sans-serif";
    ctx.fillText(state.md.dateRange || state.md.reportDate, width / 2, 48);
    ctx.fillText(state.md.reportTime || getWitaTimeLabel(), width / 2, 65);
    ctx.font = "800 14px Arial, sans-serif";
    ctx.fillText((state.md.dpName || "PANGERAN ANTASARI").toUpperCase(), width / 2, 84);

    const drawCell = (x, y, w, h, text, bg, fg, bold = false, align = "center") => {
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);

      ctx.fillStyle = fg;
      ctx.font = `${bold ? "700" : "400"} 11.5px Arial, sans-serif`;
      ctx.textBaseline = "middle";
      ctx.textAlign = align;
      let label = String(text ?? "");
      while (ctx.measureText(label).width > w - 10 && label.length > 3) {
        label = label.slice(0, -4) + "...";
      }
      const tx = align === "left" ? x + 6 : x + w / 2;
      ctx.fillText(label, tx, y + h / 2);
    };

    // Table Header (2 rows)
    let curX = padX;
    const y0 = headerH;
    for (let i = 0; i < 5; i++) {
      drawCell(curX, y0, cols[i].w, theadH, cols[i].label, "#9db2ce", "#0f172a", true);
      curX += cols[i].w;
    }
    const deliveryGroupW = cols.slice(5).reduce((s, c) => s + c.w, 0);
    drawCell(curX, y0, deliveryGroupW, 24, "Delivery", "#9db2ce", "#0f172a", true);
    let subX = curX;
    for (let i = 5; i < cols.length; i++) {
      drawCell(subX, y0 + 24, cols[i].w, theadH - 24, cols[i].label, "#9db2ce", "#0f172a", true);
      subX += cols[i].w;
    }

    // Body rows
    rows.forEach((r, idx) => {
      const y = headerH + theadH + idx * rowH;
      let x = padX;
      drawCell(x, y, cols[0].w, rowH, idx + 1, "#ffffff", "#0f172a"); x += cols[0].w;
      drawCell(x, y, cols[1].w, rowH, "Sprinter", "#ffffff", "#0f172a"); x += cols[1].w;
      drawCell(x, y, cols[2].w, rowH, r.kode, "#f5d0d0", "#0f172a", true); x += cols[2].w;
      drawCell(x, y, cols[3].w, rowH, r.nama, "#ffffff", "#0f172a", false, "left"); x += cols[3].w;
      drawCell(x, y, cols[4].w, rowH, r.kat, "#ffffff", "#c2410c", true); x += cols[4].w;
      drawCell(x, y, cols[5].w, rowH, formatIdInt(r.totalDelivery), "#ffffff", "#0f172a", true); x += cols[5].w;
      drawCell(x, y, cols[6].w, rowH, formatIdInt(r.ttdNormal), "#ffffff", "#0f172a", true); x += cols[6].w;
      drawCell(x, y, cols[7].w, rowH, r.ttdRetur > 0 ? formatIdInt(r.ttdRetur) : "-", "#ffffff", "#0f172a", true); x += cols[7].w;
      drawCell(x, y, cols[8].w, rowH, formatIdPct(r.rasioPct), "#e11d2a", "#ffffff", true);
    });

    // Footer TOTAL
    const fy = headerH + theadH + rows.length * rowH;
    const totalLeftW = cols.slice(0, 5).reduce((s, c) => s + c.w, 0);
    let fx = padX;
    drawCell(fx, fy, totalLeftW, footH, "TOTAL", "#9db2ce", "#0f172a", true); fx += totalLeftW;
    drawCell(fx, fy, cols[5].w, footH, formatIdInt(totals.totalDelivery), "#9db2ce", "#0f172a", true); fx += cols[5].w;
    drawCell(fx, fy, cols[6].w, footH, formatIdInt(totals.totalTtdNormal), "#9db2ce", "#0f172a", true); fx += cols[6].w;
    drawCell(fx, fy, cols[7].w, footH, totals.totalTtdRetur > 0 ? formatIdInt(totals.totalTtdRetur) : "-", "#9db2ce", "#0f172a", true); fx += cols[7].w;
    drawCell(fx, fy, cols[8].w, footH, formatIdPct(totals.rasioPct), "#e11d2a", "#ffffff", true);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const dpSlug = (state.md.dpName || "DP").replace(/\s+/g, "_");
      downloadBlob(blob, `REPORT_DELIVERY_${dpSlug}_${state.md.reportDate || getDateKey()}.png`);
      showToast("Gambar tabel PNG berhasil diunduh");
    }, "image/png");
  }

  /* ======================================================================
     MODULE: KERJA -> TEMPLATE KERJA OPERASIONAL J&T
  ====================================================================== */
  const TPL_DEFAULT_BRANCH = "PANGERAN_ANTASARI";
  const TPL_PREFS_KEY = "sistem_kerja_jnt_tpl_prefs_v1";
  let activeSubTemplate = "ptmp";

  function loadTemplatePrefs() {
    let prefs = { branch: TPL_DEFAULT_BRANCH, city: "", staff: "Imam" };
    try {
      const raw = localStorage.getItem(TPL_PREFS_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        prefs = {
          branch: p.branch || TPL_DEFAULT_BRANCH,
          city: typeof p.city === "string" ? p.city : "",
          staff: p.staff || "Imam"
        };
      }
    } catch {
      // ignore storage errors
    }
    return prefs;
  }

  function applyTemplatePrefsToInputs() {
    const prefs = loadTemplatePrefs();
    const b1 = document.getElementById("ptmp-branch-name");
    const b2 = document.getElementById("returan-branch-name");
    const b3 = document.getElementById("podcancel-branch-name");
    const c1 = document.getElementById("ptmp-city-name");
    const c3 = document.getElementById("podcancel-city-name");
    const s1 = document.getElementById("ptmp-staff-name");

    if (b1) b1.value = prefs.branch;
    if (b2) b2.value = prefs.branch;
    if (b3) b3.value = prefs.branch;
    if (c1) c1.value = prefs.city;
    if (c3) c3.value = prefs.city;
    if (s1) s1.value = prefs.staff;
  }

  function saveTemplatePrefs(source = "ptmp") {
    const cur = loadTemplatePrefs();
    const cityId = source === "podcancel" ? "podcancel-city-name" : "ptmp-city-name";
    const cityVal = document.getElementById(cityId)?.value ?? cur.city;
    const staffVal = document.getElementById("ptmp-staff-name")?.value ?? cur.staff;
    const branchVal =
      document.getElementById(`${source}-branch-name`)?.value ??
      document.getElementById("ptmp-branch-name")?.value ??
      cur.branch;

    try {
      localStorage.setItem(TPL_PREFS_KEY, JSON.stringify({
        branch: branchVal.trim() || TPL_DEFAULT_BRANCH,
        city: cityVal.trim(),
        staff: staffVal.trim() || "Imam"
      }));
    } catch {
      // ignore storage errors
    }

    // Sync city input between PTMP & POD Cancel
    const otherCityId = source === "podcancel" ? "ptmp-city-name" : "podcancel-city-name";
    const otherCityEl = document.getElementById(otherCityId);
    if (otherCityEl && otherCityEl.value !== cityVal) otherCityEl.value = cityVal;
  }

  function syncBranchName(source) {
    const val = document.getElementById(`${source}-branch-name`)?.value ?? TPL_DEFAULT_BRANCH;
    ["ptmp", "returan", "podcancel"].forEach((k) => {
      if (k !== source) {
        const el = document.getElementById(`${k}-branch-name`);
        if (el) el.value = val;
      }
    });
    saveTemplatePrefs(source);
  }

  function renderTemplateKerja() {
    applyTemplatePrefsToInputs();
    switchSubTemplate(activeSubTemplate);
  }

  function switchSubTemplate(subName) {
    activeSubTemplate = subName;
    document.querySelectorAll(".tk-tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tpl === subName);
    });
    document.querySelectorAll(".tk-grid").forEach((pane) => {
      pane.classList.toggle("active", pane.id === `tk-pane-${subName}`);
    });

    if (subName === "ptmp") {
      updatePTMPPreview();
    } else if (subName === "returan") {
      initReturanDefaults();
    } else if (subName === "podcancel") {
      initPODCancelDefaults();
    } else if (subName === "nowa") {
      updateNoWAPreview();
    } else if (subName === "konfirmasi_penerima") {
      updateKonfirmasiPenerimaPreview();
    } else if (subName === "ttd_retur") {
      updateTtdReturPreview();
    }
  }

  function formatSmartDateTime(dateStr, timeStr, tzStr = "WITA") {
    const todayObj = new Date();
    const todayYMD = `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2, "0")}-${String(todayObj.getDate()).padStart(2, "0")}`;

    const yestObj = new Date(todayObj);
    yestObj.setDate(todayObj.getDate() - 1);
    const yestYMD = `${yestObj.getFullYear()}-${String(yestObj.getMonth() + 1).padStart(2, "0")}-${String(yestObj.getDate()).padStart(2, "0")}`;

    const formattedTime = timeStr ? timeStr.replace(":", ".") : "15.30";

    if (!dateStr || dateStr === todayYMD) {
      return `hari ini pukul ${formattedTime} ${tzStr}`;
    }
    if (dateStr === yestYMD) {
      return `kemarin pukul ${formattedTime} ${tzStr}`;
    }
    try {
      const [y, m, d] = dateStr.split("-").map((v) => parseInt(v, 10));
      const target = new Date(y, m - 1, d);
      const daysIndo = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
      return `${daysIndo[target.getDay()]}, ${d} ${MONTHS_ID[target.getMonth()]} ${y} pukul ${formattedTime} ${tzStr}`;
    } catch {
      return `${dateStr} pukul ${formattedTime} ${tzStr}`;
    }
  }

  function formatPhoneWithPlus62(phoneStr, defaultFallback = "") {
    if (!phoneStr) return defaultFallback;
    const trimmed = phoneStr.trim().replace(/[\s\-()]/g, "");
    if (!trimmed) return defaultFallback;
    if (trimmed.startsWith("08")) return "+62" + trimmed.substring(1);
    if (trimmed.startsWith("628")) return "+" + trimmed;
    if (trimmed.startsWith("+628")) return trimmed;
    return trimmed;
  }

  function openWhatsAppWithPhone(phoneInput, message, usePlus62Rule = false) {
    const raw = String(phoneInput || "").trim();
    let waUrl = "";
    if (raw) {
      let cleanPhone = usePlus62Rule
        ? formatPhoneWithPlus62(raw).replace(/[^0-9]/g, "")
        : raw.replace(/[^0-9]/g, "");
      if (!usePlus62Rule && cleanPhone.startsWith("0")) {
        cleanPhone = "62" + cleanPhone.substring(1);
      }
      waUrl = cleanPhone
        ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`
        : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
    } else {
      waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
    }
    window.open(waUrl, "_blank", "noopener");
    showToast("📱 Membuka aplikasi WhatsApp...");
  }

  // Template #1: PTMP Standard
  function generatePTMPMessage() {
    const branchName = document.getElementById("ptmp-branch-name")?.value.trim() || TPL_DEFAULT_BRANCH;
    const cityName = document.getElementById("ptmp-city-name")?.value.trim() || "";
    const role = document.getElementById("ptmp-role")?.value || "Admin";
    const staffName = document.getElementById("ptmp-staff-name")?.value.trim() || "Imam";
    const customerName = document.getElementById("ptmp-customer-name")?.value.trim() || "Budi Santoso";
    const resi = document.getElementById("ptmp-resi")?.value.trim() || "JX123456789";

    const fullBranchStr = cityName ? `${branchName} ${cityName}` : branchName;
    return (
      `Halo kak, kami J&T EXPRESS *${fullBranchStr}*.\n\n` +
      `Kami mau konfirmasi paket kakak atas nama *${customerName}* dengan resi *${resi}*\n` +
      `Mohon maaf, kurir kami sempat salah melakukan pengantaran, tetapi paket sudah diantarkan kembali ke alamat yang benar.\n` +
      `Apakah paket sudah diterima, kak? Mohon konfirmasinya yaa kak.\n\n` +
      `Terima kasih 🙏\n` +
      `Tertanda\n` +
      `${role} ${staffName}`
    );
  }

  function updatePTMPPreview(showFeedback = false) {
    const ta = document.getElementById("ptmp-output-text");
    if (!ta) return;
    ta.value = generatePTMPMessage();
    if (showFeedback) showToast("⚡ Pesan konfirmasi PTMP diperbarui!");
  }

  // Template #2: PTMP Returan
  function initReturanDefaults() {
    const dateInput = document.getElementById("returan-date");
    const timeInput = document.getElementById("returan-time");
    const d = new Date();
    if (dateInput && !dateInput.value) {
      dateInput.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      refreshIndoDateButton(dateInput);
    }
    if (timeInput && !timeInput.value) {
      timeInput.value = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    }
    updateReturanPreview();
  }

  function generateReturanMessage() {
    const branchName = document.getElementById("returan-branch-name")?.value.trim() || TPL_DEFAULT_BRANCH;
    const shopName = document.getElementById("returan-shop-name")?.value.trim() || "Toko Berkah";
    const resi = document.getElementById("returan-resi")?.value.trim() || "JX123456789";
    const dateVal = document.getElementById("returan-date")?.value || "";
    const timeVal = document.getElementById("returan-time")?.value || "";
    const tzVal = document.getElementById("returan-tz")?.value || "WITA";
    const receiverName = document.getElementById("returan-receiver-name")?.value.trim() || "Andi";

    const roleSelect = document.getElementById("returan-receiver-role")?.value || "Karyawan";
    const receiverRole = roleSelect === "Lainnya"
      ? (document.getElementById("returan-receiver-role-custom")?.value.trim() || "penerima")
      : roleSelect;

    const timeFormatted = formatSmartDateTime(dateVal, timeVal, tzVal);
    return (
      `Permisi Kak, saya dari J&T Express Cabang *${branchName}*.\n\n` +
      `Ingin mengonfirmasi terkait paket retur atas nama *${shopName}* dengan nomor resi *${resi}*.\n\n` +
      `Paket retur tersebut telah dikirim ke alamat pada ${timeFormatted}, dan berdasarkan informasi pengantaran, paket telah diterima oleh *${receiverName}* selaku *${receiverRole.toLowerCase()}*.\n\n` +
      `Mohon konfirmasinya, apakah paket tersebut sudah diterima dengan baik?\n\n` +
      `Terima kasih atas konfirmasinya, Kak. 🙏`
    );
  }

  function updateReturanPreview(showFeedback = false) {
    const ta = document.getElementById("returan-output-text");
    if (!ta) return;
    ta.value = generateReturanMessage();
    if (showFeedback) showToast("⚡ Pesan PTMP Returan diperbarui!");
  }

  // Template #3: POD Cancel Order
  function initPODCancelDefaults() {
    const greetingSelect = document.getElementById("podcancel-greeting");
    if (greetingSelect && !greetingSelect.dataset.userChanged) {
      const h = new Date().getHours();
      greetingSelect.value = h >= 5 && h < 11 ? "pagi" : h < 15 ? "siang" : h < 18 ? "sore" : "malam";
    }
    updatePODCancelPreview();
  }

  function generatePODCancelMessage() {
    const greeting = document.getElementById("podcancel-greeting")?.value || "siang";
    const branchName = document.getElementById("podcancel-branch-name")?.value.trim() || TPL_DEFAULT_BRANCH;
    const cityName = document.getElementById("podcancel-city-name")?.value.trim() || "";
    const senderName = document.getElementById("podcancel-sender-name")?.value.trim() || "(Nama Pengirim)";
    const orderNo = document.getElementById("podcancel-order-no")?.value.trim() || "(No. Order)";

    const reasonSelect = document.getElementById("podcancel-reason-select")?.value || "Salah memasukan detail pesanan";
    const finalReason = reasonSelect === "lainnya"
      ? (document.getElementById("podcancel-other-reason-input")?.value.trim() || "(Alasan Cancel Order)")
      : reasonSelect;

    const locationStr = cityName ? `${cityName}, Cabang ${branchName}` : `Cabang ${branchName}`;
    return (
      `Selamat ${greeting} Kak 👋\n` +
      `Kami dari Kurir J&T Express *${locationStr}*.\n\n` +
      `Ingin menanyakan perihal paket *Cancel Order* kiriman Kakak.\n` +
      `*Detail Paket:*\n` +
      `Nama Pengirim : *${senderName}*\n` +
      `No. Order : *${orderNo}*\n\n` +
      `Alasan Cancel Order : *${finalReason}*\n` +
      `Apakah benar Kakak melakukan pembatalan order dengan alasan tersebut?\n\n` +
      `Mohon konfirmasinya ya Kak, ditunggu informasinya. Terima kasih 🙏`
    );
  }

  function updatePODCancelPreview(showFeedback = false) {
    const ta = document.getElementById("podcancel-result-text");
    if (!ta) return;
    ta.value = generatePODCancelMessage();
    if (showFeedback) showToast("⚡ Pesan POD Cancel Order diperbarui!");
  }

  // Template #4: No WA Tidak Terdaftar
  function generateNoWAMessage() {
    const role = document.getElementById("nowa-role")?.value || "SPRINTER";
    const sourceSelect = document.getElementById("nowa-source-select")?.value || "ORANG RUMAH";
    const finalSource = sourceSelect === "lainnya"
      ? (document.getElementById("nowa-other-source-input")?.value.trim().toUpperCase() || "SUMBER NOMOR")
      : sourceSelect;

    const rawInactive = document.getElementById("nowa-inactive-phone")?.value.trim() || "";
    const rawActive = document.getElementById("nowa-active-phone")?.value.trim() || "";
    const customerName = document.getElementById("nowa-customer-name")?.value.trim() || "NAMA CUSTOMER";

    const formattedInactive = rawInactive ? formatPhoneWithPlus62(rawInactive, "NO TIDAK AKTIF") : "NO TIDAK AKTIF";
    const formattedActive = rawActive ? formatPhoneWithPlus62(rawActive, "NO AKTIFNYA") : "NO AKTIFNYA";

    return (
      `Permisi Kak, kami dari J&T Express. Saya selaku *${role}* ingin mengonfirmasi perihal paket Kakak.\n\n` +
      `Saya mendapatkan nomor Kakak dari *${finalSource}*, dikarenakan nomor yang tertera pada paket ${formattedInactive} tidak aktif atau tidak terdaftar WhatsApp.\n\n` +
      `Untuk nomor ${formattedActive}, nomor ini merupakan nomor yang aktif dan dapat dihubungi?\n` +
      `Dan apakah benar dengan Kakak a/n *${customerName}*?\n\n` +
      `Mohon konfirmasinya ya Kak, agar paket dapat kami proses dengan baik. Terima kasih 🙏`
    );
  }

  function updateNoWAPreview(showFeedback = false) {
    const ta = document.getElementById("nowa-result-text");
    if (!ta) return;
    ta.value = generateNoWAMessage();
    if (showFeedback) showToast("⚡ Pesan No WA Tidak Terdaftar diperbarui!");
  }

  // Template #5: Konfirmasi Penerima
  function generateKonfirmasiPenerimaMessage() {
    const resi = document.getElementById("kp-resi")?.value.trim() || "...";
    const customer = document.getElementById("kp-customer-name")?.value.trim() || "...";
    const isi = document.getElementById("kp-isi-paket")?.value.trim() || "...";

    const rawCod = document.getElementById("kp-cod-price")?.value.trim() || "";
    let cleanCod = rawCod.replace(/^rp\.?\s*/i, "").replace(/,-$/, "").trim();
    if (cleanCod && /^\d+$/.test(cleanCod)) {
      cleanCod = parseInt(cleanCod, 10).toLocaleString("id-ID");
    }
    const codText = cleanCod || ".....";

    return (
      `Halo kak, kami dari J&T Express 😊\n\n` +
      `Mau konfirmasi terkait paket dengan nomor resi ${resi}, a.n. ${customer}, dengan isi paket *${isi}*.\n` +
      `Dengan Harga COD *Rp ${codText},-*\n\n` +
      `Apakah paketnya sudah diterima, kak?\n\n` +
      `Kalau sudah diterima, boleh dibantu informasikan *paket diterima kapan* dan untuk *pembayaran COD-nya dilakukan melalui apa* ya kak?\n\n` +
      `Mohon konfirmasinya yaa kak.\n` +
      `Terima kasih 🙏`
    );
  }

  function updateKonfirmasiPenerimaPreview(showFeedback = false) {
    const ta = document.getElementById("kp-result-text");
    if (!ta) return;
    ta.value = generateKonfirmasiPenerimaMessage();
    if (showFeedback) showToast("⚡ Pesan Konfirmasi Penerima diperbarui!");
  }

  // Template #6: Konfirmasi TTD Retur
  function generateTtdReturMessage() {
    const branch = document.getElementById("ttdr-branch-name")?.value.trim() || "Pangeran Antasari";
    const shopName = document.getElementById("ttdr-shop-name")?.value.trim() || "...";
    const resi = document.getElementById("ttdr-resi")?.value.trim() || "...";
    const choice = document.getElementById("ttdr-choice")?.value || "diterima";

    const closingQuestion = choice === "diantar"
      ? "Paket Sudah di antarkan Ke Alamat yang tertuju, Apakah Paket nya sudah di Terima."
      : "Ingin Konfirmasi Paket, Apakah sudah di Terima.";

    return (
      `Permisi Kak saya dari J&T Express ${branch}\n\n` +
      `Ingin Konfirmasi Paket Returan Dengan, Detail :\n` +
      `- Nama Toko : ${shopName}\n` +
      `- No Order/Resi : ${resi}\n\n` +
      `${closingQuestion}\n` +
      `Terima Kasih`
    );
  }

  function updateTtdReturPreview(showFeedback = false) {
    const ta = document.getElementById("ttdr-result-text");
    if (!ta) return;
    ta.value = generateTtdReturMessage();
    if (showFeedback) showToast("⚡ Pesan Konfirmasi TTD Retur diperbarui!");
  }

  /* ======================================================================
     MODULE: KERJA -> TUKAR SHIFT & LIBUR TIM
  ====================================================================== */
  const STORAGE_KEY_TUKAR_SHIFT = "sistem_kerja_jnt_tukar_shift_v1";
  const TUKAR_SHIFT_ROSTER = [
    { name: "Muhammad Ibrahim", offDay: "JUMAT" },
    { name: "Muhammad Dimas Wahyudi", offDay: "KAMIS" },
    { name: "Paysal .", offDay: "KAMIS" },
    { name: "M Iqbal Bdj17 Freelance IKP", offDay: "KAMIS" },
    { name: "Ahmad Faris Hadi", offDay: "KAMIS" },
    { name: "Akhmad Adhi Kurniawan", offDay: "MINGGU" },
    { name: "Azhari Gt. Muhammad Rizky", offDay: "MINGGU" },
    { name: "Fajryianor .", offDay: "MINGGU" },
    { name: "Muhammad Indra", offDay: "MINGGU" },
    { name: "Muhaimin Mughni", offDay: "RABU" },
    { name: "Yusuf Muhammad", offDay: "RABU" },
    { name: "Zulhilmi Muntaha", offDay: "RABU" },
    { name: "Aulia Rahman", offDay: "SABTU" },
    { name: "Muhammad Aris", offDay: "SABTU" },
    { name: "Syarifuddin .", offDay: "SABTU" },
    { name: "Tarmiji Muhammad", offDay: "SABTU" },
    { name: "Ahmad Khusairi", offDay: "SELASA" },
    { name: "Fauzan Wardani", offDay: "SELASA" },
    { name: "M. Sam'ani", offDay: "SENIN" }
  ];

  const tsState = {
    initialized: false,
    mode: "swap", // "swap" | "off"
    selfName: TUKAR_SHIFT_ROSTER[0].name,
    partnerName: TUKAR_SHIFT_ROSTER[1].name,
    rosterSearch: "",
    rosterDay: "ALL",
    history: loadTukarShiftHistory()
  };

  function loadTukarShiftHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_TUKAR_SHIFT);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  }

  function saveTukarShiftHistory() {
    try {
      localStorage.setItem(STORAGE_KEY_TUKAR_SHIFT, JSON.stringify(tsState.history));
    } catch {
      // ignore storage errors
    }
  }

  function getStaffOffDay(name) {
    return TUKAR_SHIFT_ROSTER.find((s) => s.name === name)?.offDay || "-";
  }

  function formatIndoDateFull(ymd) {
    if (!ymd) return "-";
    try {
      const [y, m, d] = ymd.split("-").map((v) => parseInt(v, 10));
      const dt = new Date(y, m - 1, d);
      const daysIndo = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
      return `${daysIndo[dt.getDay()]}, ${d} ${MONTHS_ID[dt.getMonth()]} ${y}`;
    } catch {
      return ymd;
    }
  }

  function getResolvedSelf() {
    return { name: tsState.selfName, offDay: getStaffOffDay(tsState.selfName) };
  }

  function getResolvedPartner() {
    if (!tsState.partnerName || tsState.partnerName === "__NONE__") {
      return { name: "Tidak Dengan Siapa-Siapa (Tukar OFF Saja)", offDay: "-" };
    }
    return { name: tsState.partnerName, offDay: getStaffOffDay(tsState.partnerName) };
  }

  function updateTsSelfOffBadge() {
    const resolvedSelf = getResolvedSelf();
    const badge = document.getElementById("tsSelfOffBadge");
    if (badge) badge.textContent = `Libur Tetap: ${resolvedSelf.offDay}`;
  }

  function populateTukarShiftSelects() {
    const selfSel = document.getElementById("tsSelfSelect");
    const partnerSel = document.getElementById("tsPartnerSelect");
    if (!selfSel || !partnerSel) return;

    selfSel.innerHTML = TUKAR_SHIFT_ROSTER.map((s) =>
      `<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)} (Libur: ${escapeHtml(s.offDay)})</option>`
    ).join("");
    selfSel.value = tsState.selfName;

    const partners = TUKAR_SHIFT_ROSTER.filter((s) => s.name !== tsState.selfName);
    if (tsState.mode === "off") {
      tsState.partnerName = "__NONE__";
    } else if (!partners.some((p) => p.name === tsState.partnerName)) {
      tsState.partnerName = partners[0]?.name || "__NONE__";
    }
    partnerSel.innerHTML =
      `<option value="__NONE__">🚫 Tidak Dengan Siapa-Siapa (Tukar OFF Saja)</option>` +
      partners.map((s) =>
        `<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)} (Libur: ${escapeHtml(s.offDay)})</option>`
      ).join("");
    partnerSel.value = tsState.partnerName;

    updateTsSelfOffBadge();
  }

  function setTukarShiftMode(mode) {
    tsState.mode = mode === "off" ? "off" : "swap";
    if (tsState.mode === "off") {
      tsState.partnerName = "__NONE__";
    } else if (!tsState.partnerName || tsState.partnerName === "__NONE__") {
      const firstPartner = TUKAR_SHIFT_ROSTER.find((s) => s.name !== tsState.selfName);
      tsState.partnerName = firstPartner?.name || "__NONE__";
    }
    const partnerSel = document.getElementById("tsPartnerSelect");
    if (partnerSel) partnerSel.value = tsState.partnerName;

    document.querySelectorAll(".ts-mode-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tsMode === tsState.mode);
    });
    const swapWrap = document.getElementById("tsSwapFields");
    const offWrap = document.getElementById("tsOffFields");
    const formTitle = document.getElementById("tsFormTitle");
    if (swapWrap) swapWrap.hidden = tsState.mode !== "swap";
    if (offWrap) offWrap.hidden = tsState.mode !== "off";
    if (formTitle) {
      formTitle.textContent = tsState.mode === "swap"
        ? "Form Tukar Shift (Dengan Rekan)"
        : "Form Tukar OFF Saja (Tanpa Rekan)";
    }
    updateTukarShiftPreview();
  }

  function buildTukarShiftWaText() {
    const selfInfo = getResolvedSelf();
    const selfName = selfInfo.name;
    const selfOff = selfInfo.offDay;
    const reason = document.getElementById("tsReason")?.value.trim() || "";

    if (tsState.mode === "off") {
      const dWanted = formatIndoDateFull(document.getElementById("tsDateOffWanted")?.value);
      const dReplaceRaw = document.getElementById("tsDateOffReplace")?.value;
      const dReplace = dReplaceRaw ? formatIndoDateFull(dReplaceRaw) : `Sesuai jadwal libur (${selfOff})`;

      const lines = [
        `📅 PENGAJUAN TUKAR OFF (TANPA TUKAR)`,
        `📍 Cabang: PANGERAN_ANTASARI`,
        ``,
        `👤 Nama: ${selfName} (Libur: ${selfOff})`,
        `🗓️ Hari Libur yang Diinginkan: ${dWanted}`,
        `🔁 Hari Libur yang Diganti: ${dReplace}`
      ];
      if (reason) lines.push("", `📝 Alasan: ${reason}`);
      lines.push("", "Terima kasih 🙏");
      return lines.join("\n");
    }

    const partnerInfo = getResolvedPartner();
    const partnerName = partnerInfo.name;
    const partnerOff = partnerInfo.offDay;
    const dSelf = formatIndoDateFull(document.getElementById("tsDateSelf")?.value);
    const dSwap = formatIndoDateFull(document.getElementById("tsDateSwap")?.value);

    const lines = [
      `🔄 PENGAJUAN TUKAR SHIFT`,
      `📍 Cabang: PANGERAN_ANTASARI`,
      ``,
      `👤 Nama: ${selfName} (Libur: ${selfOff})`,
      `🗓️ Hari Libur Saya Setelah Di Tukar: ${dSelf}`,
      ``,
      `🤝 Tukar Dengan: ${partnerName} (Libur: ${partnerOff})`,
      `🔁 Hari Libur yang Di Tukar: ${dSwap}`
    ];
    if (reason) lines.push("", `📝 Alasan: ${reason}`);
    lines.push("", "Terima kasih 🙏");
    return lines.join("\n");
  }

  function updateTukarShiftPreview() {
    const ta = document.getElementById("tsWaPreview");
    if (ta) ta.value = buildTukarShiftWaText();
  }

  function renderTukarShiftRoster() {
    const listEl = document.getElementById("tsRosterList");
    const countEl = document.getElementById("tsRosterCount");
    if (!listEl) return;

    const q = tsState.rosterSearch.trim().toLowerCase();
    const filtered = TUKAR_SHIFT_ROSTER.filter((s) => {
      if (tsState.rosterDay !== "ALL" && s.offDay !== tsState.rosterDay) return false;
      if (q && !s.name.toLowerCase().includes(q)) return false;
      return true;
    });

    if (countEl) countEl.textContent = `${filtered.length} Orang`;

    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-state">Tidak ada nama yang cocok dengan filter.</div>`;
      return;
    }

    listEl.innerHTML = filtered.map((s) => {
      const isSelf = s.name === tsState.selfName;
      return `
        <div class="ts-roster-item ${isSelf ? "is-self" : ""}">
          <div class="ts-roster-name">${escapeHtml(s.name)}</div>
          <div class="ts-roster-actions">
            <span class="ts-day-pill">${escapeHtml(s.offDay)}</span>
            ${isSelf
              ? `<span class="meta-badge">Saya</span>`
              : `<button type="button" class="ts-pick-btn" data-pick-partner="${escapeHtml(s.name)}">Tukar</button>`
            }
          </div>
        </div>
      `;
    }).join("");

    listEl.querySelectorAll("[data-pick-partner]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const name = btn.getAttribute("data-pick-partner");
        if (!name || name === tsState.selfName) return;
        tsState.partnerName = name;
        setTukarShiftMode("swap");
        populateTukarShiftSelects();
        updateTukarShiftPreview();
        document.getElementById("kerja-pane-tukar-shift").scrollIntoView({ behavior: "smooth", block: "start" });
        showToast(`Dipilih tukar dengan ${name}`);
      });
    });
  }

  function renderTukarShiftHistory() {
    const el = document.getElementById("tsHistoryList");
    if (!el) return;
    if (!tsState.history.length) {
      el.innerHTML = `<div class="empty-state">Belum ada riwayat pengajuan tukar shift / libur.</div>`;
      return;
    }

    el.innerHTML = tsState.history.map((item) => `
      <div class="ts-history-item">
        <div>
          <div class="ts-history-title">${escapeHtml(item.summary)}</div>
          <div class="ts-history-meta">${escapeHtml(item.meta)}</div>
        </div>
        <div class="ts-history-btns">
          <button type="button" class="btn-chip-sm" data-ts-copy="${escapeHtml(item.id)}">Salin</button>
          <button type="button" class="btn-del-task" data-ts-del="${escapeHtml(item.id)}" title="Hapus">&times;</button>
        </div>
      </div>
    `).join("");

    el.querySelectorAll("[data-ts-copy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-ts-copy");
        const found = tsState.history.find((h) => h.id === id);
        if (found) copyTextToClipboard(found.waText, "Pesan riwayat disalin!");
      });
    });

    el.querySelectorAll("[data-ts-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-ts-del");
        tsState.history = tsState.history.filter((h) => h.id !== id);
        saveTukarShiftHistory();
        renderTukarShiftHistory();
        showToast("Riwayat dihapus");
      });
    });
  }

  function renderTukarShift() {
    if (!tsState.initialized) {
      tsState.initialized = true;
      const todayStr = getDateKey(now.getFullYear(), now.getMonth(), now.getDate());
      ["tsDateSelf", "tsDateSwap", "tsDateOffWanted"].forEach((id) => {
        const inp = document.getElementById(id);
        if (inp && !inp.value) {
          inp.value = todayStr;
          refreshIndoDateButton(inp);
        }
      });
    }
    populateTukarShiftSelects();
    setTukarShiftMode(tsState.mode);
    renderTukarShiftRoster();
    renderTukarShiftHistory();
  }

  function bindEvents() {
    // Show/hide password
    document.getElementById("btnTogglePass").addEventListener("click", () => {
      const inp = document.getElementById("loginPassword");
      const btn = document.getElementById("btnTogglePass");
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      btn.textContent = show ? "Tutup" : "Lihat";
    });

    // Login submit (MDP -> GUDANG pw, PIC -> PIC pw)
    document.getElementById("loginForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const targetMod = state.activeModule === "pic" ? "pic" : "mdp";
      const roleKey = targetMod === "pic" ? "PIC" : "GUDANG";
      const pw = document.getElementById("loginPassword").value;
      const errEl = document.getElementById("loginError");

      if (verifyPassword(roleKey, pw)) {
        state.sessions[targetMod] = true;
        saveSessions();
        errEl.hidden = true;
        applyAuthState();
        showToast(`Berhasil masuk ke menu ${targetMod.toUpperCase()}`);
      } else {
        errEl.textContent = `Password untuk menu ${targetMod.toUpperCase()} salah. Silakan coba lagi.`;
        errEl.hidden = false;
      }
    });

    // Logout buttons
    document.getElementById("btnLogout").addEventListener("click", logout);
    document.getElementById("btnLogoutSettings").addEventListener("click", logout);

    // Bottom nav
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    // Today button
    document.getElementById("btnToday").addEventListener("click", () => {
      const today = new Date();
      state.year = today.getFullYear();
      state.month = today.getMonth();
      state.day = today.getDate();
      document.getElementById("selectMonth").value = String(state.month);
      document.getElementById("selectYear").value = String(state.year);
      renderAll();
      showToast("Kembali ke tanggal hari ini");
    });

    // Search
    document.getElementById("searchTaskInput").addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderChecklistGroups();
    });

    // Quick check shift
    document.getElementById("btnCheckShift").addEventListener("click", () => {
      const dateKey = getDateKey();
      const targetTasks = state.shiftFilter === "ALL"
        ? state.data.tasks
        : state.data.tasks.filter((t) => t.shift === state.shiftFilter);
      if (targetTasks.length === 0) return;

      const label = state.shiftFilter === "ALL" ? "SEMUA SHIFT" : `SHIFT ${state.shiftFilter}`;
      const allChecked = targetTasks.every((t) => isTaskChecked(dateKey, t.id));
      const actionLabel = allChecked ? "batalkan semua centang" : "centang semua";

      if (!confirm(`Yakin ingin ${actionLabel} pada ${label} tanggal ${state.day}?`)) return;

      if (!state.data.records[dateKey]) state.data.records[dateKey] = {};
      const timeStr = getNowTimeStr();

      for (const task of targetTasks) {
        const existing = state.data.records[dateKey][task.id] || {};
        state.data.records[dateKey][task.id] = {
          ...existing,
          checked: !allChecked,
          time: allChecked ? "" : (existing.time || timeStr),
          pic: existing.pic || state.data.profile.picName || ""
        };
      }
      saveStorage();
      renderAll();
      showToast(allChecked ? `Centang ${label} dibatalkan` : `${label} selesai dicentang`);
    });

    // Quick copy WA
    document.getElementById("btnCopyWaQuick").addEventListener("click", () => {
      const scope = state.shiftFilter === "ALL" ? "ALL" : state.shiftFilter;
      copyTextToClipboard(buildWhatsAppText(scope), "Laporan WA disalin!");
    });

    // Matrix shift filter
    document.getElementById("matrixShiftFilter").addEventListener("change", (e) => {
      state.matrixShiftFilter = e.target.value;
      renderMatrixTable();
    });

    // Report controls
    document.getElementById("reportShiftSelect").addEventListener("change", (e) => {
      state.reportShift = e.target.value;
      document.getElementById("waPreviewText").value = buildWhatsAppText(state.reportShift);
    });

    document.getElementById("btnCopyWaReport").addEventListener("click", () => {
      const txt = document.getElementById("waPreviewText").value;
      copyTextToClipboard(txt, "Teks laporan WA disalin!");
    });

    document.getElementById("btnExportCsv").addEventListener("click", exportCsv);

    document.getElementById("btnBackupJson").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: "application/json" });
      downloadBlob(blob, `backup_kerja_mdp_${getDateKey()}.json`);
      showToast("File backup JSON diunduh");
    });

    document.getElementById("inputRestoreJson").addEventListener("change", (e) => {
      if (!requirePic()) {
        e.target.value = "";
        return;
      }
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!Array.isArray(parsed.tasks) || typeof parsed.records !== "object") {
            throw new Error("Format tidak valid");
          }
          state.data = {
            profile: {
              locationName: parsed.profile?.locationName || "",
              picName: parsed.profile?.picName || ""
            },
            tasks: parsed.tasks,
            records: parsed.records
          };
          saveStorage();
          renderAll();
          showToast("Backup berhasil dipulihkan!");
        } catch {
          showToast("File backup tidak valid");
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    // Settings (PIC only)
    document.getElementById("btnSaveProfile").addEventListener("click", () => {
      if (!requirePic()) return;
      state.data.profile.locationName = document.getElementById("inputLocationName").value.trim();
      state.data.profile.picName = document.getElementById("inputPicName").value.trim();
      saveStorage();
      renderHeader();
      showToast("Identitas operasional disimpan");
    });

    document.getElementById("btnResetTasksDefault").addEventListener("click", () => {
      if (!requirePic()) return;
      if (!confirm("Kembalikan daftar tugas MDP ke standar awal (26 item)?")) return;
      state.data.tasks = cloneDefaultTasks();
      saveStorage();
      renderAll();
      showToast("Daftar tugas dikembalikan ke default");
    });

    document.getElementById("btnClearToday").addEventListener("click", () => {
      if (!requirePic()) return;
      if (!confirm(`Kosongkan semua centang pada tanggal ${state.day} ${MONTHS_ID[state.month]} ${state.year}?`)) return;
      delete state.data.records[getDateKey()];
      saveStorage();
      renderAll();
      showToast("Centang tanggal ini dikosongkan");
    });

    // Note Modal (PIC only)
    document.getElementById("btnCloseNoteModal").addEventListener("click", closeNoteModal);
    document.getElementById("btnNoteCancel").addEventListener("click", closeNoteModal);
    document.getElementById("btnNoteSave").addEventListener("click", () => {
      if (!requirePic()) return;
      if (!state.activeNoteTaskId) return;
      const dateKey = getDateKey();
      if (!state.data.records[dateKey]) state.data.records[dateKey] = {};
      const existing = state.data.records[dateKey][state.activeNoteTaskId] || {};
      state.data.records[dateKey][state.activeNoteTaskId] = {
        checked: true,
        time: existing.time || getNowTimeStr(),
        pic: document.getElementById("notePicInput").value.trim(),
        note: document.getElementById("noteTextInput").value.trim()
      };
      saveStorage();
      closeNoteModal();
      renderAll();
      showToast("Catatan disimpan & dicentang");
    });

    // Add / Edit Task Modal (PIC only)
    document.getElementById("btnOpenAddTask").addEventListener("click", () => {
      openTaskModal(null);
    });
    document.getElementById("btnCloseAddTaskModal").addEventListener("click", () => {
      state.editingTaskId = null;
      document.getElementById("addTaskModal").hidden = true;
    });
    document.getElementById("btnAddTaskCancel").addEventListener("click", () => {
      state.editingTaskId = null;
      document.getElementById("addTaskModal").hidden = true;
    });
    document.getElementById("btnAddTaskSave").addEventListener("click", () => {
      if (!requirePic()) return;
      const shift = document.getElementById("newTaskShift").value;
      const title = document.getElementById("newTaskTitle").value.trim().toUpperCase();
      if (!title) {
        showToast("Nama pekerjaan tidak boleh kosong");
        return;
      }

      if (state.editingTaskId) {
        const target = state.data.tasks.find((t) => t.id === state.editingTaskId);
        if (target) {
          target.shift = shift;
          target.title = title;
          showToast("Tugas berhasil diperbarui");
        }
        state.editingTaskId = null;
      } else {
        state.data.tasks.push({
          id: `custom_${Date.now()}`,
          shift,
          title
        });
        showToast("Tugas baru ditambahkan");
      }

      saveStorage();
      document.getElementById("addTaskModal").hidden = true;
      renderAll();
    });

    // Top Module Switcher (KERJA | KERJA MDP)
    document.getElementById("btnBackToKerja").addEventListener("click", () => {
      switchModule("kerja");
    });
    document.querySelectorAll(".top-mod-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchModule(btn.dataset.module);
      });
    });

    // KERJA Sub-menu Switcher
    document.querySelectorAll(".kerja-sub-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchKerjaTab(btn.dataset.kerjaTab);
      });
    });

    // Template Kerja: 5 Sub-template tabs
    document.querySelectorAll(".tk-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchSubTemplate(btn.dataset.tpl);
      });
    });

    // Template #1: PTMP Standard
    ["ptmp-branch-name", "ptmp-city-name", "ptmp-staff-name"].forEach((id) => {
      document.getElementById(id).addEventListener("input", () => {
        if (id === "ptmp-branch-name") syncBranchName("ptmp");
        else saveTemplatePrefs();
        updatePTMPPreview();
      });
    });
    ["ptmp-role", "ptmp-customer-name", "ptmp-customer-phone", "ptmp-resi"].forEach((id) => {
      const evt = id === "ptmp-role" ? "change" : "input";
      document.getElementById(id).addEventListener(evt, () => updatePTMPPreview());
    });
    document.getElementById("btnPtmpGenerate").addEventListener("click", () => updatePTMPPreview(true));
    document.getElementById("btnPtmpCopy").addEventListener("click", () => {
      copyTextToClipboard(generatePTMPMessage(), "📋 Pesan konfirmasi PTMP disalin!");
    });
    document.getElementById("btnPtmpWa").addEventListener("click", () => {
      openWhatsAppWithPhone(document.getElementById("ptmp-customer-phone").value, generatePTMPMessage());
    });

    // Template #2: PTMP Returan
    document.getElementById("returan-branch-name").addEventListener("input", () => {
      syncBranchName("returan");
      updateReturanPreview();
    });
    ["returan-shop-name", "returan-phone", "returan-resi", "returan-receiver-name", "returan-receiver-role-custom"].forEach((id) => {
      document.getElementById(id).addEventListener("input", () => updateReturanPreview());
    });
    ["returan-date", "returan-time", "returan-tz"].forEach((id) => {
      document.getElementById(id).addEventListener("change", () => updateReturanPreview());
    });
    document.getElementById("returan-receiver-role").addEventListener("change", (e) => {
      const customInp = document.getElementById("returan-receiver-role-custom");
      const isOther = e.target.value === "Lainnya";
      customInp.hidden = !isOther;
      if (isOther) customInp.focus();
      updateReturanPreview();
    });
    document.getElementById("btnReturanGenerate").addEventListener("click", () => updateReturanPreview(true));
    document.getElementById("btnReturanCopy").addEventListener("click", () => {
      copyTextToClipboard(generateReturanMessage(), "📋 Pesan PTMP Returan disalin!");
    });
    document.getElementById("btnReturanWa").addEventListener("click", () => {
      openWhatsAppWithPhone(document.getElementById("returan-phone").value, generateReturanMessage());
    });

    // Template #3: POD Cancel Order
    document.getElementById("podcancel-branch-name").addEventListener("input", () => {
      syncBranchName("podcancel");
      updatePODCancelPreview();
    });
    document.getElementById("podcancel-city-name").addEventListener("input", () => {
      saveTemplatePrefs("podcancel");
      updatePODCancelPreview();
    });
    ["podcancel-greeting", "podcancel-reason-select"].forEach((id) => {
      document.getElementById(id).addEventListener("change", (e) => {
        if (id === "podcancel-greeting") {
          e.target.dataset.userChanged = "1";
        }
        if (id === "podcancel-reason-select") {
          const wrap = document.getElementById("podcancel-other-reason-wrap");
          wrap.hidden = e.target.value !== "lainnya";
        }
        updatePODCancelPreview();
      });
    });
    ["podcancel-sender-name", "podcancel-order-no", "podcancel-other-reason-input"].forEach((id) => {
      document.getElementById(id).addEventListener("input", () => updatePODCancelPreview());
    });
    document.getElementById("btnPodCancelGenerate").addEventListener("click", () => updatePODCancelPreview(true));
    document.getElementById("btnPodCancelCopy").addEventListener("click", () => {
      copyTextToClipboard(generatePODCancelMessage(), "📋 Pesan POD Cancel Order disalin!");
    });
    document.getElementById("btnPodCancelWa").addEventListener("click", () => {
      openWhatsAppWithPhone("", generatePODCancelMessage());
    });

    // Template #4: No WA Tidak Terdaftar
    ["nowa-role", "nowa-source-select"].forEach((id) => {
      document.getElementById(id).addEventListener("change", () => {
        if (id === "nowa-source-select") {
          const wrap = document.getElementById("nowa-other-source-wrap");
          wrap.hidden = document.getElementById(id).value !== "lainnya";
        }
        updateNoWAPreview();
      });
    });
    ["nowa-other-source-input", "nowa-inactive-phone", "nowa-active-phone", "nowa-customer-name"].forEach((id) => {
      document.getElementById(id).addEventListener("input", () => updateNoWAPreview());
    });
    document.getElementById("btnNoWaGenerate").addEventListener("click", () => updateNoWAPreview(true));
    document.getElementById("btnNoWaCopy").addEventListener("click", () => {
      copyTextToClipboard(generateNoWAMessage(), "📋 Pesan No WA Tidak Terdaftar disalin!");
    });
    document.getElementById("btnNoWaWa").addEventListener("click", () => {
      openWhatsAppWithPhone(document.getElementById("nowa-active-phone").value, generateNoWAMessage(), true);
    });

    // Template #5: Konfirmasi Penerima
    ["kp-resi", "kp-customer-name", "kp-isi-paket", "kp-cod-price", "kp-customer-phone"].forEach((id) => {
      document.getElementById(id).addEventListener("input", () => updateKonfirmasiPenerimaPreview());
    });
    document.getElementById("btnKpGenerate").addEventListener("click", () => updateKonfirmasiPenerimaPreview(true));
    document.getElementById("btnKpCopy").addEventListener("click", () => {
      copyTextToClipboard(generateKonfirmasiPenerimaMessage(), "📋 Pesan Konfirmasi Penerima disalin!");
    });
    document.getElementById("btnKpWa").addEventListener("click", () => {
      openWhatsAppWithPhone(document.getElementById("kp-customer-phone").value, generateKonfirmasiPenerimaMessage(), true);
    });

    // Template #6: Konfirmasi TTD Retur
    ["ttdr-branch-name", "ttdr-shop-name", "ttdr-resi", "ttdr-phone"].forEach((id) => {
      document.getElementById(id).addEventListener("input", () => updateTtdReturPreview());
    });
    document.getElementById("ttdr-choice").addEventListener("change", () => updateTtdReturPreview());
    document.getElementById("btnTtdrGenerate").addEventListener("click", () => updateTtdReturPreview(true));
    document.getElementById("btnTtdrCopy").addEventListener("click", () => {
      copyTextToClipboard(generateTtdReturMessage(), "📋 Pesan Konfirmasi TTD Retur disalin!");
    });
    document.getElementById("btnTtdrWa").addEventListener("click", () => {
      openWhatsAppWithPhone(document.getElementById("ttdr-phone").value, generateTtdReturMessage(), true);
    });

    // Tukar Shift & Libur Tim
    document.querySelectorAll(".ts-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setTukarShiftMode(btn.dataset.tsMode);
      });
    });
    document.getElementById("tsSelfSelect").addEventListener("change", (e) => {
      tsState.selfName = e.target.value;
      populateTukarShiftSelects();
      renderTukarShiftRoster();
      updateTukarShiftPreview();
    });
    document.getElementById("tsPartnerSelect").addEventListener("change", (e) => {
      const val = e.target.value;
      tsState.partnerName = val;
      setTukarShiftMode(val === "__NONE__" ? "off" : "swap");
    });
    ["tsDateSelf", "tsDateSwap", "tsDateOffWanted", "tsDateOffReplace", "tsReason"].forEach((id) => {
      const evt = id === "tsReason" ? "input" : "change";
      document.getElementById(id).addEventListener(evt, updateTukarShiftPreview);
    });
    document.getElementById("btnTsSave").addEventListener("click", () => {
      const selfInfo = getResolvedSelf();
      const partnerInfo = getResolvedPartner();
      const waText = buildTukarShiftWaText();
      const reason = document.getElementById("tsReason").value.trim();
      const createdAt = `${getDateKey()} ${getNowTimeStr()}`;
      const summary = tsState.mode === "swap"
        ? `Tukar: ${selfInfo.name} ↔ ${partnerInfo.name}`
        : `Libur Tanpa Tukar: ${selfInfo.name}`;
      const detailDate = tsState.mode === "swap"
        ? `${document.getElementById("tsDateSelf").value || "-"} ↔ ${document.getElementById("tsDateSwap").value || "-"}`
        : `Libur: ${document.getElementById("tsDateOffWanted").value || "-"}`;

      tsState.history.unshift({
        id: `ts_${Date.now()}`,
        mode: tsState.mode,
        selfName: selfInfo.name,
        partnerName: tsState.mode === "swap" ? partnerInfo.name : "-",
        summary,
        meta: `${detailDate}${reason ? ` • ${reason}` : ""} • Disimpan ${createdAt}`,
        waText
      });
      saveTukarShiftHistory();
      renderTukarShiftHistory();
      updateTukarShiftPreview();
      showToast("Pengajuan disimpan ke riwayat!");
    });
    document.getElementById("btnTsCopyWa").addEventListener("click", () => {
      copyTextToClipboard(buildTukarShiftWaText(), "📋 Pesan Tukar Shift disalin!");
    });
    document.getElementById("btnTsSendWa").addEventListener("click", () => {
      openWhatsAppWithPhone("62887435377117", buildTukarShiftWaText());
    });
    document.getElementById("tsRosterSearch").addEventListener("input", (e) => {
      tsState.rosterSearch = e.target.value;
      renderTukarShiftRoster();
    });
    document.getElementById("tsRosterDayFilter").addEventListener("change", (e) => {
      tsState.rosterDay = e.target.value;
      renderTukarShiftRoster();
    });
    document.getElementById("btnTsExportCsv").addEventListener("click", () => {
      if (!tsState.history.length) {
        showToast("Belum ada riwayat untuk diekspor");
        return;
      }
      const csvRows = [["Jenis", "Nama Sendiri", "Tukar Dengan", "Ringkasan", "Keterangan"]];
      tsState.history.forEach((h) => {
        csvRows.push([
          h.mode === "swap" ? "Tukar Shift" : "Libur Tanpa Tukar",
          h.selfName,
          h.partnerName,
          h.summary,
          h.meta
        ]);
      });
      const csvText = "\uFEFF" + csvRows.map((r) =>
        r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")
      ).join("\r\n");
      downloadBlob(new Blob([csvText], { type: "text/csv;charset=utf-8;" }), `TUKAR_SHIFT_PANGERAN_ANTASARI_${getDateKey()}.csv`);
      showToast("Rekap Tukar Shift (.csv) diunduh");
    });

    // Monitor Delivery: File Upload & Drag/Drop
    const mdDropzone = document.getElementById("mdDropzone");
    const mdFileInput = document.getElementById("mdFileInput");
    mdFileInput.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (f) handleMonitorFile(f);
      e.target.value = "";
    });
    mdDropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      mdDropzone.classList.add("dragover");
    });
    mdDropzone.addEventListener("dragleave", () => {
      mdDropzone.classList.remove("dragover");
    });
    mdDropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      mdDropzone.classList.remove("dragover");
      const f = e.dataTransfer?.files?.[0];
      if (f) handleMonitorFile(f);
    });

    // Monitor Delivery: Paste, Sample, Process
    document.getElementById("btnMdSample").addEventListener("click", () => {
      document.getElementById("mdRawInput").value = SAMPLE_DELIVERY_TSV;
      applyParsedDelivery(parseRawDeliveryText(SAMPLE_DELIVERY_TSV));
    });
    document.getElementById("btnMdPaste").addEventListener("click", async () => {
      try {
        if (!navigator.clipboard?.readText) throw new Error("no clipboard");
        const txt = await navigator.clipboard.readText();
        if (txt) {
          document.getElementById("mdRawInput").value = txt;
          applyParsedDelivery(parseRawDeliveryText(txt));
        } else {
          showToast("Clipboard kosong");
        }
      } catch {
        document.getElementById("mdRawInput").focus();
        showToast("Silakan tempel manual (Ctrl+V / tahan & Tempel)");
      }
    });
    document.getElementById("btnMdProcess").addEventListener("click", () => {
      const text = document.getElementById("mdRawInput").value;
      if (!text.trim()) {
        showToast("Tempel data report terlebih dahulu");
        return;
      }
      applyParsedDelivery(parseRawDeliveryText(text));
    });

    // Monitor Delivery: Export & WA
    document.getElementById("btnMdCopyWa").addEventListener("click", () => {
      const rows = getFilteredDeliveryRows();
      if (!rows.length) return;
      copyTextToClipboard(buildMonitorWaText(rows), "Teks Report Delivery WA disalin!");
    });
    document.getElementById("btnMdSendWa").addEventListener("click", () => {
      const rows = getFilteredDeliveryRows();
      if (!rows.length) return;
      const text = buildMonitorWaText(rows);
      const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
      window.open(url, "_blank", "noopener");
    });
    document.getElementById("btnMdDownloadImg").addEventListener("click", downloadMonitorTableImage);
    document.getElementById("btnMdExportCsv").addEventListener("click", exportMonitorCsv);

    // Monitor Delivery: Filters & Sort
    document.getElementById("mdSearchInput").addEventListener("input", (e) => {
      state.md.search = e.target.value;
      renderMonitorDelivery();
    });
    document.getElementById("mdCategoryFilter").addEventListener("change", (e) => {
      state.md.category = e.target.value;
      renderMonitorDelivery();
    });
    document.getElementById("mdSortSelect").addEventListener("change", (e) => {
      state.md.sort = e.target.value;
      renderMonitorDelivery();
    });
    document.getElementById("btnMdTtdPos").addEventListener("click", () => {
      state.md.filterTtdPos = !state.md.filterTtdPos;
      renderMonitorDelivery();
    });
    document.getElementById("btnMdAktif").addEventListener("click", () => {
      state.md.filterAktif = !state.md.filterAktif;
      if (state.md.filterAktif) state.md.filterOff = false;
      renderMonitorDelivery();
    });
    document.getElementById("btnMdOff").addEventListener("click", () => {
      state.md.filterOff = !state.md.filterOff;
      if (state.md.filterOff) state.md.filterAktif = false;
      renderMonitorDelivery();
    });
    document.getElementById("btnMdBelowTarget").addEventListener("click", () => {
      state.md.filterBelowTarget = !state.md.filterBelowTarget;
      renderMonitorDelivery();
    });
    document.getElementById("btnMdResetFilter").addEventListener("click", () => {
      state.md.search = "";
      state.md.category = "ALL";
      state.md.sort = "DELIVERY_DESC";
      state.md.filterTtdPos = false;
      state.md.filterAktif = false;
      state.md.filterOff = false;
      state.md.filterBelowTarget = false;
      renderMonitorDelivery();
      showToast("Filter direset");
    });

    // Monitor Delivery: Config controls
    document.getElementById("mdTargetPct").addEventListener("input", (e) => {
      const val = Number(e.target.value);
      if (val >= 1 && val <= 100) {
        state.md.targetPct = val;
        saveDeliveryState();
        renderMonitorDelivery();
      }
    });
    document.getElementById("mdWaLabelMode").addEventListener("change", (e) => {
      state.md.waLabelMode = e.target.value;
      saveDeliveryState();
      renderMonitorDelivery();
    });
    document.getElementById("mdReportTime").addEventListener("input", (e) => {
      state.md.reportTime = e.target.value;
      saveDeliveryState();
      renderMonitorDelivery();
    });

    // Monitor Delivery: Output tabs (Table vs WA Preview)
    document.querySelectorAll(".md-out-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const out = btn.dataset.out;
        document.querySelectorAll(".md-out-tab").forEach((b) => {
          b.classList.toggle("active", b.dataset.out === out);
        });
        document.getElementById("mdOutTable").classList.toggle("active", out === "table");
        document.getElementById("mdOutWa").classList.toggle("active", out === "wa");
      });
    });
  }

  /* ======================================================================
     KALENDER BAHASA INDONESIA (Pengganti Date Picker Bawaan Browser)
  ====================================================================== */
  const idCalState = {
    activeInput: null,
    viewYear: now.getFullYear(),
    viewMonth: now.getMonth()
  };

  function formatIndoButtonLabel(ymd, isOptional) {
    if (!ymd) return isOptional ? "Pilih Tanggal (Opsional)" : "Pilih Tanggal";
    return formatIndoDateFull(ymd);
  }

  function refreshIndoDateButton(inputEl) {
    if (!inputEl || !inputEl._indoBtn) return;
    const isOpt = inputEl.dataset.optional === "1";
    const val = inputEl.value;
    const textSpan = inputEl._indoBtn.querySelector(".indo-date-label");
    if (textSpan) textSpan.textContent = formatIndoButtonLabel(val, isOpt);
    inputEl._indoBtn.classList.toggle("is-empty", !val);
  }

  function renderIdCalendarGrid() {
    const monthSel = document.getElementById("idCalMonthSel");
    const yearSel = document.getElementById("idCalYearSel");
    const grid = document.getElementById("idCalDaysGrid");
    if (!monthSel || !yearSel || !grid) return;

    monthSel.value = String(idCalState.viewMonth);
    yearSel.value = String(idCalState.viewYear);

    const firstWeekday = new Date(idCalState.viewYear, idCalState.viewMonth, 1).getDay();
    const totalDays = getDaysInMonth(idCalState.viewYear, idCalState.viewMonth);
    const selectedVal = idCalState.activeInput ? idCalState.activeInput.value : "";
    const todayNow = new Date();
    const todayKey = getDateKey(todayNow.getFullYear(), todayNow.getMonth(), todayNow.getDate());

    let html = "";
    for (let i = 0; i < firstWeekday; i++) {
      html += `<span class="idcal-day is-empty" aria-hidden="true"></span>`;
    }
    for (let d = 1; d <= totalDays; d++) {
      const ymd = getDateKey(idCalState.viewYear, idCalState.viewMonth, d);
      const dow = (firstWeekday + d - 1) % 7;
      const cls = ["idcal-day"];
      if (dow === 0) cls.push("is-sun");
      if (ymd === todayKey) cls.push("is-today");
      if (ymd === selectedVal) cls.push("is-selected");
      html += `<button type="button" class="${cls.join(" ")}" data-cal-ymd="${ymd}">${d}</button>`;
    }
    grid.innerHTML = html;

    grid.querySelectorAll("[data-cal-ymd]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!idCalState.activeInput) return;
        idCalState.activeInput.value = btn.dataset.calYmd;
        refreshIndoDateButton(idCalState.activeInput);
        idCalState.activeInput.dispatchEvent(new Event("change", { bubbles: true }));
        closeIndoDateModal();
      });
    });
  }

  function openIndoDateModal(inputEl) {
    idCalState.activeInput = inputEl;
    const base = inputEl.value;
    if (base && /^\d{4}-\d{2}-\d{2}$/.test(base)) {
      const [y, m] = base.split("-").map((v) => parseInt(v, 10));
      idCalState.viewYear = y;
      idCalState.viewMonth = m - 1;
    } else {
      const t = new Date();
      idCalState.viewYear = t.getFullYear();
      idCalState.viewMonth = t.getMonth();
    }

    const clearBtn = document.getElementById("btnIdCalClear");
    if (clearBtn) clearBtn.hidden = inputEl.dataset.optional !== "1";

    renderIdCalendarGrid();
    document.getElementById("idDateModal").hidden = false;
  }

  function closeIndoDateModal() {
    idCalState.activeInput = null;
    document.getElementById("idDateModal").hidden = true;
  }

  function setupIndoDatePickers() {
    const monthSel = document.getElementById("idCalMonthSel");
    const yearSel = document.getElementById("idCalYearSel");
    if (monthSel && !monthSel.options.length) {
      monthSel.innerHTML = MONTHS_ID.map((m, idx) =>
        `<option value="${idx}">${escapeHtml(m)}</option>`
      ).join("");
      monthSel.addEventListener("change", () => {
        idCalState.viewMonth = Number(monthSel.value);
        renderIdCalendarGrid();
      });
    }
    if (yearSel && !yearSel.options.length) {
      const cy = new Date().getFullYear();
      const yrs = [cy - 1, cy, cy + 1, cy + 2];
      yearSel.innerHTML = yrs.map((y) => `<option value="${y}">${y}</option>`).join("");
      yearSel.addEventListener("change", () => {
        idCalState.viewYear = Number(yearSel.value);
        renderIdCalendarGrid();
      });
    }

    document.querySelectorAll('input[type="date"]').forEach((inp) => {
      if (inp._indoBtn) {
        refreshIndoDateButton(inp);
        return;
      }
      inp.classList.add("indo-date-native");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "indo-date-btn";
      btn.innerHTML = `<span class="indo-date-label"></span><span aria-hidden="true">📅</span>`;
      btn.addEventListener("click", () => openIndoDateModal(inp));
      inp.insertAdjacentElement("afterend", btn);
      inp._indoBtn = btn;
      inp.addEventListener("change", () => refreshIndoDateButton(inp));
      refreshIndoDateButton(inp);
    });

    document.getElementById("btnCloseIdDateModal").addEventListener("click", closeIndoDateModal);
    document.getElementById("btnIdCalClose").addEventListener("click", closeIndoDateModal);
    document.getElementById("idDateModal").addEventListener("click", (e) => {
      if (e.target.id === "idDateModal") closeIndoDateModal();
    });
    document.getElementById("btnIdCalPrev").addEventListener("click", () => {
      idCalState.viewMonth -= 1;
      if (idCalState.viewMonth < 0) {
        idCalState.viewMonth = 11;
        idCalState.viewYear -= 1;
      }
      renderIdCalendarGrid();
    });
    document.getElementById("btnIdCalNext").addEventListener("click", () => {
      idCalState.viewMonth += 1;
      if (idCalState.viewMonth > 11) {
        idCalState.viewMonth = 0;
        idCalState.viewYear += 1;
      }
      renderIdCalendarGrid();
    });
    document.getElementById("btnIdCalToday").addEventListener("click", () => {
      if (!idCalState.activeInput) return;
      const t = new Date();
      idCalState.activeInput.value = getDateKey(t.getFullYear(), t.getMonth(), t.getDate());
      refreshIndoDateButton(idCalState.activeInput);
      idCalState.activeInput.dispatchEvent(new Event("change", { bubbles: true }));
      closeIndoDateModal();
    });
    document.getElementById("btnIdCalClear").addEventListener("click", () => {
      if (!idCalState.activeInput) return;
      idCalState.activeInput.value = "";
      refreshIndoDateButton(idCalState.activeInput);
      idCalState.activeInput.dispatchEvent(new Event("change", { bubbles: true }));
      closeIndoDateModal();
    });
  }

  function init() {
    initPeriodSelectors();
    setupIndoDatePickers();
    bindEvents();
    applyAuthState();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
