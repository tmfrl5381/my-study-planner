// My Study Planner - Simplified Digital Study Diary

(function () {
  "use strict";

  const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
  const REVIEW_STATUSES = ["이해 필요", "강의 시청 예정", "복습 중", "선생님께 질문하기", "이해 완료"];
  const SUBJECTS = ["수학", "영어", "국어", "과학", "사회", "한국사", "독서논술", "운동", "자유 독서", "방문학습", "기타"];

  const ALL_DONE_MESSAGES = [
    "오늘도 정말 수고했어.\n이제 마음 편히 네 시간을 즐겨.",
    "오늘 해야 할 공부를 모두 마쳤어요.\n남은 하루는 가볍게 쉬어도 좋아요.",
    "스스로와의 약속을 끝까지 지켰네요.\n오늘도 참 잘했어요.",
    "오늘의 필수 학습 100% 달성!\n편안한 저녁 시간 보내세요."
  ];

  // ---------- Helpers ----------
  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function uid(prefix) {
    return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
  }

  function getKSTNow() {
    const now = new Date();
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    return new Date(utc + 9 * 3600000);
  }

  function toDateKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(key, delta) {
    const d = parseDateKey(key);
    d.setDate(d.getDate() + delta);
    return toDateKey(d);
  }

  function getDayNum(key) { return parseDateKey(key).getDay(); }

  function formatKoreanDate(key) {
    const d = parseDateKey(key);
    return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
  }

  function getWeekRange(key) {
    const d = parseDateKey(key);
    const day = d.getDay();
    const diffToMon = day === 0 ? -6 : 1 - day;
    const mon = new Date(d);
    mon.setDate(d.getDate() + diffToMon);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    return { start: toDateKey(mon), end: toDateKey(sun) };
  }

  function getVisitCycle(key) {
    const d = parseDateKey(key);
    const day = d.getDay();
    const diffToFri = day >= 5 ? -(day - 5) : -(day + 2);
    const fri = new Date(d);
    fri.setDate(d.getDate() + diffToFri);
    const thu = new Date(fri);
    thu.setDate(fri.getDate() + 6);
    return { start: toDateKey(fri), due: toDateKey(thu) };
  }

  function lsGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }

  function safeSave(key, val, silent) {
    try {
      const s = JSON.stringify(val);
      localStorage.setItem(key, s);
      if (localStorage.getItem(key) !== s) {
        showToast("저장에 실패했습니다. 다시 시도해 주세요.");
        return false;
      }
      if (!silent) showToast("저장되었습니다");
      return true;
    } catch (e) {
      showToast("저장에 실패했습니다. 저장 공간을 확인해 주세요.");
      return false;
    }
  }

  function readImageResized(file, cb) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const max = 720;
        let w = img.width, h = img.height;
        if (w > max || h > max) {
          if (w > h) { h = Math.round((h * max) / w); w = max; }
          else { w = Math.round((w * max) / h); h = max; }
        }
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        cb(c.toDataURL("image/jpeg", 0.76));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function getSubjectKey(subj) {
    const s = subj || "";
    if (s.includes("수학") || s.includes("연산")) return "math";
    if (s.includes("영어")) return "eng";
    if (s.includes("국어")) return "kor";
    if (s.includes("과학")) return "sci";
    if (s.includes("사회")) return "soc";
    if (s.includes("한국사") || s.includes("역사")) return "his";
    if (s.includes("논술")) return "essay";
    if (s.includes("운동") || s.includes("줄넘기")) return "sport";
    if (s.includes("독서")) return "read";
    return "kor";
  }

  function dotCls(subj) { return "dot-" + getSubjectKey(subj); }

  // ---------- Dynamic Academy Resolution ----------
  function getActiveTermForDate(dateKey) {
    const term = lsGet("msp_term", "semester");
    const vac = lsGet("msp_vacation", { start: "", end: "" });
    if (vac.start && vac.end && dateKey >= vac.start && dateKey <= vac.end) return "vacation";
    return term;
  }

  function getAcademyByRole(role, termOverride) {
    const term = termOverride || getActiveTermForDate(TODAY_KEY);
    const prefix = term === "vacation" ? "vac_" : "acad_";
    const all = lsGet("msp_academies", []);
    let found = all.find((a) => a.id === prefix + role);
    if (!found) found = all.find((a) => a.id === (term === "vacation" ? "acad_" : "vac_") + role);
    return found || null;
  }

  function getAcademyName(role, fallback) {
    const ac = getAcademyByRole(role);
    return ac && ac.name ? ac.name : fallback;
  }

  function resolvePlanTitle(p) {
    if (!p) return "";
    if (p.linkedType === "math") return p.title.replace(/수학학원/g, getAcademyName("math", "수학학원"));
    if (p.linkedType === "eng_online") return `${getAcademyName("eng", "영어학원")} 온라인 숙제`;
    if (p.linkedType === "essay") return p.title.replace(/독서논술/g, getAcademyName("essay", "독서논술"));
    if (p.linkedType === "visit") return `${getAcademyName("vkor", "방문학습").replace(/\s*\(.*\)/, "")} 주간 학습`;
    return p.title;
  }

  // ---------- Workbook Auto-Sync ----------
  function parseDailyPages(wb) {
    const m = (wb.dailyAmount || "").match(/(\d+)\s*(?:~|-)?\s*(\d+)?/);
    if (!m) return 0;
    return m[2] ? Number(m[2]) : Number(m[1]);
  }

  function getWorkbookNextRange(wb) {
    const step = parseDailyPages(wb);
    if (!step) return wb.dailyAmount || "";
    const cur = wb.currentPage || 0;
    const start = Math.min(wb.totalPages, Math.max(wb.startPage || 1, cur + 1));
    const end = Math.min(wb.totalPages, start + step - 1);
    if (cur >= wb.totalPages) return "완독 완료";
    return `${start}~${end}쪽`;
  }

  function syncWorkbookForTask(item, isNowDone) {
    const wbs = lsGet("msp_workbooks", []);
    let wb = null;
    if (item.linkedType && item.linkedType.startsWith("wb_")) {
      wb = wbs.find((w) => w.id === item.linkedType);
    }
    if (!wb) {
      wb = wbs.find((w) => item.title && item.title.includes(w.title.split(" ")[0]));
    }
    if (!wb) return;
    const step = parseDailyPages(wb);
    if (!step) return;

    if (isNowDone && !item.wbSynced) {
      const base = Math.max((wb.startPage || 1) - 1, wb.currentPage || 0);
      wb.currentPage = Math.min(wb.totalPages, base + step);
      item.wbSynced = true;
      item.wbSyncedPages = step;
      safeSave("msp_workbooks", wbs, true);
    } else if (!isNowDone && item.wbSynced) {
      const rollback = item.wbSyncedPages || step;
      wb.currentPage = Math.max(0, (wb.currentPage || 0) - rollback);
      item.wbSynced = false;
      safeSave("msp_workbooks", wbs, true);
    }
  }

  function getDisplayedTaskTitle(item) {
    if (item.linkedType === "wb_o2_sci") {
      const wb = lsGet("msp_workbooks", []).find((w) => w.id === "wb_o2_sci");
      if (wb && !item.done) return `오투 과학 ${getWorkbookNextRange(wb)}`;
    }
    if (item.linkedType === "wb_hankkeut_soc") {
      const wb = lsGet("msp_workbooks", []).find((w) => w.id === "wb_hankkeut_soc");
      if (wb && !item.done) return `한끝 사회 ${getWorkbookNextRange(wb)}`;
    }
    if (item.linkedType === "math") return item.title.replace(/수학학원/g, getAcademyName("math", "수학학원"));
    if (item.linkedType === "eng_online") return `${getAcademyName("eng", "영어학원")} 온라인 숙제`;
    if (item.linkedType === "essay") return item.title.replace(/독서논술/g, getAcademyName("essay", "독서논술"));
    if (item.linkedType === "visit") return item.title.replace(/방문학습/g, getAcademyName("vkor", "방문학습").replace(/\s*\(.*\)/, ""));
    return item.title;
  }

  // ---------- Seed Once ----------
  function seedIfNeeded() {
    if (localStorage.getItem("msp_init_v1")) return;
    const todayKey = toDateKey(getKSTNow());
    const week = getWeekRange(todayKey);
    const visitCycle = getVisitCycle(todayKey);
    safeSave("msp_mode", "student", true);
    safeSave("msp_term", "semester", true);
    safeSave("msp_vacation", { start: "", end: "" }, true);
    safeSave("msp_academies", DEFAULT_ACADEMIES, true);
    safeSave("msp_weekly_plan", DEFAULT_WEEKLY_PLAN, true);
    safeSave("msp_math_hw", [], true);
    safeSave("msp_eng_hw", { onlineWeekStart: week.start, onlineDue: week.end, online: [], paper: [], grammar: [], other: [] }, true);
    safeSave("msp_visit_kor", { cycleStart: visitCycle.start, dueDate: visitCycle.due, total: 0, done: 0, todayDone: 0, todayDate: todayKey, unit: "장" }, true);
    safeSave("msp_visit_math", { cycleStart: visitCycle.start, dueDate: visitCycle.due, total: 0, done: 0, todayDone: 0, todayDate: todayKey, unit: "장" }, true);
    safeSave("msp_visit_sci", { cycleStart: visitCycle.start, dueDate: visitCycle.due, total: 0, done: 0, todayDone: 0, todayDate: todayKey, unit: "장" }, true);
    safeSave("msp_essay_notices", [], true);
    safeSave("msp_workbooks", DEFAULT_WORKBOOKS, true);
    safeSave("msp_reading", [], true);
    safeSave("msp_reviews", [], true);
    safeSave("msp_ebs_bookmarks", [], true);
    safeSave("msp_events", [], true);
    safeSave("msp_mom_letter", { text: "", date: "", read: false }, true);
    safeSave("msp_mom_archive", [], true);
    safeSave("msp_quote_state", { date: todayKey, index: 0 }, true);
    localStorage.setItem("msp_init_v1", "1");
  }

  // ---------- State ----------
  const TODAY_KEY = toDateKey(getKSTNow());
  let state = {
    activeTab: sessionStorage.getItem("msp_active_tab") || "today",
    plannerView: sessionStorage.getItem("msp_planner_view") || "matrix",
    hwView: sessionStorage.getItem("msp_hw_view") || "math",
    bookView: sessionStorage.getItem("msp_book_view") || "workbooks",
    settingsTerm: sessionStorage.getItem("msp_settings_term") || lsGet("msp_term", "semester"),
    calYear: getKSTNow().getFullYear(),
    calMonth: getKSTNow().getMonth(),
    calSelectedDate: TODAY_KEY,
    reviewFilterStatus: "전체",
    doneCollapsed: false
  };

  // ---------- Toast & Modal ----------
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("cheerToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function openModal(title, html, onMount) {
    document.getElementById("modalTitle").textContent = title;
    const body = document.getElementById("modalBody");
    body.innerHTML = html;
    document.getElementById("modalBackdrop").classList.add("open");
    if (onMount) onMount(body);
  }

  function closeModal() {
    document.getElementById("modalBackdrop").classList.remove("open");
    document.getElementById("modalBody").innerHTML = "";
    maybeShowMomPopup();
  }

  function showConfirmModal(message, onConfirm) {
    openModal("확인", `
      <p style="margin:0 0 14px; font-size:14px;">${esc(message)}</p>
      <div class="flex-between">
        <button type="button" class="btn-secondary" style="flex:1;" id="confirmNoBtn">취소</button>
        <button type="button" class="btn-primary" style="flex:1; background:#B85A5A;" id="confirmYesBtn">확인</button>
      </div>
    `, (body) => {
      body.querySelector("#confirmNoBtn").onclick = closeModal;
      body.querySelector("#confirmYesBtn").onclick = () => { closeModal(); onConfirm(); };
    });
  }

  // ---------- 💌 엄마의 한마디 큰 팝업 ----------
  // 플래너를 켤 때마다(앱 열기·새로고침·PIN 해제 진입) 메시지가 비어 있지 않으면 화면 가운데에 크게 띄운다.
  // 닫아도 기억하지 않고 이번에 열린 화면(메모리)에서만 닫힘 상태를 유지하므로, 다시 켜면 또 뜨고 같은 세션의 탭 이동에서는 또 뜨지 않는다.
  const momPopupState = { open: false, dismissedKey: "", key: "", letter: null };

  function momLetterText(l) {
    return l && typeof l.text === "string" ? l.text.trim() : "";
  }

  function momLetterKey(l) {
    const text = momLetterText(l);
    if (!text) return "";
    const raw = String((l && l.date) || "") + "|" + text;
    let h = 5381;
    for (let i = 0; i < raw.length; i++) h = ((h << 5) + h + raw.charCodeAt(i)) >>> 0;
    return "v1_" + h.toString(36) + "_" + raw.length;
  }

  function momPopupShow(letter) {
    const backdrop = document.getElementById("momPopupBackdrop");
    if (!backdrop) return false;
    const text = momLetterText(letter);
    if (!text) return false;
    document.getElementById("momPopupBody").textContent = text;
    const dateEl = document.getElementById("momPopupDate");
    if (dateEl) {
      dateEl.textContent = letter.date ? formatKoreanDate(letter.date) : "";
      dateEl.style.display = letter.date ? "block" : "none";
    }
    backdrop.classList.add("open");
    document.body.classList.add("mom-popup-open");
    momPopupState.open = true;
    momPopupState.key = momLetterKey(letter);
    momPopupState.letter = letter;
    return true;
  }

  function momPopupClose(markRead) {
    const backdrop = document.getElementById("momPopupBackdrop");
    const wasOpen = momPopupState.open;
    if (backdrop) backdrop.classList.remove("open");
    document.body.classList.remove("mom-popup-open");
    if (momPopupState.key) momPopupState.dismissedKey = momPopupState.key;
    momPopupState.open = false;
    momPopupState.letter = null;
    if (markRead && wasOpen) {
      const l = lsGet("msp_mom_letter", { text: "", date: "", read: false });
      if (momLetterText(l) && !l.read) {
        l.read = true;
        safeSave("msp_mom_letter", l, true);
        if (state.activeTab === "today") renderToday();
      }
    }
  }

  // force=true: 오늘 탭의 '크게 다시 보기'처럼 사용자가 직접 다시 열 때
  function maybeShowMomPopup(force) {
    if (momPopupState.open) return false;
    const letter = lsGet("msp_mom_letter", { text: "", date: "", read: false });
    const key = momLetterKey(letter);
    if (!key) return false;
    if (!force && momPopupState.dismissedKey === key) return false;
    if (document.hidden) return false;
    const modal = document.getElementById("modalBackdrop");
    if (!force && modal && modal.classList.contains("open")) return false; // 다른 창을 닫으면 그때 띄운다
    return momPopupShow(letter);
  }

  function getDailyQuote() {
    const qs = lsGet("msp_quote_state", { date: TODAY_KEY, index: 0 });
    if (qs.date !== TODAY_KEY) {
      const nextIdx = (qs.index + 1) % MSP_QUOTES.length;
      safeSave("msp_quote_state", { date: TODAY_KEY, index: nextIdx }, true);
      return MSP_QUOTES[nextIdx];
    }
    return MSP_QUOTES[qs.index % MSP_QUOTES.length];
  }

  function getDailyAllDoneMessage() {
    const d = parseDateKey(TODAY_KEY);
    return ALL_DONE_MESSAGES[(d.getFullYear() * 366 + d.getMonth() * 31 + d.getDate()) % ALL_DONE_MESSAGES.length];
  }

  function showRandomCheerToast() {
    showToast(MSP_QUOTES[Math.floor(Math.random() * MSP_QUOTES.length)]);
  }

  // ---------- Day Data ----------
  // 주간 계획의 자동 항목이 연결된 학원 역할 (휴강일·한우리 규칙에 사용)
  const ACADEMY_ROLE_BY_LINKED = { math: "math", eng_online: "eng", essay: "essay", visit: "vkor" };

  function getAcademyForDateByRole(role, dateKey) {
    const term = getActiveTermForDate(dateKey);
    const all = lsGet("msp_academies", []);
    const main = term === "vacation" ? "vac_" : "acad_";
    const other = term === "vacation" ? "acad_" : "vac_";
    return all.find((a) => a.id === main + role) || all.find((a) => a.id === other + role) || null;
  }

  function isAcademyCancelledOn(dateKey, role) {
    const acad = getAcademyForDateByRole(role, dateKey);
    const ex = acad && acad.exceptions && acad.exceptions[dateKey];
    return !!(ex && ex.type === "cancel");
  }

  // 주간 계획에서 날짜별 목록으로 자동으로 옮겨지는 항목인지 (사용자가 직접 추가한 항목은 linkedPlanId가 없음)
  function isAutoPlanItem(item) {
    return !!(item && item.linkedPlanId && String(item.id || "").indexOf("plan_") === 0);
  }

  // 한우리(독서논술) 숙제는 오늘 탭에 매일 자동으로 반복하지 않는다.
  // 알림톡 숙제는 플래너 → 학원 숙제 → 한우리 탭에서 보고 체크하고, 주간 계획표에는 그대로 남는다.
  // 이미 체크한 기록(done)과 사용자가 직접 추가한 항목은 그대로 둔다.
  function isHiddenAutoEssayItem(item) {
    return !!(item && item.linkedType === "essay" && !item.done && (isAutoPlanItem(item) || item.linkedNoticeId));
  }

  // 휴강일(exceptions cancel)에는 그 학원의 자동 항목이 오늘 탭에 뜨지 않는다 (이미 체크한 기록은 보존).
  function isHiddenAutoAcademyItem(item, dateKey) {
    if (!item || item.done) return false;
    const role = ACADEMY_ROLE_BY_LINKED[item.linkedType || ""];
    if (!role) return false;
    if (!isAutoPlanItem(item) && !item.linkedNoticeId) return false;
    return isAcademyCancelledOn(dateKey, role);
  }

  function isAutoItemHiddenOn(item, dateKey) {
    return isHiddenAutoEssayItem(item) || isHiddenAutoAcademyItem(item, dateKey);
  }

  function ensureDayData(dateKey) {
    const existing = lsGet("msp_day_" + dateKey, null);
    if (existing && Array.isArray(existing.items)) return existing;
    const dayNum = getDayNum(dateKey);
    const dayPlan = lsGet("msp_weekly_plan", []).filter((p) => p.day === dayNum);

    const vKor = lsGet("msp_visit_kor", { total: 0, done: 0 });
    const vMath = lsGet("msp_visit_math", { total: 0, done: 0 });
    const vSci = lsGet("msp_visit_sci", { total: 0, done: 0 });
    const visitHasRemaining = (vKor.total > 0 && vKor.done < vKor.total) || (vMath.total > 0 && vMath.done < vMath.total) || (vSci.total > 0 && vSci.done < vSci.total);

    const items = [];
    dayPlan.forEach((p, idx) => {
      if (p.linkedType === "visit" && !visitHasRemaining) return;
      if (p.linkedType === "essay") return; // 한우리 숙제는 학원 숙제 → 한우리 탭 전용
      const role = ACADEMY_ROLE_BY_LINKED[p.linkedType || ""];
      if (role && isAcademyCancelledOn(dateKey, role)) return; // 학원 휴강일에는 그 학원 자동 항목을 넣지 않는다
      items.push({
        id: "plan_" + p.id,
        title: resolvePlanTitle(p),
        subject: p.subject,
        bucket: p.bucket,
        optional: !!p.optional,
        done: false,
        doneAt: "",
        memo: p.memo || "",
        linkedType: p.linkedType || "",
        linkedPlanId: p.id,
        order: idx
      });
    });
    return { items };
  }

  function getTimeForDay(acad, dayNum) {
    if (acad.dayTimes && acad.dayTimes[dayNum]) return acad.dayTimes[dayNum];
    return { startTime: acad.startTime || "", endTime: acad.endTime || "", departTime: acad.departTime || "", returnTime: acad.returnTime || "" };
  }

  function getAcademiesForDate(dateKey) {
    const activeTerm = getActiveTermForDate(dateKey);
    const dayNum = getDayNum(dateKey);
    const result = [];
    lsGet("msp_academies", []).filter((a) => a.term === activeTerm).forEach((a) => {
      const ex = (a.exceptions && a.exceptions[dateKey]) || null;
      const dt = getTimeForDay(a, dayNum);
      if (ex && ex.type === "cancel") result.push({ ...a, ...dt, status: "휴강" });
      else if (ex && ex.type === "makeup") result.push({ ...a, ...dt, startTime: ex.startTime || dt.startTime, endTime: ex.endTime || dt.endTime, status: "보강" });
      else if (a.days && a.days.includes(dayNum)) result.push({ ...a, ...dt, status: "정규" });
    });
    result.sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""));
    return result;
  }

  // ---------- Header ----------
  function renderHeader() {
    document.getElementById("headerDateText").textContent = formatKoreanDate(TODAY_KEY);
    const term = lsGet("msp_term", "semester");
    document.getElementById("headerTermBtn").textContent = term === "vacation" ? "방학" : "학기 중";
    const tb = document.getElementById("todayTermBadge");
    if (tb) tb.textContent = term === "vacation" ? "방학 시간표" : "학기 중";

    const mode = lsGet("msp_mode", "student");
    const modeBtn = document.getElementById("headerModeBtn");
    modeBtn.textContent = mode === "guardian" ? "보호자" : "학생";
    modeBtn.classList.toggle("guardian", mode === "guardian");
    document.getElementById("headerSettingsBtn").classList.toggle("active", state.activeTab === "settings");
  }

  // ---------- ① 오늘의 공부 ----------
  function renderToday() {
    document.getElementById("dailyQuoteText").textContent = getDailyQuote();

    const letter = lsGet("msp_mom_letter", { text: "", date: "", read: false });
    const letterBox = document.getElementById("momLetterBanner");
    if (letter && letter.text && letter.text.trim()) {
      letterBox.style.display = "block";
      document.getElementById("momLetterText").textContent = letter.text;
      const readBtn = document.getElementById("momLetterReadBtn");
      readBtn.textContent = letter.read ? "읽음 ✓" : "읽었어요 ♡";
      readBtn.classList.toggle("pink", !letter.read);
    } else {
      letterBox.style.display = "none";
    }

    const dayData = ensureDayData(TODAY_KEY);
    // 자동으로 끼워진 한우리 숙제(미완료)와 휴강일 학원 자동 항목(미완료)은 오늘 탭에 보여주지 않는다 (기록 자체는 보존)
    const items = (dayData.items || []).filter((i) => !isAutoItemHiddenOn(i, TODAY_KEY));

    // 오늘의 필수 공부만 달성률에 포함 (주간 숙제·선택 학습 제외)
    const todayRequired = items.filter((i) => i.bucket === "today" && !i.optional);
    const doneToday = todayRequired.filter((i) => i.done).length;
    const pct = todayRequired.length === 0 ? 0 : Math.round((doneToday / todayRequired.length) * 100);

    document.getElementById("todayProgressPct").textContent = pct + "%";
    document.getElementById("todayDoneCount").textContent = doneToday;
    document.getElementById("todayTotalCount").textContent = todayRequired.length;
    document.getElementById("todayProgressFill").style.width = pct + "%";

    const allDoneBox = document.getElementById("todayAllDoneBox");
    if (todayRequired.length > 0 && doneToday === todayRequired.length) {
      allDoneBox.style.display = "block";
      document.getElementById("todayAllDoneMsg").innerHTML = esc(getDailyAllDoneMessage()).replace(/\n/g, "<br>");
    } else {
      allDoneBox.style.display = "none";
    }

    const activeToday = items.filter((i) => !i.done && i.bucket === "today");
    const activeWeek = items.filter((i) => !i.done && i.bucket === "week");
    const activeOpt = items.filter((i) => !i.done && (i.bucket === "optional" || i.optional));
    const doneItems = items.filter((i) => i.done);

    document.getElementById("countBucketToday").textContent = activeToday.length + "개";
    renderDiaryList("listBucketToday", activeToday, "오늘 필수 공부가 없어요.");

    document.getElementById("wrapBucketWeek").style.display = activeWeek.length > 0 ? "block" : "none";
    document.getElementById("countBucketWeek").textContent = activeWeek.length + "개";
    if (activeWeek.length > 0) renderDiaryList("listBucketWeek", activeWeek, "");

    document.getElementById("wrapBucketOptional").style.display = activeOpt.length > 0 ? "block" : "none";
    document.getElementById("countBucketOptional").textContent = activeOpt.length + "개";
    if (activeOpt.length > 0) renderDiaryList("listBucketOptional", activeOpt, "");

    document.getElementById("wrapBucketDone").style.display = doneItems.length > 0 ? "block" : "none";
    document.getElementById("countBucketDone").textContent = doneItems.length;
    const doneEl = document.getElementById("listBucketDone");
    document.getElementById("btnToggleDoneList").textContent = state.doneCollapsed ? "펼치기" : "접기";
    doneEl.style.display = state.doneCollapsed ? "none" : "flex";
    if (doneItems.length > 0 && !state.doneCollapsed) renderDiaryList("listBucketDone", doneItems, "");

    renderTodaySchedule();
    renderUpcomingDeadlines();
  }

  function renderDiaryList(containerId, list, emptyMsg) {
    const el = document.getElementById(containerId);
    if (list.length === 0) {
      el.innerHTML = emptyMsg ? `<div class="empty-state">${esc(emptyMsg)}</div>` : "";
      return;
    }
    const mode = lsGet("msp_mode", "student");
    el.innerHTML = list.map((item) => `
      <div class="diary-row ${item.done ? "done" : ""}" data-task-id="${esc(item.id)}" data-bucket="${esc(item.bucket)}">
        ${!item.done && mode === "student" ? `<button type="button" class="drag-handle" aria-label="순서 변경"><svg width="12" height="16" viewBox="0 0 14 18" fill="currentColor"><circle cx="4" cy="3" r="1.4"/><circle cx="10" cy="3" r="1.4"/><circle cx="4" cy="9" r="1.4"/><circle cx="10" cy="9" r="1.4"/><circle cx="4" cy="15" r="1.4"/><circle cx="10" cy="15" r="1.4"/></svg></button>` : ""}
        <button type="button" class="check-btn" data-action="toggle-task" data-id="${esc(item.id)}" aria-label="완료 체크">${item.done ? "✓" : ""}</button>
        <span class="subj-dot ${dotCls(item.subject)}"></span>
        <div class="diary-main" data-action="detail-task" data-id="${esc(item.id)}">
          <div class="diary-title">${esc(getDisplayedTaskTitle(item))}</div>
          ${item.memo ? `<div class="diary-sub">${esc(item.memo)}</div>` : ""}
        </div>
        <button type="button" class="more-btn" data-action="detail-task" data-id="${esc(item.id)}" aria-label="상세">⋯</button>
      </div>
    `).join("");

    if (mode === "student") attachDragReorder(el);
  }

  function attachDragReorder(container) {
    let draggingEl = null;
    function moveItemToY(y) {
      if (!draggingEl) return;
      const items = Array.from(container.querySelectorAll(".diary-row:not(.dragging)"));
      for (const t of items) {
        const r = t.getBoundingClientRect();
        if (y < r.top + r.height / 2) { container.insertBefore(draggingEl, t); return; }
      }
      container.appendChild(draggingEl);
    }
    function finishDrag() {
      if (!draggingEl) return;
      draggingEl.classList.remove("dragging");
      const ids = Array.from(container.querySelectorAll(".diary-row")).map((el) => el.dataset.taskId);
      const dayData = ensureDayData(TODAY_KEY);
      const map = {};
      dayData.items.forEach((it) => { map[it.id] = it; });
      const bName = draggingEl.dataset.bucket;
      const others = dayData.items.filter((it) => it.done || it.bucket !== bName);
      dayData.items = [...ids.map((id) => map[id]).filter(Boolean), ...others];
      safeSave("msp_day_" + TODAY_KEY, dayData, true);
      draggingEl = null;
    }
    container.querySelectorAll(".drag-handle").forEach((h) => {
      h.addEventListener("touchstart", (e) => {
        if (e.touches.length !== 1) return;
        e.preventDefault();
        draggingEl = h.closest(".diary-row");
        if (draggingEl) draggingEl.classList.add("dragging");
      }, { passive: false });
      h.addEventListener("touchmove", (e) => {
        if (!draggingEl || e.touches.length !== 1) return;
        e.preventDefault();
        moveItemToY(e.touches[0].clientY);
      }, { passive: false });
      h.addEventListener("touchend", finishDrag);
      h.addEventListener("touchcancel", finishDrag);
    });
  }

  function renderTodaySchedule() {
    const card = document.getElementById("cardTodaySchedule");
    const wrap = document.getElementById("todayScheduleList");
    const acads = getAcademiesForDate(TODAY_KEY);
    const dayNum = getDayNum(TODAY_KEY);
    const events = lsGet("msp_events", []).filter((e) => e.date === TODAY_KEY);
    let html = "";

    if (dayNum === 2 || dayNum === 4) {
      html += `<div class="simple-row"><span><span class="subj-dot dot-eng" style="display:inline-block;margin-right:6px;"></span><strong>${esc(getAcademyName("eng", "영어학원"))} 단어 시험</strong></span><span class="badge">시험</span></div>`;
    }
    acads.forEach((a) => {
      const timeText = a.status === "휴강" ? "" : `${esc(a.startTime || "")}~${esc(a.endTime || "")}`;
      html += `<div class="simple-row"><span><span class="subj-dot ${dotCls(a.name)}" style="display:inline-block;margin-right:6px;"></span><strong>${esc(a.name)}</strong> ${a.status !== "정규" ? `<span class="badge badge-warn">${esc(a.status)}</span>` : ""}</span><span class="card-sub">${timeText}</span></div>`;
    });
    events.forEach((ev) => {
      html += `<div class="simple-row"><span><strong>${esc(ev.title)}</strong></span><span class="badge">${ev.type === "exam" ? "시험" : "일정"}</span></div>`;
    });

    card.style.display = html ? "block" : "none";
    wrap.innerHTML = html;
  }

  function renderUpcomingDeadlines() {
    const card = document.getElementById("cardUpcomingDeadlines");
    const wrap = document.getElementById("upcomingDeadlinesList");
    const list = [];
    const mathName = getAcademyName("math", "수학학원");
    const engName = getAcademyName("eng", "영어학원");

    lsGet("msp_math_hw", []).filter((h) => h.status !== "완료").forEach((h) => {
      list.push({ title: `[${mathName}] ${h.content}`, due: h.dueDate, subj: "수학" });
    });
    const eng = lsGet("msp_eng_hw", { paper: [], grammar: [], other: [] });
    ["paper", "grammar", "other"].forEach((k) => {
      (eng[k] || []).filter((h) => !h.done).forEach((h) => list.push({ title: `[${engName}] ${h.title}`, due: h.dueDate, subj: "영어" }));
    });
    lsGet("msp_events", []).filter((e) => e.date >= TODAY_KEY).forEach((e) => {
      list.push({ title: e.title, due: e.date, subj: "기타" });
    });

    list.sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
    const top = list.slice(0, 4);
    card.style.display = top.length > 0 ? "block" : "none";
    wrap.innerHTML = top.map((it) => `
      <div class="simple-row">
        <span style="min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
          <span class="subj-dot ${dotCls(it.subj)}" style="display:inline-block;margin-right:6px;"></span>${esc(it.title)}
        </span>
        <span class="card-sub" style="flex-shrink:0;">${esc(it.due)}</span>
      </div>
    `).join("");
  }

  // ---------- Task Detail Modal (No main-screen button clutter) ----------
  function handleTaskAction(action, id) {
    const dayData = ensureDayData(TODAY_KEY);
    const idx = dayData.items.findIndex((i) => i.id === id);
    if (idx === -1) return;
    const item = dayData.items[idx];

    if (action === "toggle-task") {
      if (lsGet("msp_mode", "student") === "guardian") {
        showToast("보호자 모드에서는 확인만 가능해요.");
        return;
      }
      item.done = !item.done;
      item.doneAt = item.done ? new Date().toISOString() : "";
      syncWorkbookForTask(item, item.done);
      syncEssayDoneFromDayItem(item);
      syncMathHwFromDayItem(item);
      syncEngHwFromDayItem(item);
      safeSave("msp_day_" + TODAY_KEY, dayData, true);
      renderToday();
      if (item.done) {
        const req = dayData.items.filter((i) => i.bucket === "today" && !i.optional);
        if (req.length > 0 && req.every((i) => i.done)) showToast("♡ 오늘의 공부 완료! 정말 수고했어요.");
        else showRandomCheerToast();
      }
    } else if (action === "detail-task") {
      openModal(getDisplayedTaskTitle(item), `
        <div class="flex-wrap" style="margin-bottom:10px;">
          <span class="badge">${esc(item.subject)}</span>
          <span class="badge badge-gray">${item.bucket === "today" ? "오늘 필수" : item.bucket === "week" ? "이번 주 숙제" : "선택 학습"}</span>
        </div>
        <div class="form-group">
          <label class="form-label">공부 내용</label>
          <input type="text" class="form-control" id="dtTitle" value="${esc(item.title)}">
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">과목</label>
            <select class="form-control" id="dtSubj">${SUBJECTS.map((s) => `<option value="${s}" ${item.subject === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          </div>
          <div class="form-group">
            <label class="form-label">구분</label>
            <select class="form-control" id="dtBucket">
              <option value="today" ${item.bucket === "today" ? "selected" : ""}>오늘 필수</option>
              <option value="week" ${item.bucket === "week" ? "selected" : ""}>이번 주 숙제</option>
              <option value="optional" ${item.bucket === "optional" ? "selected" : ""}>선택 학습</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">메모</label>
          <input type="text" class="form-control" id="dtMemo" value="${esc(item.memo || "")}" placeholder="간단한 메모를 적어두세요">
        </div>
        <button type="button" class="btn-primary" style="width:100%; margin-bottom:10px;" id="dtSaveBtn">수정 · 메모 저장</button>
        <div class="divider"></div>
        <div class="flex-wrap" style="justify-content:space-between;">
          <button type="button" class="mini-btn ebs" id="dtDiffBtn">이해가 어려워요</button>
          <button type="button" class="mini-btn" id="dtMoveBtn">날짜 이동</button>
          <button type="button" class="mini-btn danger" id="dtDelBtn">삭제</button>
        </div>
      `, (body) => {
        body.querySelector("#dtSaveBtn").onclick = () => {
          const t = body.querySelector("#dtTitle").value.trim();
          if (!t) return;
          item.title = t;
          item.subject = body.querySelector("#dtSubj").value;
          item.bucket = body.querySelector("#dtBucket").value;
          item.optional = item.bucket === "optional";
          item.memo = body.querySelector("#dtMemo").value.trim();
          if (safeSave("msp_day_" + TODAY_KEY, dayData)) { closeModal(); renderToday(); }
        };
        body.querySelector("#dtDiffBtn").onclick = () => {
          closeModal();
          openDifficultModal({ subject: item.subject, content: getDisplayedTaskTitle(item) });
        };
        body.querySelector("#dtMoveBtn").onclick = () => {
          openModal("원하는 날짜로 이동", `
            <div class="form-group"><label class="form-label">이동할 날짜</label><input type="date" class="form-control" id="mvDate" value="${addDays(TODAY_KEY, 1)}"></div>
            <button type="button" class="btn-primary" style="width:100%;" id="mvSave">이동하기</button>
          `, (b2) => {
            b2.querySelector("#mvSave").onclick = () => {
              const td = b2.querySelector("#mvDate").value;
              if (!td) return;
              const target = ensureDayData(td);
              if (!target.items.some((x) => x.title === item.title)) target.items.push({ ...item, id: uid("t"), done: false });
              safeSave("msp_day_" + td, target, true);
              dayData.items.splice(idx, 1);
              if (safeSave("msp_day_" + TODAY_KEY, dayData)) { closeModal(); renderToday(); }
            };
          });
        };
        body.querySelector("#dtDelBtn").onclick = () => {
          showConfirmModal("이 공부 항목을 삭제할까요?", () => {
            dayData.items.splice(idx, 1);
            safeSave("msp_day_" + TODAY_KEY, dayData);
            renderToday();
          });
        };
      });
    }
  }

  function openAddTodayTaskModal() {
    openModal("오늘의 공부 추가", `
      <div class="form-group"><label class="form-label">공부 내용</label><input type="text" class="form-control" id="ntTitle" placeholder="예: 오투 과학 6쪽 풀기"></div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">과목</label><select class="form-control" id="ntSubj">${SUBJECTS.map((s) => `<option value="${s}">${s}</option>`).join("")}</select></div>
        <div class="form-group"><label class="form-label">구분</label><select class="form-control" id="ntBucket"><option value="today">오늘 필수</option><option value="week">이번 주 숙제</option><option value="optional">선택 학습</option></select></div>
      </div>
      <div class="form-group"><label class="form-label">메모 (선택)</label><input type="text" class="form-control" id="ntMemo"></div>
      <button type="button" class="btn-primary" style="width:100%;" id="ntSave">추가하기</button>
    `, (body) => {
      body.querySelector("#ntSave").onclick = () => {
        const title = body.querySelector("#ntTitle").value.trim();
        if (!title) return showToast("공부 내용을 입력해 주세요.");
        const dayData = ensureDayData(TODAY_KEY);
        const bucket = body.querySelector("#ntBucket").value;
        dayData.items.push({ id: uid("t"), title, subject: body.querySelector("#ntSubj").value, bucket, optional: bucket === "optional", done: false, doneAt: "", memo: body.querySelector("#ntMemo").value.trim() });
        if (safeSave("msp_day_" + TODAY_KEY, dayData)) { closeModal(); renderToday(); }
      };
    });
  }

  // ---------- ② 플래너 (주간 계획표 매트릭스 · 월간 달력 · 학원 숙제 · 시간표/기록) ----------
  function renderPlanner() {
    document.querySelectorAll("#plannerSubTabs .pill-tab").forEach((b) => b.classList.toggle("active", b.dataset.pview === state.plannerView));
    if (state.plannerView === "matrix") renderWeeklyMatrix();
    else if (state.plannerView === "month") renderMonthCalendar();
    else if (state.plannerView === "homework") renderHomeworkSub();
    else renderTimetableAndStats();
  }

  function renderWeeklyMatrix() {
    const wrap = document.getElementById("plannerContent");
    const week = getWeekRange(TODAY_KEY);
    const dates = Array.from({ length: 7 }, (_, i) => addDays(week.start, i));
    const subjectsOrder = ["수학", "영어", "과학", "사회", "한국사", "독서논술", "방문학습", "기타"];

    // Weekly completion rate (separate from today)
    let wTotal = 0, wDone = 0;
    const dayMap = {};
    dates.forEach((dk) => {
      const d = ensureDayData(dk);
      dayMap[dk] = d;
      d.items.filter((i) => !i.optional && i.bucket !== "optional").forEach((i) => {
        wTotal += 1;
        if (i.done) wDone += 1;
      });
    });
    const wPct = wTotal === 0 ? 0 : Math.round((wDone / wTotal) * 100);

    wrap.innerHTML = `
      <div class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">주간 학습 계획표</h2>
            <div class="card-sub">${week.start} ~ ${week.end} · 주간 달성률 <strong>${wPct}%</strong> (${wDone}/${wTotal})</div>
          </div>
        </div>
        <div class="matrix-wrap">
          <table class="matrix-table">
            <thead>
              <tr>
                <th>과목</th>
                ${dates.map((dk) => {
                  const d = parseDateKey(dk);
                  return `<th class="${dk === TODAY_KEY ? "today-col" : ""}">${WEEKDAYS[d.getDay()]}<br><span style="font-weight:500;">${d.getMonth() + 1}/${d.getDate()}</span></th>`;
                }).join("")}
              </tr>
            </thead>
            <tbody>
              ${subjectsOrder.map((subj) => {
                const hasAny = dates.some((dk) => dayMap[dk].items.some((it) => (subj === "기타" ? !subjectsOrder.slice(0, -1).includes(it.subject) : it.subject === subj)));
                if (!hasAny) return "";
                return `
                  <tr>
                    <td class="matrix-subj-cell"><span class="subj-dot ${dotCls(subj)}" style="display:inline-block;margin-right:5px;"></span>${subj}</td>
                    ${dates.map((dk) => {
                      const cellItems = dayMap[dk].items.filter((it) => (subj === "기타" ? !subjectsOrder.slice(0, -1).includes(it.subject) : it.subject === subj));
                      return `<td>${cellItems.map((it) => `
                        <div class="matrix-item ${it.done ? "done" : ""}" data-mx-date="${dk}" data-mx-id="${esc(it.id)}">
                          <span class="check-btn ${it.done ? "checked" : ""}" style="width:16px;height:16px;border-radius:4px;font-size:10px;margin-top:1px;">${it.done ? "✓" : ""}</span>
                          <span>${esc(getDisplayedTaskTitle(it))}</span>
                        </div>
                      `).join("")}</td>`;
                    }).join("")}
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>`;

    wrap.querySelectorAll("[data-mx-id]").forEach((el) => {
      el.onclick = () => {
        if (lsGet("msp_mode", "student") === "guardian") return showToast("보호자 모드에서는 확인만 가능해요.");
        const dk = el.dataset.mxDate;
        const dd = ensureDayData(dk);
        const it = dd.items.find((x) => x.id === el.dataset.mxId);
        if (!it) return;
        it.done = !it.done;
        it.doneAt = it.done ? new Date().toISOString() : "";
        syncWorkbookForTask(it, it.done);
        syncEssayDoneFromDayItem(it);
        syncMathHwFromDayItem(it);
        syncEngHwFromDayItem(it);
        safeSave("msp_day_" + dk, dd, true);
        renderWeeklyMatrix();
        if (it.done) showRandomCheerToast();
      };
    });
  }

  function renderMonthCalendar() {
    const wrap = document.getElementById("plannerContent");
    const y = state.calYear, m = state.calMonth;
    const firstDay = new Date(y, m, 1);
    const startDate = new Date(y, m, 1 - firstDay.getDay());
    const mathHw = lsGet("msp_math_hw", []);
    const events = lsGet("msp_events", []);

    let gridHtml = "";
    for (let i = 0; i < 42; i++) {
      const cur = new Date(startDate);
      cur.setDate(startDate.getDate() + i);
      const key = toDateKey(cur);
      const acads = getAcademiesForDate(key);
      const hasHw = mathHw.some((h) => h.dueDate === key && h.status !== "완료");
      const hasEv = events.some((e) => e.date === key) || cur.getDay() === 2 || cur.getDay() === 4;
      const saved = lsGet("msp_day_" + key, null);
      const hasDone = saved && (saved.items || []).some((t) => t.done);
      gridHtml += `
        <button type="button" class="cal-day ${cur.getMonth() === m ? "" : "other-month"} ${key === TODAY_KEY ? "today" : ""} ${key === state.calSelectedDate ? "selected" : ""}" data-caldate="${key}">
          <span class="cal-day-num">${cur.getDate()}</span>
          <span class="cal-dots">
            ${acads.some((a) => a.status !== "휴강") ? `<span class="cal-dot dot-acad"></span>` : ""}
            ${hasHw ? `<span class="cal-dot dot-hw"></span>` : ""}
            ${hasEv ? `<span class="cal-dot dot-exam"></span>` : ""}
            ${hasDone ? `<span class="cal-dot dot-done"></span>` : ""}
          </span>
        </button>`;
    }

    const dk = state.calSelectedDate;
    const selAcads = getAcademiesForDate(dk);
    const selEvents = events.filter((e) => e.date === dk);
    const selTasks = ensureDayData(dk).items || [];

    wrap.innerHTML = `
      <div class="col-stack">
        <div class="card">
          <div class="card-head">
            <button type="button" class="mini-btn" id="calPrev">◀</button>
            <h2 class="card-title">${y}년 ${m + 1}월</h2>
            <button type="button" class="mini-btn" id="calNext">▶</button>
          </div>
          <div class="cal-grid" style="margin-bottom:4px;">${WEEKDAYS.map((w) => `<div class="cal-weekday">${w}</div>`).join("")}</div>
          <div class="cal-grid">${gridHtml}</div>
        </div>
        <div class="card">
          <div class="card-head">
            <h3 class="card-title">${formatKoreanDate(dk)}</h3>
            <button type="button" class="mini-btn pink" id="btnAddCalEv">+ 일정/시험</button>
          </div>
          ${selAcads.map((a) => `
            <div class="simple-row">
              <span><strong>${esc(a.name)}</strong> ${a.status === "휴강" ? "" : `(${esc(a.startTime)}~${esc(a.endTime)})`} ${a.status !== "정규" ? `<span class="badge badge-warn">${esc(a.status)}</span>` : ""}</span>
              <button type="button" class="mini-btn" data-acad-ex="${esc(a.id)}">이 날 변경</button>
            </div>
          `).join("")}
          ${selEvents.map((e) => `
            <div class="simple-row">
              <span><strong>${esc(e.title)}</strong> <span class="badge">${e.type === "exam" ? "시험" : "외부일정"}</span></span>
              <button type="button" class="mini-btn danger" data-del-ev="${esc(e.id)}">삭제</button>
            </div>
          `).join("")}
          <div class="section-label">
            <span>이 날의 공부</span>
            <button type="button" class="mini-btn" id="btnBatchMove">다른 날로 이동</button>
          </div>
          ${selTasks.map((t) => `<div class="simple-row"><span style="${t.done ? "text-decoration:line-through;color:var(--ink-soft);" : ""}">${t.done ? "✓ " : ""}${esc(getDisplayedTaskTitle(t))}</span></div>`).join("")}
        </div>
      </div>`;

    wrap.querySelector("#calPrev").onclick = () => { state.calMonth -= 1; if (state.calMonth < 0) { state.calMonth = 11; state.calYear -= 1; } renderMonthCalendar(); };
    wrap.querySelector("#calNext").onclick = () => { state.calMonth += 1; if (state.calMonth > 11) { state.calMonth = 0; state.calYear += 1; } renderMonthCalendar(); };
    wrap.querySelectorAll("[data-caldate]").forEach((b) => { b.onclick = () => { state.calSelectedDate = b.dataset.caldate; renderMonthCalendar(); }; });
    wrap.querySelector("#btnAddCalEv").onclick = () => openAddEventModal(dk);
    wrap.querySelector("#btnBatchMove").onclick = () => openBatchMoveModal(dk);
    wrap.querySelectorAll("[data-acad-ex]").forEach((b) => { b.onclick = () => openAcadExceptionModal(b.dataset.acadEx, dk); });
    wrap.querySelectorAll("[data-del-ev]").forEach((b) => {
      b.onclick = () => showConfirmModal("이 일정을 삭제할까요?", () => {
        safeSave("msp_events", lsGet("msp_events", []).filter((e) => e.id !== b.dataset.delEv));
        renderMonthCalendar();
      });
    });
  }

  function openAddEventModal(dateKey) {
    openModal("외부 일정 · 시험 등록", `
      <div class="form-group"><label class="form-label">일정 이름</label><input type="text" class="form-control" id="evTitle" placeholder="예: 가족 여행, 단원평가"></div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">날짜</label><input type="date" class="form-control" id="evDate" value="${dateKey}"></div>
        <div class="form-group"><label class="form-label">종류</label><select class="form-control" id="evType"><option value="external">외부 일정</option><option value="exam">시험</option></select></div>
      </div>
      <div class="form-group"><label class="form-label">메모</label><input type="text" class="form-control" id="evMemo"></div>
      <button type="button" class="btn-primary" style="width:100%;" id="evSave">저장하기</button>
    `, (body) => {
      body.querySelector("#evSave").onclick = () => {
        const title = body.querySelector("#evTitle").value.trim();
        if (!title) return;
        const list = lsGet("msp_events", []);
        list.push({ id: uid("ev"), title, date: body.querySelector("#evDate").value || dateKey, type: body.querySelector("#evType").value, memo: body.querySelector("#evMemo").value.trim() });
        if (safeSave("msp_events", list)) { closeModal(); renderMonthCalendar(); }
      };
    });
  }

  function openBatchMoveModal(fromDate) {
    const dayData = ensureDayData(fromDate);
    const pending = dayData.items.filter((t) => !t.done);
    if (!pending.length) return showToast("이동할 미완료 공부가 없어요.");
    const earliestDue = lsGet("msp_math_hw", []).filter((h) => h.status !== "완료" && h.dueDate).map((h) => h.dueDate).sort()[0] || "";
    openModal("공부 일정 이동", `
      ${earliestDue ? `<div class="card-soft" style="margin-bottom:8px; font-size:12px;">진행 중인 숙제 마감일(${esc(earliestDue)})을 넘기지 않도록 확인해 주세요.</div>` : ""}
      <div class="form-group"><label class="form-label">이동할 날짜</label><input type="date" class="form-control" id="bmDate" value="${addDays(fromDate, 1)}"></div>
      <button type="button" class="btn-primary" style="width:100%;" id="bmSave">이동하기</button>
    `, (body) => {
      body.querySelector("#bmSave").onclick = () => {
        const td = body.querySelector("#bmDate").value;
        if (!td || td === fromDate) return;
        const target = ensureDayData(td);
        pending.forEach((p) => { if (!target.items.some((x) => x.title === p.title)) target.items.push({ ...p, id: uid("t"), done: false }); });
        dayData.items = dayData.items.filter((t) => t.done);
        safeSave("msp_day_" + td, target, true);
        if (safeSave("msp_day_" + fromDate, dayData)) { closeModal(); renderMonthCalendar(); }
      };
    });
  }

  function openAcadExceptionModal(acadId, dateKey) {
    const all = lsGet("msp_academies", []);
    const acad = all.find((a) => a.id === acadId);
    if (!acad) return;
    const dt = getTimeForDay(acad, getDayNum(dateKey));
    openModal(`${acad.name} (${dateKey})`, `
      <div class="form-group"><label class="form-label">변경 종류</label><select class="form-control" id="exType"><option value="normal">정규</option><option value="cancel">이 날 휴강</option><option value="makeup">보강/시간 변경</option></select></div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">시작</label><input type="time" class="form-control" id="exStart" value="${esc(dt.startTime)}"></div>
        <div class="form-group"><label class="form-label">종료</label><input type="time" class="form-control" id="exEnd" value="${esc(dt.endTime)}"></div>
      </div>
      <button type="button" class="btn-primary" style="width:100%;" id="exSave">저장</button>
    `, (body) => {
      body.querySelector("#exSave").onclick = () => {
        const t = body.querySelector("#exType").value;
        if (!acad.exceptions) acad.exceptions = {};
        if (t === "normal") delete acad.exceptions[dateKey];
        else acad.exceptions[dateKey] = { type: t, startTime: body.querySelector("#exStart").value, endTime: body.querySelector("#exEnd").value };
        if (safeSave("msp_academies", all)) { closeModal(); renderMonthCalendar(); }
      };
    });
  }

  // ---------- 학원 숙제 Sub-tab inside 플래너 ----------
  function renderHomeworkSub() {
    const wrap = document.getElementById("plannerContent");
    const vkorName = getAcademyName("vkor", "방문학습");
    const visitTabLabel = vkorName.includes("눈높이") ? "눈높이" : vkorName;
    wrap.innerHTML = `
      <div class="pill-tabs" id="hwSubTabs">
        <button type="button" class="pill-tab ${state.hwView === "math" ? "active" : ""}" data-hwview="math">${esc(getAcademyName("math", "수학학원"))}</button>
        <button type="button" class="pill-tab ${state.hwView === "english" ? "active" : ""}" data-hwview="english">${esc(getAcademyName("eng", "영어학원"))}</button>
        <button type="button" class="pill-tab ${state.hwView === "visit" ? "active" : ""}" data-hwview="visit">${esc(visitTabLabel)}</button>
        <button type="button" class="pill-tab ${state.hwView === "essay" ? "active" : ""}" data-hwview="essay">${esc(getAcademyName("essay", "독서논술"))}</button>
      </div>
      <div id="hwInner"></div>
    `;
    wrap.querySelectorAll("[data-hwview]").forEach((b) => {
      b.onclick = () => { state.hwView = b.dataset.hwview; sessionStorage.setItem("msp_hw_view", state.hwView); renderHomeworkSub(); };
    });
    const inner = wrap.querySelector("#hwInner");
    if (state.hwView === "math") renderMathHw(inner);
    else if (state.hwView === "english") renderEnglishHw(inner);
    else if (state.hwView === "visit") renderVisitHw(inner);
    else renderEssayHw(inner);
  }

  function defaultMathDueDate(fromKey) {
    const d = getDayNum(fromKey);
    if (d === 1 || d === 3) return addDays(fromKey, 2);
    if (d === 5) return addDays(fromKey, 3);
    return addDays(fromKey, 2);
  }

  function renderMathHw(wrap) {
    const list = lsGet("msp_math_hw", []);
    const mathName = getAcademyName("math", "수학학원");
    wrap.innerHTML = `
      <div class="card">
        <div class="card-head">
          <h3 class="card-title">${esc(mathName)} 숙제</h3>
          <button type="button" class="mini-btn pink" id="btnAddMathHw">+ 숙제 등록</button>
        </div>
        ${list.length === 0 ? `<div class="empty-state">등록된 숙제가 없어요.</div>` : list.map((h) => `
          <div class="diary-row ${h.status === "완료" ? "done" : ""}">
            <button type="button" class="check-btn" data-math-toggle="${esc(h.id)}">${h.status === "완료" ? "✓" : ""}</button>
            <span class="subj-dot dot-math"></span>
            <div class="diary-main" data-math-edit="${esc(h.id)}">
              <div class="diary-title">${esc(h.content)}</div>
              <div class="diary-sub">마감 ${esc(h.dueDate)}${Array.isArray(h.books) && h.books.length ? " · " + h.books.map((b) => `${b.book}${b.pages ? `(${b.pages})` : ""}`).join(", ") : ""}</div>
            </div>
            <button type="button" class="mini-btn danger" data-math-del="${esc(h.id)}">삭제</button>
          </div>
        `).join("")}
      </div>`;
    wrap.querySelector("#btnAddMathHw").onclick = () => openMathHwModal(null, () => renderMathHw(wrap));
    wrap.querySelectorAll("[data-math-toggle]").forEach((b) => {
      b.onclick = () => {
        const all = lsGet("msp_math_hw", []);
        const t = all.find((x) => x.id === b.dataset.mathToggle);
        if (t) {
          t.status = t.status === "완료" ? "진행 중" : "완료";
          if (safeSave("msp_math_hw", all, true)) {
            syncMathHwToDays(t, false);
            renderMathHw(wrap);
            if (t.status === "완료") showRandomCheerToast();
          }
        }
      };
    });
    wrap.querySelectorAll("[data-math-edit]").forEach((b) => {
      b.onclick = () => openMathHwModal(lsGet("msp_math_hw", []).find((x) => x.id === b.dataset.mathEdit), () => renderMathHw(wrap));
    });
    wrap.querySelectorAll("[data-math-del]").forEach((b) => {
      b.onclick = () => showConfirmModal("이 숙제를 삭제할까요?", () => {
        const id = b.dataset.mathDel;
        safeSave("msp_math_hw", lsGet("msp_math_hw", []).filter((x) => x.id !== id));
        removeLinkedDayItems("linkedMathId", id);
        renderMathHw(wrap);
      });
    });
  }

  function openMathHwModal(existing, onDone) {
    const defDue = existing ? existing.dueDate : defaultMathDueDate(TODAY_KEY);
    const initialBooks = (existing && Array.isArray(existing.books) && existing.books.length) ? existing.books : [{ book: existing ? (existing.book || "") : "", pages: existing ? (existing.pages || "") : "" }];
    function bookRowHtml(bk) {
      return `
        <div class="math-book-row card-soft" style="margin-bottom:6px;">
          <div class="form-row">
            <div class="form-group" style="margin-bottom:4px;"><label class="form-label">교재명</label><input type="text" class="form-control mb-book" value="${esc(bk.book || "")}"></div>
            <div class="form-group" style="margin-bottom:4px;"><label class="form-label">페이지 · 번호</label><input type="text" class="form-control mb-pages" value="${esc(bk.pages || "")}"></div>
          </div>
          <div style="text-align:right;"><button type="button" class="mini-btn danger mb-del">삭제</button></div>
        </div>`;
    }
    openModal(existing ? "숙제 수정" : `${getAcademyName("math", "수학학원")} 숙제 등록`, `
      <div class="form-group"><label class="form-label">숙제 내용</label><input type="text" class="form-control" id="mContent" value="${esc(existing ? existing.content : "")}"></div>
      <div class="flex-between" style="margin-bottom:6px;"><span class="form-label" style="margin:0;">교재 (여러 권 추가 가능)</span><button type="button" class="mini-btn pink" id="mAddBook">+ 교재 추가</button></div>
      <div id="mBooksWrap">${initialBooks.map(bookRowHtml).join("")}</div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">제출 마감일</label><input type="date" class="form-control" id="mDue" value="${esc(defDue)}"></div>
        <div class="form-group"><label class="form-label">상태</label><select class="form-control" id="mStatus"><option value="진행 중" ${existing && existing.status === "진행 중" ? "selected" : ""}>진행 중</option><option value="완료" ${existing && existing.status === "완료" ? "selected" : ""}>완료</option></select></div>
      </div>
      <div class="form-group"><label class="form-label">메모 (선택)</label><input type="text" class="form-control" id="mQuestion" value="${esc(existing ? (existing.question || "") : "")}"></div>
      <button type="button" class="btn-primary" style="width:100%;" id="mSaveBtn">저장하기</button>
    `, (body) => {
      const booksWrap = body.querySelector("#mBooksWrap");
      function bindDel() {
        booksWrap.querySelectorAll(".mb-del").forEach((b) => {
          b.onclick = () => {
            if (booksWrap.querySelectorAll(".math-book-row").length <= 1) { b.closest(".math-book-row").querySelectorAll("input").forEach((i) => { i.value = ""; }); return; }
            b.closest(".math-book-row").remove();
          };
        });
      }
      bindDel();
      body.querySelector("#mAddBook").onclick = () => { booksWrap.insertAdjacentHTML("beforeend", bookRowHtml({ book: "", pages: "" })); bindDel(); };
      body.querySelector("#mSaveBtn").onclick = () => {
        const content = body.querySelector("#mContent").value.trim();
        if (!content) return showToast("숙제 내용을 입력해 주세요.");
        const books = Array.from(booksWrap.querySelectorAll(".math-book-row")).map((r) => ({ book: r.querySelector(".mb-book").value.trim(), pages: r.querySelector(".mb-pages").value.trim() })).filter((b) => b.book || b.pages);
        const all = lsGet("msp_math_hw", []);
        const item = { id: existing ? existing.id : uid("mhw"), content, books, book: books.map((b) => b.book).join(", "), pages: books.map((b) => b.pages).join(", "), dueDate: body.querySelector("#mDue").value || defDue, status: body.querySelector("#mStatus").value, question: body.querySelector("#mQuestion").value.trim() };
        if (existing) { const i = all.findIndex((x) => x.id === existing.id); if (i !== -1) all[i] = item; }
        else all.unshift(item);
        if (safeSave("msp_math_hw", all)) {
          closeModal();
          if (existing) syncMathHwToDays(item, true);
          else addMathHwToToday(item);
          if (onDone) onDone();
        }
      };
    });
  }

  function renderEnglishHw(wrap) {
    const week = getWeekRange(TODAY_KEY);
    const engName = getAcademyName("eng", "영어학원");
    const eng = lsGet("msp_eng_hw", { onlineWeekStart: week.start, onlineDue: week.end, online: [], paper: [], grammar: [], other: [] });
    wrap.innerHTML = `
      <div class="col-stack">
        ${[
          { key: "online", title: `${engName} 온라인 숙제 (일요일 마감)` },
          { key: "paper", title: "지면 · 문법 · 기타 숙제" }
        ].map((sec) => {
          const items = sec.key === "online" ? (eng.online || []) : [...(eng.paper || []), ...(eng.grammar || []), ...(eng.other || [])];
          return `
            <div class="card">
              <div class="card-head">
                <h3 class="card-title">${esc(sec.title)}</h3>
                <button type="button" class="mini-btn pink" data-eadd="${sec.key === "online" ? "online" : "paper"}">+ 추가</button>
              </div>
              ${items.length === 0 ? `<div class="empty-state">등록된 숙제가 없어요.</div>` : items.map((x) => `
                <div class="diary-row ${x.done ? "done" : ""}">
                  <button type="button" class="check-btn" data-etog="${esc(x.id)}">${x.done ? "✓" : ""}</button>
                  <span class="subj-dot dot-eng"></span>
                  <div class="diary-main"><div class="diary-title">${esc(x.title)}</div><div class="diary-sub">마감 ${esc(x.dueDate || "")}</div></div>
                  <button type="button" class="mini-btn danger" data-edel="${esc(x.id)}">삭제</button>
                </div>
              `).join("")}
            </div>`;
        }).join("")}
      </div>`;
    wrap.querySelectorAll("[data-eadd]").forEach((b) => {
      const secKey = b.dataset.eadd;
      b.onclick = () => openModal("영어 숙제 등록", `
        <div class="form-group"><label class="form-label">과제 내용</label><input type="text" class="form-control" id="etTitle"></div>
        <div class="form-group"><label class="form-label">마감일</label><input type="date" class="form-control" id="etDue" value="${secKey === "online" ? eng.onlineDue : addDays(TODAY_KEY, 2)}"></div>
        <button type="button" class="btn-primary" style="width:100%;" id="etSave">저장</button>
      `, (body) => {
        body.querySelector("#etSave").onclick = () => {
          const t = body.querySelector("#etTitle").value.trim();
          if (!t) return;
          const targetKey = secKey === "online" ? "online" : "paper";
          if (!Array.isArray(eng[targetKey])) eng[targetKey] = [];
          const item = { id: uid("ehw"), title: t, dueDate: body.querySelector("#etDue").value, done: false };
          eng[targetKey].unshift(item);
          if (safeSave("msp_eng_hw", eng)) {
            closeModal();
            addEngHwToToday(item, targetKey);
            renderEnglishHw(wrap);
          }
        };
      });
    });
    wrap.querySelectorAll("[data-etog]").forEach((b) => {
      b.onclick = () => {
        let toggled = null;
        ["online", "paper", "grammar", "other"].forEach((k) => {
          const t = (eng[k] || []).find((x) => x.id === b.dataset.etog);
          if (t) { t.done = !t.done; toggled = t; }
        });
        if (safeSave("msp_eng_hw", eng, true)) {
          if (toggled) syncEngHwDoneToDays(toggled);
          renderEnglishHw(wrap);
        }
      };
    });
    wrap.querySelectorAll("[data-edel]").forEach((b) => {
      b.onclick = () => showConfirmModal("삭제할까요?", () => {
        const id = b.dataset.edel;
        ["online", "paper", "grammar", "other"].forEach((k) => { eng[k] = (eng[k] || []).filter((x) => x.id !== id); });
        if (safeSave("msp_eng_hw", eng)) {
          removeLinkedDayItems("linkedEngId", id);
          renderEnglishHw(wrap);
        }
      });
    });
  }

  function renderVisitHw(wrap) {
    const cycle = getVisitCycle(TODAY_KEY);
    const vkorAcad = getAcademyByRole("vkor");
    const isVisit = !!(vkorAcad && vkorAcad.name && vkorAcad.name.includes("눈높이"));
    const korName = isVisit ? "눈높이 국어" : getAcademyName("vkor", "방문학습 국어");
    const mathName = isVisit ? "눈높이 수학" : "방문학습 수학 연산";
    const sciName = isVisit ? "눈높이 써밋과학" : "방문학습 과학";
    const labels = { msp_visit_kor: korName, msp_visit_math: mathName, msp_visit_sci: sciName };

    function visitData(key) {
      const base = { cycleStart: cycle.start, dueDate: cycle.due, total: 0, done: 0, todayDone: 0, todayDate: TODAY_KEY, unit: "장" };
      const saved = lsGet(key, null);
      return (saved && typeof saved === "object") ? { ...base, ...saved } : base;
    }
    const kor = visitData("msp_visit_kor");
    const math = visitData("msp_visit_math");
    const sci = visitData("msp_visit_sci");

    function card(key, label, d) {
      const has = d.total > 0;
      const pct = has ? Math.min(100, Math.round((d.done / d.total) * 100)) : 0;
      return `
        <div class="card">
          <div class="card-head">
            <div><h3 class="card-title">${esc(label)}</h3><div class="card-sub">목요일 마감 (${esc(d.dueDate || cycle.due)})</div></div>
            <button type="button" class="mini-btn pink" data-vedit="${key}">분량 입력</button>
          </div>
          ${!has ? `<div class="empty-state">전체 분량을 입력해 주세요.</div>` : `
            <div class="flex-between" style="margin-bottom:4px;"><strong class="progress-big">${pct}%</strong><span class="card-sub">${d.done}/${d.total}${esc(d.unit)} (남음 ${Math.max(0, d.total - d.done)}${esc(d.unit)})</span></div>
            <div class="progress-track" style="margin-bottom:8px;"><div class="progress-fill" style="width:${pct}%"></div></div>
            <div class="flex-between"><button type="button" class="btn-secondary" data-vstep="${key}:-1">-1${esc(d.unit)}</button><button type="button" class="btn-primary" data-vstep="${key}:1">+1${esc(d.unit)} 완료</button></div>
          `}
        </div>`;
    }
    wrap.innerHTML = `<div class="cards-grid visit-grid">${card("msp_visit_kor", korName, kor)}${card("msp_visit_math", mathName, math)}${card("msp_visit_sci", sciName, sci)}</div>`;
    wrap.querySelectorAll("[data-vstep]").forEach((b) => {
      b.onclick = () => {
        const [k, delta] = b.dataset.vstep.split(":");
        const d = visitData(k);
        d.done = Math.max(0, Math.min(d.total, d.done + Number(delta)));
        safeSave(k, d, true);
        renderVisitHw(wrap);
        if (Number(delta) > 0) showRandomCheerToast();
      };
    });
    wrap.querySelectorAll("[data-vedit]").forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.vedit;
        const d = visitData(k);
        openModal(`${labels[k] || "방문학습"} 분량 입력`, `
          <div class="form-row">
            <div class="form-group"><label class="form-label">이번 주 전체</label><input type="number" class="form-control" id="vt" value="${d.total || ""}" min="0"></div>
            <div class="form-group"><label class="form-label">단위</label><select class="form-control" id="vu">${["장", "페이지", "권", "세트"].map((u) => `<option value="${u}" ${d.unit === u ? "selected" : ""}>${u}</option>`).join("")}</select></div>
          </div>
          <div class="form-group"><label class="form-label">누적 완료</label><input type="number" class="form-control" id="vd" value="${d.done || 0}" min="0"></div>
          <button type="button" class="btn-primary" style="width:100%;" id="vs">저장</button>
        `, (body) => {
          body.querySelector("#vs").onclick = () => {
            d.total = Math.max(0, Number(body.querySelector("#vt").value) || 0);
            d.done = Math.max(0, Math.min(d.total || 9999, Number(body.querySelector("#vd").value) || 0));
            d.unit = body.querySelector("#vu").value;
            if (safeSave(k, d)) { closeModal(); renderVisitHw(wrap); }
          };
        });
      };
    });
  }

  function stripNoticeLead(s) {
    let i = 0;
    while (i < s.length) {
      const c = s.charCodeAt(i);
      const skip = c <= 0x20 || c === 0x3000 ||
        (c >= 0x200B && c <= 0x200D) || c === 0xFE0E || c === 0xFE0F || c === 0x20E3 ||
        (c >= 0x2190 && c <= 0x2BFF) || (c >= 0x2600 && c <= 0x27BF) ||
        (c >= 0xD800 && c <= 0xDBFF) || (c >= 0xDC00 && c <= 0xDFFF);
      if (!skip) break;
      i++;
    }
    return s.slice(i).trim();
  }

  function isGenericNoticeHeader(s) {
    return /^\[.*(알림톡|안내|공지|알림).*\]$/.test(s);
  }

  function noticeIsBoilerplate(s) {
    if (/^(안녕하세요|안녕하십니까|반갑습니다)[,\s!.]*/.test(s)) return true;
    if (/(감사합니다|감사해요|고맙습니다|수고하셨습니다|수고하세요|좋은\s*하루)/.test(s) && s.length <= 40) return true;
    return false;
  }

  function noticeHadBullet(raw) {
    const t = String(raw || "").replace(/^[\s\u00A0]+/, "");
    if (/^[-•·*※▶▷◆◇★☆▪▫■□●○◦➤➢➣]/.test(t)) return true;
    if (/^[①-⑩]/.test(t)) return true;
    if (/^\d+\s*[.)]\s*/.test(t)) return true;
    return false;
  }

  function noticeSectionOf(s) {
    const t = s.replace(/[\s:：]+$/g, "").trim();
    if (/^(숙제|과제)(\s*(안내|내용|목록))?$/.test(t)) return "hw";
    if (/^(준비|준비물|준비물\s*목록|수업\s*준비|준비\s*사항)$/.test(t)) return "sup";
    if (/^(교재\s*안내|안내|안내\s*사항|공지|공지\s*사항|알림|참고|참고\s*사항|기타\s*안내)$/.test(t)) return "notes";
    // (제목형 안내 섹션) '📚 이수진 학생 겨울방학 정규수업 안내', '❄️ 한우리 겨울방학 안내' 처럼 안내/공지/알림으로 끝나는 짧은 제목 줄
    if (/(?:안내|공지|알림)(?:\s*사항)?$/.test(t) && t.length <= 40 && !/[.!?~]$/.test(t) && !/[:：]/.test(t)) return "notesHead";
    if (/^(늘\s*)?(감사합니다|고맙습니다|감사해요|수고하셨습니다|수고하세요|좋은\s*하루)/.test(t) && t.length <= 20) return "end";
    return "";
  }

  function parseEssayNotice(raw) {
    const lines = String(raw || "").split(/\r?\n/).map((l) => l.replace(/\u00A0/g, " ").trim()).filter(Boolean);
    const res = { topic: "", schedule: "", homeworks: [], supplies: [], notes: [] };
    const headerLines = [];
    const scanLines = [];
    let sec = "";
    let started = false;
    let lastNoteIsHeading = false;

    function pushItem(secName, text, forceNew) {
      const t = text.trim();
      if (!t) return;
      const isNew = !!forceNew || /^(?:[-•·*※▶▷◆◇★☆▪▫■□●○◦➤➢➣]+|\d+\s*[.)]|[①-⑩])\s*/.test(t);
      const cleaned = t.replace(/^(?:[-•·*※▶▷◆◇★☆▪▫■□●○◦➤➢➣]+|\d+\s*[.)]|[①-⑩])\s*/, "").trim();
      if (!cleaned) return;
      if (secName === "hw") {
        res.homeworks.push({ id: uid("eh"), text: cleaned, done: false });
      } else if (secName === "sup") {
        if (!isNew && res.supplies.length) res.supplies[res.supplies.length - 1].text += " " + cleaned;
        else res.supplies.push({ id: uid("es"), text: cleaned, done: false });
      } else if (secName === "notes") {
        if (!isNew && !lastNoteIsHeading && res.notes.length) res.notes[res.notes.length - 1].text += " " + cleaned;
        else res.notes.push({ id: uid("en"), text: cleaned });
        lastNoteIsHeading = false;
      }
    }

    lines.forEach((rawLine) => {
      const s = stripNoticeLead(rawLine);
      if (!s) return;
      if (noticeIsBoilerplate(s)) return;
      scanLines.push(s);
      const secName = noticeSectionOf(s);
      if (secName) {
        started = true;
        if (secName === "end") { sec = ""; lastNoteIsHeading = false; return; }
        if (secName === "notesHead") {
          sec = "notes";
          res.notes.push({ id: uid("en"), text: "[" + s + "]" });
          lastNoteIsHeading = true;
        } else {
          sec = secName;
          lastNoteIsHeading = false;
        }
        return;
      }
      const inline = s.match(/^(숙제|과제|준비물|준비|교재\s*안내|안내\s*사항|공지\s*사항|공지|안내|알림)\s*[:：]\s*(.+)$/);
      if (inline) {
        const w = inline[1];
        sec = /^(숙제|과제)$/.test(w) ? "hw" : /^(준비물|준비)$/.test(w) ? "sup" : "notes";
        started = true;
        lastNoteIsHeading = false;
        pushItem(sec, inline[2], true);
        return;
      }
      if (sec) { pushItem(sec, s, noticeHadBullet(rawLine)); return; }
      if (!started) headerLines.push(s);
    });

    const firstHeader = headerLines[0] || "";
    const candidates = scanLines.filter((l) => !isGenericNoticeHeader(l));
    const schedRe = /(오전|오후)\s*\d{1,2}(:\d{2})?|\d{1,2}:\d{2}|(내일|오늘|모레)\s*(\([월화수목금토일]\))?/;
    const sessionRe = /차시|특강|수업|['‘’"“”]/;
    let sessionLine = "";
    let schedLine = "";
    candidates.forEach((l) => {
      if (!schedLine && schedRe.test(l)) { schedLine = l; return; }
      if (!sessionLine && sessionRe.test(l) && !schedRe.test(l)) sessionLine = l;
    });
    let fallback = "";
    if (firstHeader) {
      fallback = firstHeader.replace(/^\[|\]$/g, "").replace(/\s*(수업\s*)?(알림톡|안내문?|공지)\s*$/, "").trim() || firstHeader;
    }
    res.topic = sessionLine || fallback || schedLine || "";
    res.schedule = schedLine && schedLine !== res.topic ? schedLine : "";
    if (!res.topic) res.topic = getAcademyName("essay", "한우리") + " 안내문";

    // 숙제/준비 섹션이 없는 일반 공지 안내문: 본문 머리말까지 notes에 담고,
    // 카드 제목으로 이미 보이는 [주제] 제목 줄은 notes에서 뺀다.
    if (res.homeworks.length === 0 && res.supplies.length === 0) {
      const titleTag = "[" + res.topic + "]";
      res.notes = res.notes.filter((x) => x.text !== titleTag);
      const lead = headerLines.filter((l) => !isGenericNoticeHeader(l)).map((l) => ({ id: uid("en"), text: l.replace(/^(?:[-•·*※▶▷◆◇★☆▪▫■□●○◦➤➢➣]+|\d+\s*[.)]|[①-⑩])\s*/, "").trim() })).filter((x) => x.text);
      res.notes = lead.concat(res.notes);
    }
    return res;
  }

  function getEssayDayKeys() {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf("msp_day_") === 0) out.push(k);
    }
    return out;
  }

  // ---------- 학원 숙제 ↔ 오늘 탭 체크리스트 자동 연동 ----------
  function mathHwBookSummary(h) {
    const books = (Array.isArray(h.books) && h.books.length) ? h.books : ((h.book || h.pages) ? [{ book: h.book || "", pages: h.pages || "" }] : []);
    return books.filter((b) => b && (b.book || b.pages)).map((b) => `${b.book || ""}${b.pages ? " " + b.pages : ""}`.trim()).join(", ");
  }

  function mathHwMemo(h) {
    const bk = mathHwBookSummary(h);
    return `${getAcademyName("math", "수학학원")} · 마감 ${h.dueDate || "-"}${bk ? " · " + bk : ""}`;
  }

  function engHwMemo(it) {
    return `${getAcademyName("eng", "영어학원")} · 마감 ${it.dueDate || "-"}`;
  }

  function findLinkedDayItem(linkField, id) {
    const keys = getEssayDayKeys();
    for (let i = 0; i < keys.length; i++) {
      const dd = lsGet(keys[i], null);
      if (!dd || !Array.isArray(dd.items)) continue;
      const found = dd.items.find((it) => it[linkField] === id);
      if (found) return { key: keys[i], day: dd, item: found };
    }
    return null;
  }

  function addLinkedDayItem(linkField, id, fields) {
    if (findLinkedDayItem(linkField, id)) return;
    const dayKey = "msp_day_" + TODAY_KEY;
    const dayData = ensureDayData(TODAY_KEY);
    const entry = { id: uid("t"), optional: false, ...fields };
    entry.doneAt = fields.done ? new Date().toISOString() : "";
    entry[linkField] = id;
    dayData.items.push(entry);
    safeSave(dayKey, dayData, true);
  }

  function updateLinkedDayItem(linkField, id, patch) {
    let count = 0;
    getEssayDayKeys().forEach((k) => {
      const dd = lsGet(k, null);
      if (!dd || !Array.isArray(dd.items)) return;
      let changed = false;
      dd.items.forEach((it) => {
        if (it[linkField] === id) {
          Object.keys(patch).forEach((pk) => { it[pk] = patch[pk]; });
          changed = true;
          count++;
        }
      });
      if (changed) safeSave(k, dd, true);
    });
    return count;
  }

  function removeLinkedDayItems(linkField, id) {
    getEssayDayKeys().forEach((k) => {
      const dd = lsGet(k, null);
      if (!dd || !Array.isArray(dd.items)) return;
      const before = dd.items.length;
      dd.items = dd.items.filter((it) => it[linkField] !== id);
      if (dd.items.length !== before) safeSave(k, dd, true);
    });
  }

  function addMathHwToToday(h) {
    addLinkedDayItem("linkedMathId", h.id, {
      title: h.content || "수학 숙제",
      subject: "수학",
      bucket: "today",
      done: h.status === "완료",
      memo: mathHwMemo(h),
      linkedType: "math_hw"
    });
  }

  function syncMathHwToDays(h, withDetails) {
    const patch = { done: h.status === "완료", doneAt: h.status === "완료" ? new Date().toISOString() : "" };
    if (withDetails) { patch.title = h.content || "수학 숙제"; patch.memo = mathHwMemo(h); }
    return updateLinkedDayItem("linkedMathId", h.id, patch);
  }

  function syncMathHwFromDayItem(item) {
    if (!item || item.linkedMathId === undefined) return;
    const all = lsGet("msp_math_hw", []);
    const h = all.find((x) => x.id === item.linkedMathId);
    if (!h) return;
    const st = item.done ? "완료" : "진행 중";
    if (h.status !== st) { h.status = st; safeSave("msp_math_hw", all, true); }
  }

  function addEngHwToToday(it, secKey) {
    addLinkedDayItem("linkedEngId", it.id, {
      title: it.title || "영어 숙제",
      subject: "영어",
      bucket: secKey === "online" ? "week" : "today",
      done: !!it.done,
      memo: engHwMemo(it),
      linkedType: "eng_hw"
    });
  }

  function syncEngHwDoneToDays(it) {
    return updateLinkedDayItem("linkedEngId", it.id, { done: !!it.done, doneAt: it.done ? new Date().toISOString() : "" });
  }

  function syncEngHwFromDayItem(item) {
    if (!item || item.linkedEngId === undefined) return;
    const eng = lsGet("msp_eng_hw", { online: [], paper: [], grammar: [], other: [] });
    let found = null;
    ["online", "paper", "grammar", "other"].forEach((k) => {
      const t = (eng[k] || []).find((x) => x.id === item.linkedEngId);
      if (t) found = t;
    });
    if (!found) return;
    const d = !!item.done;
    if (!!found.done !== d) { found.done = d; safeSave("msp_eng_hw", eng, true); }
  }

  function syncEssayDoneToDays(noticeId, hwId, done) {
    getEssayDayKeys().forEach((k) => {
      const dd = lsGet(k, null);
      if (!dd || !Array.isArray(dd.items)) return;
      let changed = false;
      dd.items.forEach((it) => {
        if (it.linkedType === "essay" && it.linkedNoticeId === noticeId && it.linkedHwId === hwId) {
          it.done = !!done;
          it.doneAt = done ? new Date().toISOString() : "";
          changed = true;
        }
      });
      if (changed) safeSave(k, dd, true);
    });
  }

  function removeEssayHwFromDays(noticeId) {
    getEssayDayKeys().forEach((k) => {
      const dd = lsGet(k, null);
      if (!dd || !Array.isArray(dd.items)) return;
      const before = dd.items.length;
      dd.items = dd.items.filter((it) => !(it.linkedType === "essay" && it.linkedNoticeId === noticeId));
      if (dd.items.length !== before) safeSave(k, dd, true);
    });
  }

  function syncEssayDoneFromDayItem(item) {
    if (!item || item.linkedType !== "essay" || !item.linkedNoticeId || !item.linkedHwId) return;
    const all = lsGet("msp_essay_notices", []);
    const n = all.find((x) => x.id === item.linkedNoticeId);
    const h = n && (n.homeworks || []).find((x) => x.id === item.linkedHwId);
    if (!h) return;
    const d = !!item.done;
    if (!!h.done !== d) {
      h.done = d;
      safeSave("msp_essay_notices", all, true);
    }
  }

  function renderEssayHw(wrap) {
    const list = lsGet("msp_essay_notices", []);
    const essayName = getAcademyName("essay", "독서논술");
    wrap.innerHTML = `
      <div class="col-stack">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:6px;">${esc(essayName)} 안내문 분석</h3>
          <textarea class="form-control" id="essIn" placeholder="선생님 안내문을 붙여넣으세요"></textarea>
          <button type="button" class="btn-primary" style="width:100%; margin-top:8px;" id="essParse">분석 후 등록</button>
        </div>
        ${list.map((n) => {
          const hws = n.homeworks || [];
          const doneCnt = hws.filter((h) => h.done).length;
          return `
          <div class="card">
            <div class="card-head">
              <div style="min-width:0;">
                <h3 class="card-title">${esc(n.topic)}</h3>
                ${n.schedule ? `<div class="card-sub">${esc(n.schedule)}</div>` : ""}
              </div>
              <button type="button" class="mini-btn danger" data-esdel="${esc(n.id)}">삭제</button>
            </div>
            ${hws.length ? `
              <div class="section-label" style="margin-top:2px;"><span>숙제</span><span>${doneCnt}/${hws.length}</span></div>
              ${hws.map((h) => `<div class="diary-row ${h.done ? "done" : ""}"><button type="button" class="check-btn" data-eshw="${esc(n.id)}:${esc(h.id)}" aria-label="완료 체크">${h.done ? "✓" : ""}</button><div class="diary-main"><div class="diary-title" style="white-space:normal;">${esc(h.text)}</div></div></div>`).join("")}
            ` : ""}
            ${(n.supplies || []).length ? `
              <div class="card-soft" style="margin-top:8px;">
                <div class="form-label" style="margin-bottom:2px;">준비물</div>
                ${(n.supplies || []).map((s) => `<div class="essay-line">${esc(s.text)}</div>`).join("")}
              </div>` : ""}
            ${(n.notes || []).length ? `
              <div class="card-soft" style="margin-top:8px; background:#FFFBF3; border-color:#F3E3CB;">
                <div class="form-label" style="margin-bottom:2px; color:var(--peach-ink);">안내</div>
                ${(n.notes || []).map((x) => `<div class="essay-line${/^\[.+\]$/.test(x.text) ? " essay-heading" : ""}">${esc(x.text)}</div>`).join("")}
              </div>` : ""}
          </div>`;
        }).join("")}
      </div>`;
    wrap.querySelector("#essParse").onclick = () => {
      const raw = wrap.querySelector("#essIn").value.trim();
      if (!raw) return;
      const p = parseEssayNotice(raw);
      const notice = { id: uid("ess"), ...p };
      const all = lsGet("msp_essay_notices", []);
      all.unshift(notice);
      if (!safeSave("msp_essay_notices", all)) return;
      renderEssayHw(wrap);
      showToast(`안내문 등록 완료${p.homeworks.length ? ` · 숙제 ${p.homeworks.length}개는 ${getAcademyName("essay", "독서논술")} 숙제 목록에서 확인해요` : ""}`);
    };
    wrap.querySelectorAll("[data-eshw]").forEach((b) => {
      b.onclick = () => {
        const [nid, hid] = b.dataset.eshw.split(":");
        const all = lsGet("msp_essay_notices", []);
        const n = all.find((x) => x.id === nid);
        const h = n && (n.homeworks || []).find((x) => x.id === hid);
        if (!h) return;
        h.done = !h.done;
        if (safeSave("msp_essay_notices", all, true)) {
          syncEssayDoneToDays(nid, hid, h.done);
          renderEssayHw(wrap);
          if (h.done) showRandomCheerToast();
        }
      };
    });
    wrap.querySelectorAll("[data-esdel]").forEach((b) => {
      b.onclick = () => showConfirmModal("삭제할까요?", () => {
        const nid = b.dataset.esdel;
        safeSave("msp_essay_notices", lsGet("msp_essay_notices", []).filter((x) => x.id !== nid));
        removeEssayHwFromDays(nid);
        renderEssayHw(wrap);
      });
    });
  }

  function renderTimetableAndStats() {
    const wrap = document.getElementById("plannerContent");
    const term = lsGet("msp_term", "semester");
    const acads = lsGet("msp_academies", []).filter((a) => a.term === term);
    const order = [1, 2, 3, 4, 5, 6, 0];
    wrap.innerHTML = `
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">학원 시간표 (${term === "vacation" ? "방학" : "학기 중"})</h2>
          <button type="button" class="mini-btn pink" id="goSetAcad">편집</button>
        </div>
        ${order.map((d) => {
          const list = acads.filter((a) => a.days && a.days.includes(d));
          if (!list.length) return "";
          return `<div class="simple-row"><strong>${WEEKDAYS[d]}</strong><span>${list.map((a) => { const dt = getTimeForDay(a, d); return `${esc(a.name)}(${esc(dt.startTime)}~${esc(dt.endTime)})`; }).join(" · ")}</span></div>`;
        }).join("")}
      </div>`;
    wrap.querySelector("#goSetAcad").onclick = () => switchTab("settings");
  }

  // ---------- ③ 교재 관리 ----------
  function renderBooks() {
    document.querySelectorAll("#bookSubTabs .pill-tab").forEach((b) => b.classList.toggle("active", b.dataset.bookview === state.bookView));
    if (state.bookView === "workbooks") renderWorkbooks();
    else renderFreeReading();
  }

  function renderWorkbooks() {
    const wrap = document.getElementById("booksContent");
    const list = lsGet("msp_workbooks", []);
    wrap.innerHTML = `
      <div class="flex-between" style="margin-bottom:10px;">
        <h2 class="card-title">문제집 진도</h2>
        <button type="button" class="mini-btn pink" id="btnAddWb">+ 교재 추가</button>
      </div>
      <div class="cards-grid">
        ${list.map((wb) => {
          const start = wb.startPage || 1;
          const span = Math.max(1, wb.totalPages - start + 1);
          const done = wb.currentPage >= start ? wb.currentPage - start + 1 : 0;
          const pct = Math.min(100, Math.round((done / span) * 100));
          const nextRange = getWorkbookNextRange(wb);
          return `
            <div class="card">
              <div class="wb-card" data-wb-detail="${esc(wb.id)}" style="cursor:pointer;">
                ${wb.coverData ? `<img src="${wb.coverData}" class="wb-cover" alt="${esc(wb.title)}">` : `<div class="wb-cover">${esc(wb.subject)}</div>`}
                <div style="flex:1; min-width:0;">
                  <div class="flex-between">
                    <strong style="font-size:14.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(wb.title)}</strong>
                    <span class="badge">${pct}%</span>
                  </div>
                  <div class="card-sub">${wb.currentPage || 0} / ${wb.totalPages}p</div>
                  ${nextRange ? `<div class="card-sub" style="color:var(--pink-deep); font-weight:600;">오늘 분량: ${esc(nextRange)}</div>` : ""}
                  <div class="progress-track" style="margin-top:6px;"><div class="progress-fill" style="width:${pct}%"></div></div>
                </div>
              </div>
              <div style="margin-top:8px; text-align:right;">
                <button type="button" class="mini-btn pink" data-wb-prog="${esc(wb.id)}">페이지 기록</button>
              </div>
            </div>`;
        }).join("")}
      </div>`;

    wrap.querySelector("#btnAddWb").onclick = () => openWorkbookModal(null);
    wrap.querySelectorAll("[data-wb-prog]").forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const all = lsGet("msp_workbooks", []);
        const wb = all.find((x) => x.id === b.dataset.wbProg);
        if (!wb) return;
        openModal(`${wb.title} 페이지 기록`, `
          <div class="form-group"><label class="form-label">현재 페이지 (전체 ${wb.totalPages}p)</label><input type="number" class="form-control" id="wbCur" value="${wb.currentPage || 0}" min="0" max="${wb.totalPages}"></div>
          <button type="button" class="btn-primary" style="width:100%;" id="wbSave">저장</button>
        `, (body) => {
          body.querySelector("#wbSave").onclick = () => {
            wb.currentPage = Math.max(0, Math.min(wb.totalPages, Number(body.querySelector("#wbCur").value) || 0));
            if (safeSave("msp_workbooks", all)) { closeModal(); renderWorkbooks(); }
          };
        });
      };
    });
    wrap.querySelectorAll("[data-wb-detail]").forEach((el) => {
      el.onclick = () => {
        const wb = lsGet("msp_workbooks", []).find((x) => x.id === el.dataset.wbDetail);
        if (!wb) return;
        openModal(wb.title, `
          <div class="card-sub" style="margin-bottom:8px;">과목: ${esc(wb.subject)} · 시작 ${wb.startPage || 1}p · 목표일 ${esc(wb.targetDate || "미정")}</div>
          ${wb.note ? `<div class="card-soft" style="margin-bottom:8px; font-size:13px;">${esc(wb.note)}</div>` : ""}
          ${wb.roadmap ? `<div class="card-soft" style="margin-bottom:10px; font-size:12.5px;"><strong>상세 학습 계획</strong><br>${wb.roadmap.map(esc).join("<br>")}</div>` : ""}
          <div class="flex-wrap" style="justify-content:space-between;">
            <button type="button" class="mini-btn ebs" id="wbDiff">이해가 어려워요</button>
            <button type="button" class="mini-btn" id="wbEdit">수정</button>
            <button type="button" class="mini-btn danger" id="wbDel">삭제</button>
          </div>
        `, (body) => {
          body.querySelector("#wbDiff").onclick = () => { closeModal(); openDifficultModal({ subject: wb.subject, book: wb.title }); };
          body.querySelector("#wbEdit").onclick = () => { closeModal(); openWorkbookModal(wb); };
          body.querySelector("#wbDel").onclick = () => showConfirmModal("이 교재를 삭제할까요?", () => {
            safeSave("msp_workbooks", lsGet("msp_workbooks", []).filter((x) => x.id !== wb.id));
            renderWorkbooks();
          });
        });
      };
    });
  }

  function openWorkbookModal(existing) {
    openModal(existing ? "교재 수정" : "새 교재 추가", `
      <div class="form-row">
        <div class="form-group"><label class="form-label">교재명</label><input type="text" class="form-control" id="wbTitle" value="${esc(existing ? existing.title : "")}"></div>
        <div class="form-group"><label class="form-label">과목</label><select class="form-control" id="wbSubj">${SUBJECTS.map((s) => `<option value="${s}" ${existing && existing.subject === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">전체 페이지</label><input type="number" class="form-control" id="wbTotal" value="${existing ? existing.totalPages : 100}" min="1"></div>
        <div class="form-group"><label class="form-label">현재 페이지</label><input type="number" class="form-control" id="wbCur" value="${existing ? (existing.currentPage || 0) : 0}" min="0"></div>
      </div>
      <div class="form-group"><label class="form-label">하루 공부 분량 (예: 6페이지)</label><input type="text" class="form-control" id="wbDaily" value="${esc(existing ? (existing.dailyAmount || "") : "")}"></div>
      <div class="form-group"><label class="form-label">표지 사진</label><input type="file" accept="image/*" class="form-control" id="wbCover"></div>
      <button type="button" class="btn-primary" style="width:100%;" id="wbSaveBtn">저장</button>
    `, (body) => {
      let coverData = existing ? (existing.coverData || "") : "";
      body.querySelector("#wbCover").onchange = (e) => readImageResized(e.target.files[0], (d) => { coverData = d; });
      body.querySelector("#wbSaveBtn").onclick = () => {
        const title = body.querySelector("#wbTitle").value.trim();
        if (!title) return;
        const all = lsGet("msp_workbooks", []);
        const item = { ...(existing || {}), id: existing ? existing.id : uid("wb"), title, subject: body.querySelector("#wbSubj").value, totalPages: Math.max(1, Number(body.querySelector("#wbTotal").value) || 1), currentPage: Math.max(0, Number(body.querySelector("#wbCur").value) || 0), dailyAmount: body.querySelector("#wbDaily").value.trim(), coverData };
        if (existing) { const i = all.findIndex((x) => x.id === existing.id); if (i !== -1) all[i] = item; }
        else all.push(item);
        if (safeSave("msp_workbooks", all)) { closeModal(); renderWorkbooks(); }
      };
    });
  }

  function renderFreeReading() {
    const wrap = document.getElementById("booksContent");
    const list = lsGet("msp_reading", []);
    wrap.innerHTML = `
      <div class="flex-between" style="margin-bottom:10px;">
        <h2 class="card-title">자유 독서</h2>
        <button type="button" class="mini-btn pink" id="btnAddBook">+ 책 기록</button>
      </div>
      <div class="cards-grid">
        ${list.length === 0 ? `<div class="card empty-state">기록한 책이 없어요.</div>` : list.map((b) => {
          const pct = b.totalPages > 0 ? Math.min(100, Math.round(((b.currentPage || 0) / b.totalPages) * 100)) : 0;
          return `
            <div class="card">
              <div class="wb-card">
                ${b.coverData ? `<img src="${b.coverData}" class="wb-cover" alt="${esc(b.title)}">` : `<div class="wb-cover">책</div>`}
                <div style="flex:1; min-width:0;">
                  <div class="flex-between"><strong>${esc(b.title)}</strong><span class="badge ${b.finishDate ? "badge-mint" : ""}">${b.finishDate ? "완독" : pct + "%"}</span></div>
                  <div class="card-sub">${esc(b.author || "")} · ${b.currentPage || 0}/${b.totalPages || 0}p</div>
                </div>
              </div>
              <div style="margin-top:8px; text-align:right;"><button type="button" class="mini-btn danger" data-bdel="${esc(b.id)}">삭제</button></div>
            </div>`;
        }).join("")}
      </div>`;
    wrap.querySelector("#btnAddBook").onclick = () => openModal("독서 기록", `
      <div class="form-row"><div class="form-group"><label class="form-label">책 제목</label><input type="text" class="form-control" id="bt"></div><div class="form-group"><label class="form-label">저자</label><input type="text" class="form-control" id="ba"></div></div>
      <div class="form-row"><div class="form-group"><label class="form-label">전체 쪽</label><input type="number" class="form-control" id="btp" value="200"></div><div class="form-group"><label class="form-label">읽은 쪽</label><input type="number" class="form-control" id="bcp" value="0"></div></div>
      <div class="form-group"><label class="form-label">한 줄 감상</label><input type="text" class="form-control" id="bth"></div>
      <button type="button" class="btn-primary" style="width:100%;" id="bsv">저장</button>
    `, (body) => {
      body.querySelector("#bsv").onclick = () => {
        const title = body.querySelector("#bt").value.trim();
        if (!title) return;
        const all = lsGet("msp_reading", []);
        all.unshift({ id: uid("bk"), title, author: body.querySelector("#ba").value.trim(), totalPages: Number(body.querySelector("#btp").value) || 1, currentPage: Number(body.querySelector("#bcp").value) || 0, thought: body.querySelector("#bth").value.trim() });
        if (safeSave("msp_reading", all)) { closeModal(); renderFreeReading(); }
      };
    });
    wrap.querySelectorAll("[data-bdel]").forEach((b) => {
      b.onclick = () => showConfirmModal("삭제할까요?", () => {
        safeSave("msp_reading", lsGet("msp_reading", []).filter((x) => x.id !== b.dataset.bdel));
        renderFreeReading();
      });
    });
  }

  // ---------- ④ 복습 노트 ----------
  function openDifficultModal(prefill) {
    const subj = SUBJECTS.includes(prefill.subject) ? prefill.subject : "과학";
    openModal("이해가 어려워요 · 복습 등록", `
      <div class="form-row">
        <div class="form-group"><label class="form-label">과목</label><select class="form-control" id="rvSubj">${SUBJECTS.map((s) => `<option value="${s}" ${s === subj ? "selected" : ""}>${s}</option>`).join("")}</select></div>
        <div class="form-group"><label class="form-label">교재</label><input type="text" class="form-control" id="rvBook" value="${esc(prefill.book || "")}"></div>
      </div>
      <div class="form-group"><label class="form-label">페이지</label><input type="text" class="form-control" id="rvPage"></div>
      <div class="form-group"><label class="form-label">질문 메모 / 모르는 내용</label><textarea class="form-control" id="rvDesc">${esc(prefill.content || "")}</textarea></div>
      <div class="form-group"><label class="form-label">문제 사진 (선택)</label><input type="file" accept="image/*" class="form-control" id="rvPhoto"></div>
      <button type="button" class="btn-primary" style="width:100%;" id="rvSave">저장하기</button>
    `, (body) => {
      let photoData = "";
      body.querySelector("#rvPhoto").onchange = (e) => readImageResized(e.target.files[0], (d) => { photoData = d; });
      body.querySelector("#rvSave").onclick = () => {
        const all = lsGet("msp_reviews", []);
        all.unshift({
          id: uid("rev"),
          createdAt: TODAY_KEY,
          subject: body.querySelector("#rvSubj").value,
          book: body.querySelector("#rvBook").value.trim(),
          page: body.querySelector("#rvPage").value.trim(),
          desc: body.querySelector("#rvDesc").value.trim() || "복습 필요",
          photoData,
          status: "이해 필요"
        });
        if (safeSave("msp_reviews", all)) { closeModal(); if (state.activeTab === "review") renderReview(); }
      };
    });
  }

  // ---------- ④-1 영어 문법 콕콕 (핵심 개념 · 미니 퀴즈) ----------
  const GRAMMAR_CONCEPTS = [
    {
      title: "① 동사 뒤 짝꿍",
      pages: "8쪽 · 28쪽 · 29쪽 Tip 4",
      lines: [
        `<code>had better + 동사원형</code> — should 친구! <code>to</code>도 <code>-ing</code>도 X<span class="g-ex"><code>You had better save the file.</code></span>`,
        `<code>make / let / have + 사람 + 동사원형</code> (시키다·허락하다)<span class="g-ex"><code>The teacher let us go home.</code> / <code>She made me apologize.</code></span>`,
        `<code>want / expect / tell / ask + 사람 + to + 동사원형</code> (~하기를 바라다·시키다)<span class="g-ex"><code>The teacher expected us to finish.</code></span>`,
        `<code>used to + 원형</code>(옛날에 ~하곤 했다) vs <code>be used to + -ing</code>(~에 익숙하다) / <code>Would you mind + -ing</code>`
      ]
    },
    {
      title: "② 자동사·타동사 & 전치사",
      pages: "9쪽 Tip 1~4",
      lines: [
        `전치사 없이 바로 목적어: <code>reach</code>, <code>attend</code>, <code>answer</code>, <code>enter</code>, <code>discuss</code>`,
        `전치사 필수: <code>arrive at</code>, <code>participate in</code>, <code>reply to</code>, <code>come into</code>, <code>talk about</code>`,
        `짝꿍 동사: <code>raise</code>(올리다) ↔ <code>rise</code>(오르다), <code>seat</code>(앉히다) ↔ <code>sit</code>(앉다), <code>lay</code>(놓다) ↔ <code>lie</code>(눕다)`,
        `4형식·5형식 금지: <code>explain A to B</code> (<code>explain me A</code> X), <code>tell/ask O to</code> (<code>say O to</code> X)`
      ]
    },
    {
      title: "③ 조동사 과거 & 강한 추측",
      pages: "26~27쪽",
      lines: [
        `<code>should have p.p.</code>(~했어야 했는데 후회) / <code>shouldn't have p.p.</code>(~하지 말았어야 했는데)<span class="g-ex"><code>I should have called you last night.</code></span><span class="g-ex"><code>should</code> 뒤에는 항상 <code>have</code>! <code>should had called</code> X → <code>should have called</code> O</span>`,
        `<code>can't</code>(~일 리가 없다, 강한 부정 추측) vs <code>may not</code>(~아닐지도 모른다)`,
        `조동사 기본 규칙: <code>can speak</code> (<code>can speaks</code> X), <code>Emma doesn't have to</code> (<code>don't</code> X)`
      ]
    },
    {
      title: "④ 헷갈린 2개",
      pages: "Ch1 · Ch2 · Mastery",
      lines: [
        `<code>by</code>(마감: ~까지 끝내기) vs <code>until</code>(계속: ~까지 쭉) vs <code>since</code>(시작 시점 이후 계속)`,
        `현재완료 신호어: <code>twice/ever/never</code>(경험), <code>for/since</code>(계속), <code>lost → has lost</code>(결과) / <code>yesterday</code>는 현재완료 불가`
      ]
    }
  ];

  // 객관식 퀴즈 문제은행 — gq01~gq15는 기본 세트(전체 15문항), gq16~는 같은 토픽을 다양한 문장으로 묻는 변형 문항(적응형 새 세트)
  const GRAMMAR_QUIZ_BASE_COUNT = 15;
  const GRAMMAR_WRITING_BASE_COUNT = 8;

  const GRAMMAR_QUIZ = [
    { id: "gq01", topic: "had better", q: "You had better ____ the file before you close it.", opts: ["save", "to save", "saving", "saves"], a: 0, why: "had better는 should와 같은 조동사! 뒤에는 무조건 동사원형이야 (to도 -ing도 X)." },
    { id: "gq02", topic: "be used to", q: "I am used to ____ early.", opts: ["get up", "getting up", "to get up"], a: 1, why: "be used to는 '~에 익숙하다' → 뒤에 -ing! (used to + 원형은 '옛날에 ~하곤 했다')" },
    { id: "gq03", topic: "used to", q: "My dad ____ swim in this river when he was young.", opts: ["used to", "is used to", "was used to"], a: 0, why: "옛날에 ~하곤 했다 → used to + 동사원형!" },
    { id: "gq04", topic: "let", q: "The teacher let us ____ home early.", opts: ["go", "to go", "going"], a: 0, why: "let + 사람 + 동사원형 (허락하다)!" },
    { id: "gq05", topic: "make", q: "She made me ____ to her.", opts: ["apologize", "to apologize", "apologizing"], a: 0, why: "make + 사람 + 동사원형 (시키다)!" },
    { id: "gq06", topic: "expect", q: "The teacher expected us ____ the project by Friday.", opts: ["finish", "to finish", "finishing"], a: 1, why: "expect + 사람 + to부정사 (~하기를 바라다)!" },
    { id: "gq07", topic: "lie / lay", q: "Please ____ your bag on the desk.", opts: ["lay", "lie", "lain"], a: 0, why: "lay는 '놓다' — 뒤에 목적어(your bag)가 있으면 lay! lie는 '눕다'." },
    { id: "gq08", topic: "전치사", q: "다음 중 어법에 맞는 문장은?", opts: ["Let's discuss about the problem.", "She replied to my email.", "He entered into the room."], a: 1, why: "discuss·enter는 전치사 없이 바로 목적어! reply는 to가 필요해." },
    { id: "gq09", topic: "explain", q: "Can you explain ____?", opts: ["me this rule", "this rule to me", "to me this rule"], a: 1, why: "explain은 4형식 불가 → explain A to B!" },
    { id: "gq10", topic: "should have p.p.", q: "I ____ you last night, but I forgot.", opts: ["should call", "should have called", "should have call"], a: 1, why: "지난 일에 대한 후회 → should have p.p.!" },
    { id: "gq11", topic: "can't", q: "'그가 배고플 리가 없다'를 영어로 하면?", opts: ["He can't be hungry.", "He may not be hungry.", "He shouldn't be hungry."], a: 0, why: "~일 리가 없다는 강한 부정 추측 → can't!" },
    { id: "gq12", topic: "조동사 규칙", q: "다음 중 옳은 문장은?", opts: ["He can speaks English.", "He cans speak English.", "He can speak English."], a: 2, why: "조동사 뒤는 무조건 동사원형! can은 항상 can." },
    { id: "gq13", topic: "by / until", q: "Please finish the report ____ 5 p.m. (5시까지 끝내기)", opts: ["by", "until", "since"], a: 0, why: "마감·기한은 by! ~까지 쭉 계속하는 상태는 until." },
    { id: "gq14", topic: "현재완료 경험", q: "다음 중 현재완료가 '경험'을 나타내는 문장은?", opts: ["I have lost my key.", "She has visited Jeju twice.", "He has lived here since 2020."], a: 1, why: "twice·ever·never는 현재완료 '경험' 신호어!" },
    { id: "gq15", topic: "yesterday", q: "I ____ my homework yesterday.", opts: ["have finished", "finished", "have finish"], a: 1, why: "yesterday 같은 과거 시점이 있으면 현재완료 불가 → 과거형!" },
    // ---- had better ----
    { id: "gq16", topic: "had better", q: "You had better ____ an umbrella. It looks like rain.", opts: ["take", "to take", "taking"], a: 0, why: "had better는 '~하는 게 좋겠어' → 뒤에는 무조건 동사원형 take! (to도 -ing도 X)" },
    { id: "gq17", topic: "had better", q: "You had better ____ late again.", opts: ["not be", "not to be", "don't be"], a: 0, why: "had better 부정은 had better not + 동사원형! (not to be X, don't be X)" },
    { id: "gq18", topic: "had better", q: "다음 중 어법에 맞는 문장은?", opts: ["You had better to see a doctor.", "You had better see a doctor.", "You had better seeing a doctor."], a: 1, why: "had better 뒤에는 항상 동사원형! to부정사도 -ing도 아니에요." },
    // ---- be used to ----
    { id: "gq19", topic: "be used to", q: "She is used to ____ in a noisy place.", opts: ["study", "studying", "to study"], a: 1, why: "be used to는 '~에 익숙하다' → to가 전치사라서 뒤에는 -ing! (studying)" },
    { id: "gq20", topic: "be used to", q: "I'm not used to ____ spicy food.", opts: ["eat", "eating", "ate"], a: 1, why: "be used to(~에 익숙하다) 뒤에는 -ing! → eating" },
    { id: "gq21", topic: "be used to", q: "다음 중 '나는 일찍 일어나는 것에 익숙하다'를 바르게 쓴 문장은?", opts: ["I used to get up early.", "I am used to getting up early.", "I am used to get up early."], a: 1, why: "'~에 익숙하다'는 be used to + -ing! used to + 원형은 '옛날에 ~하곤 했다'." },
    // ---- used to ----
    { id: "gq22", topic: "used to", q: "I ____ play the piano, but I don't now.", opts: ["used to", "am used to", "use to"], a: 0, why: "'옛날에 ~하곤 했다'는 used to + 동사원형! (use to X)" },
    { id: "gq23", topic: "used to", q: "My brother didn't ____ like vegetables.", opts: ["used to", "use to", "using to"], a: 1, why: "부정문은 didn't use to + 동사원형! did 뒤에는 used가 아니라 use." },
    { id: "gq24", topic: "used to", q: "There ____ a small bakery here, but it closed last year.", opts: ["used to be", "used to was", "is used to be"], a: 0, why: "used to 뒤에는 동사원형 be! '여기에 빵집이 있곤 했다' → used to be." },
    // ---- let ----
    { id: "gq25", topic: "let", q: "My mom let me ____ TV after dinner.", opts: ["watch", "to watch", "watching"], a: 0, why: "let + 사람 + 동사원형 (허락하다)! → let me watch" },
    { id: "gq26", topic: "let", q: "Will you let me ____ your phone for a minute?", opts: ["use", "to use", "using"], a: 0, why: "let + 사람 + 동사원형 → let me use!" },
    { id: "gq27", topic: "let", q: "다음 중 어법에 맞는 문장은?", opts: ["She let him to go home.", "She let him go home.", "She let him going home."], a: 1, why: "let + 사람 + 동사원형! to도 -ing도 아니에요." },
    // ---- make ----
    { id: "gq28", topic: "make", q: "The sad movie made us ____.", opts: ["cry", "to cry", "crying"], a: 0, why: "make + 사람 + 동사원형 (시키다)! → made us cry" },
    { id: "gq29", topic: "make", q: "My dad made me ____ my room before dinner.", opts: ["clean", "to clean", "cleaning"], a: 0, why: "make + 사람 + 동사원형 → made me clean" },
    { id: "gq30", topic: "make", q: "다음 중 어법에 맞는 문장은?", opts: ["His joke made everyone to laugh.", "His joke made everyone laughing.", "His joke made everyone laugh."], a: 2, why: "make + 사람 + 동사원형! (to부정사·-ing X)" },
    // ---- expect ----
    { id: "gq31", topic: "expect", q: "I expect you ____ on time.", opts: ["be", "to be", "being"], a: 1, why: "expect + 사람 + to부정사 (~하기를 바라다) → expect you to be" },
    { id: "gq32", topic: "expect", q: "My parents expect me ____ good grades.", opts: ["get", "getting", "to get"], a: 2, why: "expect + 사람 + to + 동사원형! → expect me to get" },
    { id: "gq33", topic: "expect", q: "다음 중 어법에 맞는 문장은?", opts: ["She expected him to call her.", "She expected him call her.", "She expected him calling her."], a: 0, why: "expect + 사람 + to부정사! → expected him to call" },
    // ---- lie / lay ----
    { id: "gq34", topic: "lie / lay", q: "My dog likes to ____ in the sun.", opts: ["lie", "lay", "lain"], a: 0, why: "목적어 없이 '눕다' → lie! lay는 뒤에 목적어가 필요한 '놓다'." },
    { id: "gq35", topic: "lie / lay", q: "Don't ____ on the cold floor.", opts: ["lie", "lay", "lain"], a: 0, why: "목적어 없는 '눕다'는 lie! (lay는 '놓다')" },
    { id: "gq36", topic: "lie / lay", q: "I'm tired. I want to ____ down for a while.", opts: ["lie", "lay", "lain"], a: 0, why: "'눕다'는 목적어 없이 lie! lie down(~눕다)으로 자주 써요. lay는 '놓다'라서 목적어가 필요해요." },
    // ---- 전치사 ----
    { id: "gq37", topic: "전치사", q: "We arrived ____ the bus stop at seven.", opts: ["at", "in", "to"], a: 0, why: "도착하다는 arrive at(좁은 장소)/arrive in(도시·나라)! to는 쓰지 않아요." },
    { id: "gq38", topic: "전치사", q: "The students participated ____ the science fair.", opts: ["in", "at", "to"], a: 0, why: "participate는 in이 꼭 필요해요! participate in (~에 참여하다)" },
    { id: "gq39", topic: "전치사", q: "다음 중 어법에 맞는 문장은?", opts: ["He entered into the classroom.", "He entered the classroom.", "He entered in the classroom."], a: 1, why: "enter는 '~에 들어가다' → 전치사 없이 바로 목적어! (enter into X)" },
    // ---- explain ----
    { id: "gq40", topic: "explain", q: "The teacher explained ____.", opts: ["us the rule", "the rule to us", "us to the rule"], a: 1, why: "explain은 'explain A to B'! (explain us the rule X)" },
    { id: "gq41", topic: "explain", q: "다음 중 어법에 맞는 문장은?", opts: ["She explained me the answer.", "She explained the answer me.", "She explained the answer to me."], a: 2, why: "explain은 4형식(사람+사물)으로 못 써요 → explain the answer to me!" },
    { id: "gq42", topic: "explain", q: "I explained the problem ____ my teacher.", opts: ["to", "for", "at"], a: 0, why: "explain A to B! 설명을 듣는 사람은 to로 연결해요." },
    // ---- should have p.p. ----
    { id: "gq43", topic: "should have p.p.", q: "I ____ for the test last night, but I watched TV instead.", opts: ["should study", "should have studied", "should had studied"], a: 1, why: "지난 일에 대한 후회 → should have p.p.! should 뒤에는 항상 have (had X)." },
    { id: "gq44", topic: "should have p.p.", q: "You ____ so much yesterday. Now you have a stomachache.", opts: ["shouldn't have eaten", "shouldn't have eat", "shouldn't had eaten"], a: 0, why: "~하지 말았어야 했는데 후회 → shouldn't have p.p.! have 뒤에는 과거분사 eaten." },
    { id: "gq45", topic: "should have p.p.", q: "다음 중 어법에 맞는 문장은?", opts: ["She should has called me.", "She should had called me.", "She should have called me."], a: 2, why: "should 뒤에는 had도 has도 못 와요! have 자체가 동사원형이라 무조건 should have + p.p." },
    { id: "gq46", topic: "should have p.p.", q: "He ____ his homework before dinner, but he played games.", opts: ["should have finished", "should finished", "should have finish"], a: 0, why: "지난 일 후회 → should have p.p. finished! (have 뒤에는 과거분사)" },
    { id: "gq47", topic: "should have p.p.", q: "I left my umbrella at home. I ____ it.", opts: ["should bring", "should have brought", "should have bring"], a: 1, why: "가져왔어야 했는데! → should have + 과거분사 brought! (should have bring X)" },
    // ---- can't ----
    { id: "gq48", topic: "can't", q: "She just ate lunch. She ____ be hungry now.", opts: ["can't", "may not", "shouldn't"], a: 0, why: "'~일 리가 없다' 강한 부정 추측 → can't! may not은 '~아닐지도 모른다'." },
    { id: "gq49", topic: "can't", q: "다음 중 '그는 바쁠 리가 없다'를 바르게 쓴 문장은?", opts: ["He can't be busy.", "He can't busy.", "He doesn't can be busy."], a: 0, why: "can't + 동사원형! '~일 리가 없다' → He can't be busy." },
    { id: "gq50", topic: "can't", q: "'~일 리가 없다'의 뜻으로 알맞은 것은?", opts: ["can't", "may not", "don't have to"], a: 0, why: "~일 리가 없다는 강한 부정 추측 → can't! don't have to는 '~할 필요 없다'." },
    // ---- 조동사 규칙 ----
    { id: "gq51", topic: "조동사 규칙", q: "Emma ____ do her homework today because it's Sunday.", opts: ["don't have to", "doesn't have to", "doesn't has to"], a: 1, why: "Emma는 3인칭 단수 → doesn't have to! (doesn't has to X)" },
    { id: "gq52", topic: "조동사 규칙", q: "다음 중 옳은 문장은?", opts: ["She cans swim well.", "She can swims well.", "She can swim well."], a: 2, why: "조동사 뒤에는 무조건 동사원형! can은 항상 can(cans X), 뒤는 swim(swims X)." },
    { id: "gq53", topic: "조동사 규칙", q: "You must ____ your homework before you play.", opts: ["finish", "to finish", "finishing"], a: 0, why: "must 같은 조동사 뒤에는 동사원형 finish! (to·-ing X)" },
    // ---- by / until ----
    { id: "gq54", topic: "by / until", q: "I waited for him ____ 9 p.m. (9시까지 계속 기다렸어)", opts: ["by", "until", "since"], a: 1, why: "'~까지 쭉 계속'하는 상태 → until! by는 '~까지 끝내기' 마감." },
    { id: "gq55", topic: "by / until", q: "You have to submit the form ____ Friday. (금요일까지 제출 마감)", opts: ["until", "by", "since"], a: 1, why: "마감·기한은 by! until은 '계속'이에요." },
    { id: "gq56", topic: "by / until", q: "다음 중 어법에 맞는 문장은?", opts: ["Please turn in your report by Monday.", "Please turn in your report until Monday.", "Please turn in your report since Monday."], a: 0, why: "제출 마감은 by! until은 '~까지 계속'할 때만 써요." },
    // ---- 현재완료 경험 ----
    { id: "gq57", topic: "현재완료 경험", q: "'나는 런던에 한 번도 가 본 적이 없어'를 영어로 하면?", opts: ["I have never been to London.", "I have ever been to London.", "I have not never been to London."], a: 0, why: "경험 '~해 본 적이 없다' → have never + p.p. been!" },
    { id: "gq58", topic: "현재완료 경험", q: "____ you ever ____ a camel?", opts: ["Have / ridden", "Did / rode", "Have / rode"], a: 0, why: "경험 묻기 '~해 본 적 있니?' → Have you ever + 과거분사 ridden? (have 뒤에는 p.p.)" },
    { id: "gq59", topic: "현재완료 경험", q: "She has ____ this movie three times.", opts: ["saw", "seen", "see"], a: 1, why: "three times(경험) → has + 과거분사 seen! (saw X)" },
    // ---- 과거 시제 ----
    { id: "gq60", topic: "과거 시제", q: "We ____ to the zoo last Sunday.", opts: ["go", "went", "have gone"], a: 1, why: "last Sunday처럼 과거 시점이 있으면 과거형 went! (현재완료 have gone X)" },
    { id: "gq61", topic: "과거 시제", q: "He ____ his homework an hour ago.", opts: ["finishes", "finished", "has finished"], a: 1, why: "an hour ago는 과거 시점 → 과거형 finished!" },
    { id: "gq62", topic: "과거 시제", q: "I ____ dinner at 7 o'clock last night.", opts: ["ate", "eaten", "have eaten"], a: 0, why: "last night이 있으면 과거형 ate! (eaten은 과거분사라 혼자 못 써요)" },
    { id: "gq63", topic: "과거 시제", q: "다음 중 어법에 맞는 문장은?", opts: ["Did you saw him yesterday?", "Have you seen him yesterday?", "Did you see him yesterday?"], a: 2, why: "yesterday는 과거 시점 → Did you see ~? (did 뒤에는 동사원형, 현재완료 have seen은 yesterday와 못 써요)" },
    // ---- 현재완료 결과 ----
    { id: "gq64", topic: "현재완료 결과", q: "My brother ____ his glasses, so he can't read now.", opts: ["breaks", "broke", "has broken"], a: 2, why: "지금 안경을 못 쓰는 '결과' → 현재완료 has broken!" },
    { id: "gq65", topic: "현재완료 결과", q: "The boy ____ his wallet. He can't buy lunch now.", opts: ["has lost", "loses", "has lose"], a: 0, why: "지금 점심을 못 사는 '결과' → has lost! has 뒤에는 과거분사." },
    { id: "gq66", topic: "현재완료 결과", q: "Look! The window is open. Someone ____ it.", opts: ["has opened", "open", "has open"], a: 0, why: "지금 창문이 열려 있는 '결과' → has opened! (has 뒤에는 과거분사)" },
    { id: "gq67", topic: "현재완료 결과", q: "다음 중 현재완료 '결과'를 나타내는 문장은?", opts: ["I have finished dinner, so I'm full now.", "My father visits Busan every summer.", "She has lived here for three years."], a: 0, why: "지금 배부른 '결과'! 두 번째는 습관, 세 번째는 '계속'이에요." },
    // ---- 현재완료 계속 ----
    { id: "gq68", topic: "현재완료 계속", q: "She ____ for the bus for 30 minutes.", opts: ["has waited", "waits", "has wait"], a: 0, why: "for 30 minutes(~동안 쭉) → 현재완료 계속 has waited!" },
    { id: "gq69", topic: "현재완료 계속", q: "My brother ____ a fever since this morning.", opts: ["has", "has had", "have had"], a: 1, why: "since(~부터 쭉) → 현재완료 계속 has had! (have 동사의 과거분사도 had)" },
    { id: "gq70", topic: "현재완료 계속", q: "We have lived in this house ____ ten years.", opts: ["for", "since", "by"], a: 0, why: "기간 '10년 동안' → for! since는 시작 시점(2020, Monday 등)에 써요." },
    { id: "gq71", topic: "현재완료 계속", q: "다음 중 현재완료 '계속'을 나타내는 문장은?", opts: ["He has lost his bag.", "I have met the boy twice.", "She has studied here since 2022."], a: 2, why: "since 2022(~부터 지금까지 쭉)는 '계속'! 첫 번째는 결과, 두 번째는 경험이에요." },
    // ---- 과거완료 ----
    { id: "gq72", topic: "과거완료", q: "When we got to the theater, the movie ____.", opts: ["already started", "had already started", "has already started"], a: 1, why: "도착보다 더 먼저 시작한 일 → 과거완료 had already started!" },
    { id: "gq73", topic: "과거완료", q: "I ____ the book before I watched the movie.", opts: ["had read", "have read", "had readed"], a: 0, why: "영화보다 먼저 읽은 일 → 과거완료 had read! (read-read-read: 과거분사도 read)" },
    { id: "gq74", topic: "과거완료", q: "She couldn't get in because she ____ her key at home.", opts: ["left", "has left", "had left"], a: 2, why: "문 앞에 간 때보다 더 먼저 집에 둔 일 → 과거완료 had left!" },
    { id: "gq75", topic: "과거완료", q: "By the time we arrived, the party ____.", opts: ["finished", "had finished", "has finished"], a: 1, why: "'우리가 도착한 때'보다 더 먼저 끝난 일 → 과거완료 had finished!" },
    // ---- be going to ----
    { id: "gq76", topic: "be going to", q: "Look at those dark clouds. It ____ rain.", opts: ["is going to", "are going to", "is going"], a: 0, why: "곧 일어날 일(예측) → is going to + 동사원형! It에는 is." },
    { id: "gq77", topic: "be going to", q: "I ____ visit my grandmother this weekend.", opts: ["am going to", "is going to", "am going"], a: 0, why: "계획 → am going to + 동사원형! I에는 am." },
    { id: "gq78", topic: "be going to", q: "They ____ be at home tomorrow.", opts: ["is going to", "are going to", "are going be"], a: 1, why: "They는 복수 → are going to + 동사원형! going 뒤에 to를 잊지 마세요." },
    { id: "gq79", topic: "be going to", q: "다음 중 어법에 맞는 문장은?", opts: ["She is going to take the bus.", "She is going to takes the bus.", "She is be going to take the bus."], a: 0, why: "be동사(is) + going to + 동사원형! be를 두 번 쓰거나 takes처럼 -s를 붙이면 틀려요." }
  ];

  // 시제 영작 문제은행 — gw01~gw08은 기본 세트(8문항), gw09~는 같은 시제 유형을 불규칙 과거분사·다른 동사로 반복하는 변형 문항(적응형 새 세트)
  const GRAMMAR_WRITING = [
    {
      id: "gw01", topic: "과거 시제", ko: "어제 숙제를 끝냈어.", en: "I ____ my homework yesterday.", hint: "finish",
      answer: "finished", accept: ["finished"],
      why: "yesterday처럼 과거 시점이 있으면 현재완료(have p.p.)가 아니라 과거형 finished를 써요.",
      checks: [
        { re: /(have|has|had)\s+finish/, why: "yesterday가 있으면 have p.p. 금지! 과거형 finished를 써요." },
        { re: /^(finish|finishes|finishing)$/, why: "어제 끝낸 일이니까 과거형 finished!" }
      ]
    },
    {
      id: "gw02", topic: "과거 시제 부정", ko: "어젯밤에 그를 보지 못했어.", en: "I ____ him last night.", hint: "not / see",
      answer: "did not see", accept: ["did not see", "didn't see"],
      why: "last night은 과거 시점 → did not(또는 didn't) + 동사원형 see!",
      checks: [
        { re: /(have|has|had)\s+not\s+seen|have not seen|has not seen|had not seen/, why: "last night은 과거 시점이라 현재완료 X → did not see!" },
        { re: /did\s+not\s+saw|did\s+saw/, why: "did 뒤에는 동사원형 see! (did not saw X)" },
        { re: /^(saw|see|sees)$/, why: "부정문은 did not see! (not을 잊지 마세요)" }
      ]
    },
    {
      id: "gw03", topic: "현재완료 결과", ko: "그가 열쇠를 잃어버려서 지금 없다.", en: "He ____ his key.", hint: "lose",
      answer: "has lost", accept: ["has lost", "he has lost", "he's lost"],
      why: "He(3인칭 단수) + 지금 없는 결과 → 현재완료 has lost!",
      checks: [
        { re: /^lost$|^he\s+lost$/, why: "지금 열쇠가 없는 '결과'니까 현재완료 has lost!" },
        { re: /^have\s+lost$|^he\s+have\s+lost$/, why: "He는 3인칭 단수라서 have가 아니라 has lost!" },
        { re: /^had\s+lost$/, why: "지금 열쇠가 없는 '결과'니까 현재완료 has lost! (had는 과거완료)" },
        { re: /has\s+lose|has\s+losing/, why: "has 뒤에는 과거분사 lost!" }
      ]
    },
    {
      id: "gw04", topic: "현재완료 계속", ko: "우리는 2020년부터 여기서 살고 있어.", en: "We ____ here since 2020.", hint: "live",
      answer: "have lived", accept: ["have lived", "we have lived", "have been living", "we have been living"],
      why: "since 2020(~부터 쭉) → 현재완료 계속 have lived!",
      checks: [
        { re: /^(live|lives|lived)$|^we\s+lived$/, why: "since 2020부터 지금까지 계속이니까 have lived!" },
        { re: /^has\s+lived$|^we\s+has\s+lived$/, why: "We는 복수라서 has가 아니라 have lived!" },
        { re: /have\s+live$/, why: "have 뒤에는 과거분사 lived!" }
      ]
    },
    {
      id: "gw05", topic: "현재완료 경험", ko: "나는 그 영화를 두 번 봤어.", en: "I ____ that movie twice.", hint: "see",
      answer: "have seen", accept: ["have seen", "i have seen", "i've seen"],
      why: "twice·ever·never는 현재완료 '경험' 신호어 → have seen!",
      checks: [
        { re: /^saw$|^i\s+saw$/, why: "twice는 경험 신호어 → 현재완료 have seen!" },
        { re: /^has\s+seen$|^i\s+has\s+seen$/, why: "I는 1인칭이라서 has가 아니라 have seen!" },
        { re: /have\s+saw$/, why: "have 뒤에는 과거분사 seen!" }
      ]
    },
    {
      id: "gw06", topic: "과거완료", ko: "내가 도착했을 때 기차는 이미 떠났어.", en: "When I arrived, the train ____ already.", hint: "leave",
      answer: "had left", accept: ["had left"],
      why: "도착보다 더 먼저 일어난 일 → 과거완료 had left!",
      checks: [
        { re: /^left$/, why: "'도착'보다 먼저 떠난 일 → 과거완료 had left!" },
        { re: /^(has|have)\s+left$/, why: "둘 다 과거 일이라서 현재완료 X → 과거완료 had left!" },
        { re: /^had\s+(leave|leaving)$/, why: "had 뒤에는 과거분사 left!" }
      ]
    },
    {
      id: "gw07", topic: "미래 be going to", ko: "너는 내일 기차를 탈 거야.", en: "You ____ the train tomorrow.", hint: "be going to / take",
      answer: "are going to take", accept: ["are going to take", "you are going to take"],
      why: "be동사(are) + going to + 동사원형 take! be를 두 번 쓰지 않아요.",
      checks: [
        { re: /(are|is|am)\s+be\s+going\s+to/, why: "are와 be를 겹쳐 쓰면 안 돼요 → are going to take!" },
        { re: /^be\s+going\s+to/, why: "You에 맞게 be동사는 are! → are going to take" },
        { re: /^(is|am)\s+going\s+to/, why: "You에는 is/am이 아니라 are! → are going to take" },
        { re: /^are\s+going\s+to\s+(took|taking|takes)$/, why: "going to 뒤에는 동사원형 take!" },
        { re: /^are\s+going\s+take$/, why: "going 뒤에는 to를 꼭! → are going to take" },
        { re: /^will\s+/, why: "be going to로 쓰라고 했어요 → are going to take!" }
      ]
    },
    {
      id: "gw08", topic: "should have p.p.", ko: "너는 어젯밤에 나한테 전화했어야 했어.", en: "You ____ me last night.", hint: "call",
      answer: "should have called", accept: ["should have called", "you should have called"],
      why: "지난 일에 대한 후회 → should have p.p. (should have called)! should 뒤에는 had도 has도 못 와요.",
      checks: [
        { re: /^should\s+(call|called)$|^you\s+should\s+(call|called)$/, why: "should와 p.p. 사이에 have가 빠졌어요 → should have called!" },
        { re: /^should\s+(has|had)\b|^you\s+should\s+(has|had)\b/, why: "`should` 뒤에는 `had`도 `has`도 못 와요! `have` 자체가 동사원형이라 무조건 `should have + p.p.` → should have called" },
        { re: /should\s+have\s+call$|should\s+have\s+calling$/, why: "have 뒤에는 과거분사 called! (~ed)" }
      ]
    },
    // ---- 과거 시제 ----
    {
      id: "gw09", topic: "과거 시제", ko: "어젯밤에 할머니 댁에 갔어.", en: "I ____ to my grandmother's house last night.", hint: "go",
      answer: "went", accept: ["went"],
      why: "last night은 과거 시점 → 과거형 went! (go는 현재형, gone은 과거분사)",
      checks: [
        { re: /^(go|goes|gone|going)$/, why: "last night은 과거 시점 → 과거형 went! (go X, gone은 과거분사)" },
        { re: /(have|has|had)\s+gone/, why: "last night이 있으면 현재완료 X → 과거형 went!" }
      ]
    },
    {
      id: "gw10", topic: "과거 시제", ko: "그녀는 어제 새 신발을 샀어.", en: "She ____ new shoes yesterday.", hint: "buy",
      answer: "bought", accept: ["bought"],
      why: "yesterday → 과거형 bought! (buy-bought-bought, buyed X)",
      checks: [
        { re: /^(buy|buys|buyed|buying)$/, why: "yesterday → 과거형 bought! buy-bought-bought (buyed X)" },
        { re: /(has|have|had)\s+bought/, why: "yesterday는 과거 시점이라 현재완료 X → 과거형 bought!" }
      ]
    },
    {
      id: "gw11", topic: "과거 시제", ko: "우리는 지난 일요일에 그 영화를 봤어.", en: "We ____ that movie last Sunday.", hint: "see",
      answer: "saw", accept: ["saw"],
      why: "last Sunday → 과거형 saw! (see-saw-seen)",
      checks: [
        { re: /^(see|sees|seen|seeing)$/, why: "last Sunday → 과거형 saw! (seen은 과거분사)" },
        { re: /(have|has|had)\s+seen/, why: "과거 시점이 있으면 현재완료 X → saw!" }
      ]
    },
    {
      id: "gw12", topic: "과거 시제", ko: "나는 어제 아침 일찍 일어났어.", en: "I ____ up early yesterday morning.", hint: "wake",
      answer: "woke", accept: ["woke"],
      why: "yesterday morning은 지난 과거 → 과거형 woke! (wake-woke-woken)",
      checks: [
        { re: /^(wake|wakes|waked|woken|waking)$/, why: "yesterday morning은 지난 과거 → 과거형 woke! (wake-woke-woken)" },
        { re: /(have|has|had)\s+woken/, why: "yesterday가 있으면 현재완료 X → 과거형 woke!" }
      ]
    },
    {
      id: "gw13", topic: "과거 시제", ko: "그녀는 어젯밤 파티에서 노래를 불렀어.", en: "She ____ a song at the party last night.", hint: "sing",
      answer: "sang", accept: ["sang"],
      why: "last night → 과거형 sang! (sing-sang-sung)",
      checks: [
        { re: /^(sing|sings|sung|singed|singing)$/, why: "last night → 과거형 sang! (sung은 과거분사)" },
        { re: /(have|has|had)\s+sung/, why: "과거 시점이 있으면 현재완료 X → sang!" }
      ]
    },
    // ---- 과거 시제 부정 ----
    {
      id: "gw14", topic: "과거 시제 부정", ko: "나는 지난 주말에 TV를 보지 않았어.", en: "I ____ TV last weekend.", hint: "not / watch",
      answer: "did not watch", accept: ["did not watch", "didn't watch"],
      why: "last weekend는 과거 시점 → did not(또는 didn't) + 동사원형 watch!",
      checks: [
        { re: /(have|has|had)\s+not\s+watched|have not watched|has not watched|had not watched/, why: "last weekend는 과거 시점이라 현재완료 X → did not watch!" },
        { re: /did\s+not\s+watched|did\s+watched/, why: "did 뒤에는 동사원형 watch! (watched X)" },
        { re: /^(watched|watch|watches|watching)$/, why: "부정문은 did not watch! (not을 잊지 마세요)" }
      ]
    },
    {
      id: "gw15", topic: "과거 시제 부정", ko: "그녀는 어젯밤에 저녁을 먹지 않았어.", en: "She ____ dinner last night.", hint: "not / eat",
      answer: "did not eat", accept: ["did not eat", "didn't eat"],
      why: "last night은 과거 시점 → did not(또는 didn't) + 동사원형 eat!",
      checks: [
        { re: /(have|has|had)\s+not\s+eaten|has not eaten|have not eaten|had not eaten/, why: "last night은 과거 시점이라 현재완료 X → did not eat!" },
        { re: /did\s+not\s+ate|did\s+ate/, why: "did 뒤에는 동사원형 eat! (did not ate X)" },
        { re: /^(ate|eat|eats|eating)$/, why: "부정문은 did not eat! (not을 잊지 마세요)" }
      ]
    },
    {
      id: "gw16", topic: "과거 시제 부정", ko: "우리는 어제 공원에 가지 않았어.", en: "We ____ to the park yesterday.", hint: "not / go",
      answer: "did not go", accept: ["did not go", "didn't go"],
      why: "yesterday는 과거 시점 → did not(또는 didn't) + 동사원형 go!",
      checks: [
        { re: /(have|has|had)\s+not\s+gone|have not gone|had not gone/, why: "yesterday는 과거 시점이라 현재완료 X → did not go!" },
        { re: /did\s+not\s+went|did\s+went/, why: "did 뒤에는 동사원형 go! (went X)" },
        { re: /^(went|go|goes|gone|going)$/, why: "부정문은 did not go! (not을 잊지 마세요)" }
      ]
    },
    {
      id: "gw17", topic: "과거 시제 부정", ko: "그는 어젯밤에 숙제를 하지 않았어.", en: "He ____ his homework last night.", hint: "not / do",
      answer: "did not do", accept: ["did not do", "didn't do"],
      why: "last night은 과거 시점 → did not(또는 didn't) + 동사원형 do!",
      checks: [
        { re: /(have|has|had)\s+not\s+done|has not done|have not done|had not done/, why: "last night은 과거 시점이라 현재완료 X → did not do!" },
        { re: /did\s+not\s+(did|does|done|doing)|did\s+(did|does|done)/, why: "did 뒤에는 동사원형 do! (did not did X)" },
        { re: /^(did|does|do|done|doing)$/, why: "부정문은 did not do! (not을 잊지 마세요)" }
      ]
    },
    {
      id: "gw18", topic: "과거 시제 부정", ko: "그들은 어제 학교에 오지 않았어.", en: "They ____ to school yesterday.", hint: "not / come",
      answer: "did not come", accept: ["did not come", "didn't come"],
      why: "yesterday는 과거 시점 → did not(또는 didn't) + 동사원형 come!",
      checks: [
        { re: /(have|has|had)\s+not\s+come|have not come|had not come/, why: "yesterday는 과거 시점이라 현재완료 X → did not come!" },
        { re: /did\s+not\s+came|did\s+came/, why: "did 뒤에는 동사원형 come! (came X)" },
        { re: /^(came|come|comes|coming)$/, why: "부정문은 did not come! (not을 잊지 마세요)" }
      ]
    },
    // ---- 현재완료 결과 ----
    {
      id: "gw19", topic: "현재완료 결과", ko: "나는 숙제를 끝내서 지금 시간이 있어.", en: "I ____ my homework, so I have time now.", hint: "finish",
      answer: "have finished", accept: ["have finished", "i have finished", "i've finished"],
      why: "지금 시간이 있는 '결과' → 현재완료 have finished!",
      checks: [
        { re: /^(finished|finish|finishes)$|^i\s+finished$/, why: "지금 시간이 있는 '결과'니까 현재완료 have finished! (finished만 쓰면 결과가 안 보여요)" },
        { re: /^has\s+finished$|^i\s+has\s+finished$/, why: "I에는 has가 아니라 have finished!" },
        { re: /have\s+(finish|finishing)$/, why: "have 뒤에는 과거분사 finished!" }
      ]
    },
    {
      id: "gw20", topic: "현재완료 결과", ko: "그가 창문을 깨뜨려서 지금 바람이 들어와.", en: "He ____ the window.", hint: "break",
      answer: "has broken", accept: ["has broken", "he has broken", "he's broken"],
      why: "지금 창문이 깨진 '결과' → 현재완료 has broken! (break-broke-broken)",
      checks: [
        { re: /^broke$|^he\s+broke$/, why: "지금 창문이 깨진 '결과' → 현재완료 has broken! (broke X)" },
        { re: /^have\s+broken$|^he\s+have\s+broken$/, why: "He는 3인칭 단수 → has broken!" },
        { re: /^had\s+broken$/, why: "지금의 결과니까 과거완료 had가 아니라 has broken!" },
        { re: /has\s+(break|broke|breaking)$/, why: "has 뒤에는 과거분사 broken! (break-broke-broken)" }
      ]
    },
    {
      id: "gw21", topic: "현재완료 결과", ko: "우리는 아직 아무것도 먹지 않아서 지금 배가 고파.", en: "We ____ anything yet.", hint: "not / eat",
      answer: "have not eaten", accept: ["have not eaten", "haven't eaten"],
      why: "yet(~아직)과 지금 배고픈 '결과' → 현재완료 have not eaten! (eat-ate-eaten)",
      checks: [
        { re: /(did not|didn't)\s+eat/, why: "yet(~아직)과 지금 배고픈 '결과' → 현재완료 have not eaten!" },
        { re: /^have\s+(not\s+)?ate$|^have\s+ate$|^has\s+not\s+eaten$|^we\s+has\s+not\s+eaten$/, why: "have 뒤에는 과거분사 eaten! (ate는 과거형)" },
        { re: /^ate$|^we\s+ate$/, why: "지금 배고픈 '결과' → have not eaten!" },
        { re: /have\s+not\s+(eat|eating)$/, why: "have not 뒤에는 과거분사 eaten!" }
      ]
    },
    {
      id: "gw22", topic: "현재완료 결과", ko: "나는 연필을 잃어버려서 지금 쓸 게 없어.", en: "I ____ my pencil, so I can't write.", hint: "lose",
      answer: "have lost", accept: ["have lost", "i have lost", "i've lost"],
      why: "지금 연필이 없는 '결과' → 현재완료 have lost!",
      checks: [
        { re: /^lost$|^i\s+lost$/, why: "지금 연필이 없는 '결과' → 현재완료 have lost!" },
        { re: /^has\s+lost$|^i\s+has\s+lost$/, why: "I에는 has가 아니라 have lost!" },
        { re: /have\s+(lose|losing)$/, why: "have 뒤에는 과거분사 lost!" }
      ]
    },
    {
      id: "gw23", topic: "현재완료 결과", ko: "그는 숙제를 다 해서 지금 놀 수 있어.", en: "He ____ his homework, so he can play now.", hint: "do",
      answer: "has done", accept: ["has done", "he has done", "he's done"],
      why: "지금 놀 수 있는 '결과' → 현재완료 has done! (do-did-done)",
      checks: [
        { re: /^did$|^he\s+did$/, why: "지금 놀 수 있는 '결과' → 현재완료 has done!" },
        { re: /^have\s+done$|^he\s+have\s+done$/, why: "He에는 has! → has done" },
        { re: /has\s+(do|doing)$/, why: "has 뒤에는 과거분사 done! (do-did-done)" }
      ]
    },
    {
      id: "gw24", topic: "현재완료 결과", ko: "엄마가 장 보러 나가셨어. 지금 집에 안 계셔.", en: "Mom ____ to the market. She isn't home now.", hint: "go",
      answer: "has gone", accept: ["has gone", "mom has gone", "mother has gone"],
      why: "지금 집에 안 계신 '결과' → 현재완료 has gone! (go-went-gone)",
      checks: [
        { re: /^went$|^mom\s+went$|^mother\s+went$/, why: "지금 집에 안 계신 '결과' → 현재완료 has gone!" },
        { re: /^have\s+gone$|^mom\s+have\s+gone$|^mother\s+have\s+gone$/, why: "Mom은 단수 → has gone!" },
        { re: /has\s+(go|went|going)$/, why: "has 뒤에는 과거분사 gone! (go-went-gone)" }
      ]
    },
    // ---- 현재완료 계속 ----
    {
      id: "gw25", topic: "현재완료 계속", ko: "나는 두 시간 동안 공부하고 있어.", en: "I ____ for two hours.", hint: "study",
      answer: "have studied", accept: ["have studied", "i have studied", "i've studied"],
      why: "for two hours(~동안 쭉) → 현재완료 계속 have studied!",
      checks: [
        { re: /^(study|studies|studied|studying)$|^i\s+studied$/, why: "for two hours(~동안 쭉) → 현재완료 계속 have studied!" },
        { re: /^has\s+studied$|^i\s+has\s+studied$/, why: "I에는 has가 아니라 have studied!" },
        { re: /have\s+study$/, why: "have 뒤에는 과거분사 studied!" }
      ]
    },
    {
      id: "gw26", topic: "현재완료 계속", ko: "그녀는 열 살 때부터 피아노를 배우고 있어.", en: "She ____ the piano since she was ten.", hint: "learn",
      answer: "has learned", accept: ["has learned", "has learnt", "she has learned", "she has learnt", "she's learned"],
      why: "since(~부터 쭉) → 현재완료 계속 has learned!",
      checks: [
        { re: /^(learns?|learned|learnt|learning)$|^she\s+(learned|learnt)$/, why: "since(~부터 쭉) → 현재완료 계속 has learned!" },
        { re: /^have\s+(learned|learnt)$|^she\s+have\s+(learned|learnt)$/, why: "She는 단수 → has learned!" },
        { re: /has\s+(learn|learning)$/, why: "has 뒤에는 과거분사 learned!" }
      ]
    },
    {
      id: "gw27", topic: "현재완료 계속", ko: "남동생이 사흘째 감기에 걸려 있어.", en: "My brother ____ a cold for three days.", hint: "have",
      answer: "has had", accept: ["has had", "my brother has had"],
      why: "for three days 동안 계속 → 현재완료 계속 has had! (have-had-had)",
      checks: [
        { re: /^(has|have)$|^my\s+brother\s+(has|have)$/, why: "for three days 동안 계속 → 현재완료 has had! (have 동사의 과거분사는 had)" },
        { re: /^have\s+had$|^my\s+brother\s+have\s+had$/, why: "My brother는 단수 → has had!" },
        { re: /has\s+have$/, why: "has 뒤에는 had! (have 동사의 과거분사는 had)" }
      ]
    },
    {
      id: "gw28", topic: "현재완료 계속", ko: "우리는 아침부터 기다리고 있어.", en: "We ____ since this morning.", hint: "wait",
      answer: "have waited", accept: ["have waited", "we have waited"],
      why: "since this morning(~부터 쭉) → 현재완료 계속 have waited!",
      checks: [
        { re: /^(wait|waits|waited|waiting)$|^we\s+waited$/, why: "since this morning(~부터 쭉) → have waited!" },
        { re: /^has\s+waited$|^we\s+has\s+waited$/, why: "We는 복수 → have waited!" },
        { re: /have\s+wait$/, why: "have 뒤에는 과거분사 waited!" }
      ]
    },
    {
      id: "gw29", topic: "현재완료 계속", ko: "그녀는 5년째 서울에서 살고 있어.", en: "She ____ in Seoul for five years.", hint: "live",
      answer: "has lived", accept: ["has lived", "she has lived", "she's lived"],
      why: "for five years 동안 쭉 → 현재완료 계속 has lived!",
      checks: [
        { re: /^(lives?|lived|living)$|^she\s+lived$/, why: "for five years 동안 쭉 → 현재완료 계속 has lived!" },
        { re: /^have\s+lived$|^she\s+have\s+lived$/, why: "She는 단수 → has lived!" },
        { re: /has\s+live$/, why: "has 뒤에는 과거분사 lived!" }
      ]
    },
    // ---- 현재완료 경험 ----
    {
      id: "gw30", topic: "현재완료 경험", ko: "그녀는 제주도를 세 번 방문했어.", en: "She ____ Jeju Island three times.", hint: "visit",
      answer: "has visited", accept: ["has visited", "she has visited", "she's visited"],
      why: "three times(경험) → 현재완료 has visited!",
      checks: [
        { re: /^(visited|visit|visits|visiting)$|^she\s+visited$/, why: "three times(경험) → 현재완료 has visited!" },
        { re: /^have\s+visited$|^she\s+have\s+visited$/, why: "She는 단수 → has visited!" },
        { re: /has\s+visit$/, why: "has 뒤에는 과거분사 visited!" }
      ]
    },
    {
      id: "gw31", topic: "현재완료 경험", ko: "나는 한 번도 스시를 먹어 본 적이 없어.", en: "I ____ sushi.", hint: "never / eat",
      answer: "have never eaten", accept: ["have never eaten", "i have never eaten", "i've never eaten"],
      why: "경험 '~해 본 적 없다' → have never + 과거분사 eaten! (eat-ate-eaten)",
      checks: [
        { re: /^never\s+ate$|^i\s+never\s+ate$/, why: "경험 '~해 본 적 없다' → 현재완료 have never eaten!" },
        { re: /^have\s+never\s+(eat|ate|eating)$/, why: "have 뒤에는 과거분사 eaten!" },
        { re: /^has\s+never\s+eaten$|^i\s+has\s+never\s+eaten$/, why: "I에는 have! → have never eaten" },
        { re: /have\s+not\s+never\s+/, why: "never만 있으면 충분해요. not을 또 쓰지 마세요 → have never eaten" }
      ]
    },
    {
      id: "gw32", topic: "현재완료 경험", ko: "나는 그 소설을 두 번 읽었어.", en: "I ____ that novel twice.", hint: "read",
      answer: "have read", accept: ["have read", "i have read", "i've read"],
      why: "twice(경험) → 현재완료 have read! (read-read-read: 과거분사도 read)",
      checks: [
        { re: /^read$|^i\s+read$/, why: "twice(경험) → 현재완료 have read! (read-read-read)" },
        { re: /^has\s+read$|^i\s+has\s+read$/, why: "I에는 have! → have read" },
        { re: /have\s+(reading|red)$/, why: "have 뒤에는 과거분사 read!" }
      ]
    },
    {
      id: "gw33", topic: "현재완료 경험", ko: "그는 자전거를 타 본 적이 없어.", en: "He ____ a bike.", hint: "never / ride",
      answer: "has never ridden", accept: ["has never ridden", "he has never ridden"],
      why: "경험 '~해 본 적 없다' → has never + 과거분사 ridden! (ride-rode-ridden)",
      checks: [
        { re: /^never\s+rode$|^he\s+never\s+rode$/, why: "경험 '~해 본 적 없다' → 현재완료 has never ridden!" },
        { re: /^have\s+never\s+ridden$|^he\s+have\s+never\s+ridden$/, why: "He는 단수 → has never ridden!" },
        { re: /^has\s+never\s+(ride|rode|riding)$/, why: "ride의 과거분사는 ridden! (ride-rode-ridden)" }
      ]
    },
    {
      id: "gw34", topic: "현재완료 경험", ko: "우리는 이 게임을 여러 번 해 봤어.", en: "We ____ this game many times.", hint: "play",
      answer: "have played", accept: ["have played", "we have played"],
      why: "many times(경험) → 현재완료 have played!",
      checks: [
        { re: /^(played|play|plays|playing)$|^we\s+played$/, why: "many times(경험) → 현재완료 have played!" },
        { re: /^has\s+played$|^we\s+has\s+played$/, why: "We는 복수 → have played!" },
        { re: /have\s+play$/, why: "have 뒤에는 과거분사 played!" }
      ]
    },
    {
      id: "gw35", topic: "현재완료 경험", ko: "그녀는 파리에 가 본 적이 있어.", en: "She ____ to Paris.", hint: "be",
      answer: "has been", accept: ["has been", "she has been", "she's been"],
      why: "경험 '~에 가 본 적 있다' → has been to! (gone은 '가 버렸다')",
      checks: [
        { re: /^went$|^she\s+went$/, why: "경험 '~에 가 본 적 있다' → 현재완료 has been!" },
        { re: /^has\s+gone$|^she\s+has\s+gone$/, why: "has gone to는 '가 버렸다'! 경험 '가 본 적 있다'는 has been to" },
        { re: /^have\s+been$|^she\s+have\s+been$/, why: "She는 단수 → has been!" },
        { re: /^has\s+be$/, why: "has 뒤에는 과거분사 been!" }
      ]
    },
    // ---- 과거완료 ----
    {
      id: "gw36", topic: "과거완료", ko: "내가 그녀에게 전화했을 때 그녀는 이미 자러 갔어.", en: "When I called her, she ____ to bed already.", hint: "go",
      answer: "had gone", accept: ["had gone"],
      why: "전화한 때보다 더 먼저 잔 일 → 과거완료 had gone! (go-went-gone)",
      checks: [
        { re: /^(went|has\s+gone|have\s+gone)$/, why: "전화한 때보다 더 먼저 일어난 일 → 과거완료 had gone! (현재완료 X)" },
        { re: /^had\s+(go|went|going)$/, why: "had 뒤에는 과거분사 gone! (go-went-gone)" }
      ]
    },
    {
      id: "gw37", topic: "과거완료", ko: "우리가 도착했을 때 영화관은 이미 문을 닫았어.", en: "When we arrived, the theater ____ already.", hint: "close",
      answer: "had closed", accept: ["had closed"],
      why: "도착한 때보다 먼저 닫힌 일 → 과거완료 had closed!",
      checks: [
        { re: /^(closed|has\s+closed|have\s+closed)$/, why: "도착한 때보다 먼저 닫힌 일 → 과거완료 had closed!" },
        { re: /^had\s+(close|closing)$/, why: "had 뒤에는 과거분사 closed!" }
      ]
    },
    {
      id: "gw38", topic: "과거완료", ko: "그는 저녁을 먹은 후에 산책하러 나갔어.", en: "He went for a walk after he ____ dinner.", hint: "finish",
      answer: "had finished", accept: ["had finished"],
      why: "산책하기 전에 이미 끝낸 일 → 과거완료 had finished!",
      checks: [
        { re: /^(finished|has\s+finished|have\s+finished)$/, why: "산책하기 전에 이미 끝낸 일 → 과거완료 had finished!" },
        { re: /^had\s+finish$/, why: "had 뒤에는 과거분사 finished!" }
      ]
    },
    {
      id: "gw39", topic: "과거완료", ko: "나는 영화를 보기 전에 이미 그 책을 읽었어.", en: "I ____ the book before I watched the movie.", hint: "read",
      answer: "had read", accept: ["had read"],
      why: "영화보다 먼저 읽은 일 → 과거완료 had read! (read-read-read: 과거분사도 read)",
      checks: [
        { re: /^(read|have\s+read|has\s+read)$/, why: "영화보다 먼저 읽은 일 → 과거완료 had read! (read-read-read)" },
        { re: /^had\s+(reading|red)$/, why: "read의 과거분사도 read! (read-read-read)" }
      ]
    },
    {
      id: "gw40", topic: "과거완료", ko: "그가 들어왔을 때 우리는 이미 저녁을 먹었어.", en: "When he came in, we ____ dinner already.", hint: "eat",
      answer: "had eaten", accept: ["had eaten"],
      why: "그가 온 때보다 먼저 먹은 일 → 과거완료 had eaten! (eat-ate-eaten)",
      checks: [
        { re: /^(ate|have\s+eaten|has\s+eaten)$/, why: "그가 온 때보다 먼저 먹은 일 → 과거완료 had eaten!" },
        { re: /^had\s+(eat|ate|eating)$/, why: "had 뒤에는 과거분사 eaten! (eat-ate-eaten)" }
      ]
    },
    // ---- 미래 be going to ----
    {
      id: "gw41", topic: "미래 be going to", ko: "나는 이번 주말에 할머니 댁에 갈 거야.", en: "I ____ my grandmother this weekend.", hint: "visit",
      answer: "am going to visit", accept: ["am going to visit", "i am going to visit"],
      why: "be동사(am) + going to + 동사원형 visit! be를 두 번 쓰지 않아요.",
      checks: [
        { re: /^(am|is|are)\s+be\s+going\s+to/, why: "be동사를 두 번 쓰면 안 돼요 → am going to visit!" },
        { re: /^be\s+going\s+to/, why: "I에는 be동사 am! → am going to visit" },
        { re: /^(is|are)\s+going\s+to/, why: "I에는 is/are가 아니라 am! → am going to visit" },
        { re: /^am\s+going\s+to\s+(visited|visiting|visits)$/, why: "going to 뒤에는 동사원형 visit!" },
        { re: /^am\s+going\s+(visit|to\s+visiting)$/, why: "going 뒤에는 to + 동사원형! → am going to visit" },
        { re: /^will\s+/, why: "be going to로 쓰라고 했어요 → am going to visit!" }
      ]
    },
    {
      id: "gw42", topic: "미래 be going to", ko: "그녀는 내일 아침에 일찍 일어날 거야.", en: "She ____ up early tomorrow morning.", hint: "get",
      answer: "is going to get", accept: ["is going to get", "she is going to get"],
      why: "be동사(is) + going to + 동사원형 get!",
      checks: [
        { re: /^(is|am|are)\s+be\s+going\s+to/, why: "be동사는 한 번만! → is going to get" },
        { re: /^be\s+going\s+to/, why: "She에는 be동사 is! → is going to get" },
        { re: /^(am|are)\s+going\s+to/, why: "She에는 is! → is going to get" },
        { re: /^is\s+going\s+to\s+(got|getting|gets)$/, why: "going to 뒤에는 동사원형 get!" },
        { re: /^is\s+going\s+(get|to\s+getting)$/, why: "going 뒤에는 to + 동사원형! → is going to get" },
        { re: /^will\s+/, why: "be going to로 쓰라고 했어요 → is going to get!" }
      ]
    },
    {
      id: "gw43", topic: "미래 be going to", ko: "우리는 다음 주에 과학 박물관을 방문할 거야.", en: "We ____ the science museum next week.", hint: "visit",
      answer: "are going to visit", accept: ["are going to visit", "we are going to visit"],
      why: "be동사(are) + going to + 동사원형 visit!",
      checks: [
        { re: /^(are|is|am)\s+be\s+going\s+to/, why: "be동사는 한 번만! → are going to visit" },
        { re: /^be\s+going\s+to/, why: "We에는 are! → are going to visit" },
        { re: /^(is|am)\s+going\s+to/, why: "We에는 is/am이 아니라 are! → are going to visit" },
        { re: /^are\s+going\s+to\s+(visited|visiting|visits)$/, why: "going to 뒤에는 동사원형 visit!" },
        { re: /^are\s+going\s+(visit|to\s+visiting)$/, why: "going 뒤에는 to + 동사원형! → are going to visit" },
        { re: /^will\s+/, why: "be going to로 쓰라고 했어요 → are going to visit!" }
      ]
    },
    {
      id: "gw44", topic: "미래 be going to", ko: "그들은 곧 새 집으로 이사할 거야.", en: "They ____ to a new house soon.", hint: "move",
      answer: "are going to move", accept: ["are going to move", "they are going to move"],
      why: "be동사(are) + going to + 동사원형 move!",
      checks: [
        { re: /^(are|is|am)\s+be\s+going\s+to/, why: "be동사는 한 번만! → are going to move" },
        { re: /^be\s+going\s+to/, why: "They에는 are! → are going to move" },
        { re: /^(is|am)\s+going\s+to/, why: "They에는 are! → are going to move" },
        { re: /^are\s+going\s+to\s+(moved|moving|moves)$/, why: "going to 뒤에는 동사원형 move!" },
        { re: /^are\s+going\s+(move|to\s+moving)$/, why: "going 뒤에는 to + 동사원형! → are going to move" },
        { re: /^will\s+/, why: "be going to로 쓰라고 했어요 → are going to move!" }
      ]
    },
    {
      id: "gw45", topic: "미래 be going to", ko: "하늘이 어두워. 비가 올 거 같아.", en: "Look at the sky. It ____ rain soon.", hint: "be going to / rain",
      answer: "is going to rain", accept: ["is going to rain"],
      why: "곧 일어날 일(예측) → is going to + 동사원형 rain! It에는 is.",
      checks: [
        { re: /^(is|am|are)\s+be\s+going\s+to/, why: "be동사는 한 번만! → is going to rain" },
        { re: /^be\s+going\s+to/, why: "It에는 is! → is going to rain" },
        { re: /^(am|are)\s+going\s+to/, why: "It에는 is! → is going to rain" },
        { re: /^is\s+going\s+to\s+(rained|raining|rains)$/, why: "going to 뒤에는 동사원형 rain!" },
        { re: /^is\s+going\s+(rain|to\s+raining)$/, why: "going 뒤에는 to + 동사원형! → is going to rain" },
        { re: /^will\s+/, why: "be going to로 쓰라고 했어요 → is going to rain!" }
      ]
    },
    // ---- should have p.p. ----
    {
      id: "gw46", topic: "should have p.p.", ko: "나는 어제 더 공부했어야 했어.", en: "I ____ more yesterday.", hint: "study",
      answer: "should have studied", accept: ["should have studied", "i should have studied"],
      why: "지난 일에 대한 후회 → should have p.p. studied! should 뒤에는 had도 has도 못 와요.",
      checks: [
        { re: /^should\s+(study|studied|studing)$|^i\s+should\s+(study|studied|studing)$/, why: "should와 p.p. 사이에 have가 빠졌어요 → should have studied!" },
        { re: /^should\s+(has|had)\b|^i\s+should\s+(has|had)\b/, why: "`should` 뒤에는 `had`도 `has`도 못 와요! `have` 자체가 동사원형이라 무조건 `should have + p.p.` → should have studied" },
        { re: /should\s+have\s+(study|studing|studys)$/, why: "have 뒤에는 과거분사 studied! (~ed)" },
        { re: /^studied$|^study$/, why: "should have studied를 통째로 써야 해요!" }
      ]
    },
    {
      id: "gw47", topic: "should have p.p.", ko: "그는 그 영화를 봤어야 했어.", en: "He ____ that movie.", hint: "see",
      answer: "should have seen", accept: ["should have seen", "he should have seen"],
      why: "지난 일에 대한 후회 → should have p.p. seen! should 뒤에는 had도 has도 못 와요.",
      checks: [
        { re: /^should\s+(see|saw|seen|seeing)$|^he\s+should\s+(see|saw|seen|seeing)$/, why: "should와 p.p. 사이에 have가 빠졌어요 → should have seen!" },
        { re: /^should\s+(has|had)\b|^he\s+should\s+(has|had)\b/, why: "`should` 뒤에는 `had`도 `has`도 못 와요! `have` 자체가 동사원형이라 무조건 `should have + p.p.` → should have seen" },
        { re: /should\s+have\s+(see|saw|seeing)$/, why: "have 뒤에는 과거분사 seen! (see-saw-seen)" }
      ]
    },
    {
      id: "gw48", topic: "should have p.p.", ko: "너는 그 돈을 많이 쓰지 말았어야 했어.", en: "You ____ so much money.", hint: "not / spend",
      answer: "should not have spent", accept: ["should not have spent", "shouldn't have spent", "you should not have spent", "you shouldn't have spent"],
      why: "지난 일에 대한 후회 → should not have p.p. spent! (spend-spent-spent)",
      checks: [
        { re: /^should\s+not\s+(spend|spent|spending)$|^you\s+should\s+not\s+(spend|spent|spending)$/, why: "should (not)과 p.p. 사이에 have가 빠졌어요 → should not have spent!" },
        { re: /^should\s+(has|had)\b|^should\s+not\s+(has|had)\b|^you\s+should\s+(has|had)\b|^you\s+should\s+not\s+(has|had)\b/, why: "`should` 뒤에는 `had`도 `has`도 못 와요! `have` 자체가 동사원형이라 무조건 `should have + p.p.` → should not have spent" },
        { re: /should\s+not\s+have\s+(spend|spending|spended)$/, why: "have 뒤에는 과거분사 spent! (spend-spent-spent)" }
      ]
    },
    {
      id: "gw49", topic: "should have p.p.", ko: "그녀는 어젯밤에 더 일찍 자러 갔어야 했어.", en: "She ____ earlier last night.", hint: "go / to bed",
      answer: "should have gone to bed", accept: ["should have gone to bed", "she should have gone to bed"],
      why: "지난 일에 대한 후회 → should have p.p. gone to bed! (go-went-gone)",
      checks: [
        { re: /^should\s+(go|went|gone|going)\b|^she\s+should\s+(go|went|gone|going)\b/, why: "should와 p.p. 사이에 have가 빠졌어요 → should have gone to bed!" },
        { re: /^should\s+(has|had)\b|^she\s+should\s+(has|had)\b/, why: "`should` 뒤에는 `had`도 `has`도 못 와요! `have` 자체가 동사원형이라 무조건 `should have + p.p.` → should have gone to bed" },
        { re: /should\s+have\s+(go|went|going)\b/, why: "have 뒤에는 과거분사 gone! (go-went-gone)" }
      ]
    },
    {
      id: "gw50", topic: "should have p.p.", ko: "나는 열쇠를 챙겼어야 했어.", en: "I ____ my key.", hint: "bring",
      answer: "should have brought", accept: ["should have brought", "i should have brought"],
      why: "지난 일에 대한 후회 → should have p.p. brought! (bring-brought-brought)",
      checks: [
        { re: /^should\s+(bring|brought|bringing)$|^i\s+should\s+(bring|brought|bringing)$/, why: "should와 p.p. 사이에 have가 빠졌어요 → should have brought!" },
        { re: /^should\s+(has|had)\b|^i\s+should\s+(has|had)\b/, why: "`should` 뒤에는 `had`도 `has`도 못 와요! `have` 자체가 동사원형이라 무조건 `should have + p.p.` → should have brought" },
        { re: /should\s+have\s+(bring|brang|bringing)$/, why: "have 뒤에는 과거분사 brought! (bring-brought-brought)" }
      ]
    },
    {
      id: "gw51", topic: "should have p.p.", ko: "나는 더 일찍 출발했어야 했어.", en: "I ____ earlier.", hint: "leave",
      answer: "should have left", accept: ["should have left", "i should have left"],
      why: "지난 일에 대한 후회 → should have p.p. left! (leave-left-left)",
      checks: [
        { re: /^should\s+(leave|left|leaving)$|^i\s+should\s+(leave|left|leaving)$/, why: "should와 p.p. 사이에 have가 빠졌어요 → should have left!" },
        { re: /^should\s+(has|had)\b|^i\s+should\s+(has|had)\b/, why: "`should` 뒤에는 `had`도 `has`도 못 와요! `have` 자체가 동사원형이라 무조건 `should have + p.p.` → should have left" },
        { re: /should\s+have\s+(leave|leaving|leaved)$/, why: "have 뒤에는 과거분사 left! (leave-left-left)" }
      ]
    }
  ];


  const GRAMMAR_HISTORY_KEY = "msp_grammar_quiz_history";
  const GRAMMAR_HISTORY_MAX = 20;
  const GRAMMAR_CIRCLED = ["①", "②", "③", "④", "⑤", "⑥"];

  const grammarSession = { view: "concept", order: null, idx: 0, picks: {}, picksLog: {}, retrying: {}, done: false, mode: "full", setInfo: null, histOpenId: null, histFilter: "all" };
  const grammarWrite = { order: null, idx: 0, attempts: {}, draft: "", editing: false, done: false, setInfo: null };

  // ---------- 적응형 새 세트 (약점 토픽 집중 + 직전 세트 회피) ----------
  // 기록의 토픽 이름이 조금씩 달라도 같은 문법 개념이면 하나로 묶는다.
  const GRAMMAR_TOPIC_ALIAS = { "yesterday": "과거 시제", "과거 시제 부정": "과거 시제", "미래 be going to": "be going to" };

  function grammarCanonTopic(topic) {
    const t = String(topic || "").trim();
    return GRAMMAR_TOPIC_ALIAS[t] || t;
  }

  function grammarBankTopics(bank) {
    const out = [];
    bank.forEach((q) => { const t = grammarCanonTopic(q.topic); if (out.indexOf(t) < 0) out.push(t); });
    return out;
  }

  // 최근 20회(msp_grammar_quiz_history)의 firstTryCorrect === false 횟수로 토픽별 약점 점수를 매긴다.
  // 한 번에 못 맞힌 것 +2점, 고치지도 못하고 틀린 채 남은 것 +1점.
  function grammarWeaknessStats(history) {
    const map = {};
    history.forEach((e, idx) => {
      (Array.isArray(e.items) ? e.items : []).forEach((it) => {
        if (!it || !it.topic) return;
        const t = grammarCanonTopic(it.topic);
        const st = map[t] || (map[t] = { topic: t, wrongFirst: 0, stillWrong: 0, total: 0, score: 0, lastWrong: -1 });
        st.total += 1;
        if (!grammarFirstTryCorrect(it)) {
          st.wrongFirst += 1;
          if (!it.isCorrect) st.stillWrong += 1;
          st.score += 2 + (it.isCorrect ? 0 : 1);
          if (st.lastWrong < 0 || idx < st.lastWrong) st.lastWrong = idx; // idx=0이 가장 최근
        }
      });
    });
    return map;
  }

  function grammarWeakTopics(bank, history) {
    const stats = grammarWeaknessStats(history);
    const topics = grammarBankTopics(bank);
    return Object.keys(stats)
      .filter((t) => stats[t].score > 0 && topics.indexOf(t) >= 0)
      .sort((a, b) => (stats[b].score - stats[a].score) || (stats[a].lastWrong - stats[b].lastWrong) || (topics.indexOf(a) - topics.indexOf(b)));
  }

  function grammarRecencyMap(history) {
    const map = {};
    history.forEach((e, idx) => {
      (Array.isArray(e.items) ? e.items : []).forEach((it) => {
        if (it && it.qId && !Object.prototype.hasOwnProperty.call(map, it.qId)) map[it.qId] = idx;
      });
    });
    return map;
  }

  // 직전 세트(같은 종류: 객관식/시제 영작)의 문항 ID를 기록에서 찾는다.
  function grammarLastSetIds(history, kind) {
    for (let i = 0; i < history.length; i++) {
      const e = history[i];
      const items = Array.isArray(e.items) ? e.items : [];
      if (!items.length) continue;
      const isWriting = e.mode === "writing";
      if (kind === "writing" ? isWriting : !isWriting) return items.map((it) => it && it.qId).filter(Boolean);
    }
    return [];
  }

  // 같은 토픽 안에서: 이번 세트에 안 쓴 문항 → 직전 세트에 안 나온 문항 → 가장 오래전에(또는 안 풀어 본) 문항 순.
  function grammarPickCandidate(bank, topic, used, exclude, recency) {
    const inTopic = [];
    bank.forEach((q, i) => { if (grammarCanonTopic(q.topic) === topic) inTopic.push({ q, i }); });
    const unused = inTopic.filter((x) => !used[x.q.id]);
    const fresh = unused.filter((x) => exclude.indexOf(x.q.id) < 0);
    const pool = fresh.length ? fresh : unused;
    if (!pool.length) return null;
    const rank = (id) => (Object.prototype.hasOwnProperty.call(recency, id) ? (100000 + recency[id]) : 200000);
    pool.sort((a, b) => (rank(b.q.id) - rank(a.q.id)) || (a.i - b.i));
    return pool[0].q;
  }

  // 한 세트(객관식 10문항 / 시제 영작 8문항)를 뽑는다.
  // 약점 토픽을 세트 크기의 약 55%로 채우고(객관식 6/10, 영작 4/8), 나머지는 다른 토픽에서 고르게.
  function grammarBuildAdaptive(bank, kind, size) {
    const history = loadGrammarHistory();
    const recency = grammarRecencyMap(history);
    const exclude = grammarLastSetIds(history, kind);
    const allTopics = grammarBankTopics(bank);
    const weakTopics = grammarWeakTopics(bank, history).slice(0, 4);
    const weakQuota = weakTopics.length ? Math.min(size, Math.max(1, Math.round(size * 0.55))) : 0;
    const used = {};

    function pickRound(topics, limit, out) {
      if (!topics.length || limit <= 0) return;
      const start = history.length % topics.length;
      let guard = 0;
      while (out.length < limit && guard < limit + topics.length) {
        let progressed = false;
        for (let k = 0; k < topics.length && out.length < limit; k++) {
          const t = topics[(start + k) % topics.length];
          const q = grammarPickCandidate(bank, t, used, exclude, recency);
          if (!q) continue;
          used[q.id] = true;
          out.push(q.id);
          progressed = true;
        }
        if (!progressed) break;
        guard += 1;
      }
    }

    const weakPicked = [];
    const otherPicked = [];
    if (weakQuota > 0) pickRound(weakTopics, weakQuota, weakPicked);
    const otherTopics = allTopics.filter((t) => weakTopics.indexOf(t) < 0);
    pickRound(otherTopics, size - weakPicked.length, otherPicked);
    if (weakPicked.length + otherPicked.length < size) pickRound(allTopics, size - weakPicked.length, otherPicked);

    // 약점 문항과 다른 문항을 번갈아 배치한다.
    const ids = [];
    for (let wi = 0, oi = 0; wi < weakPicked.length || oi < otherPicked.length;) {
      if (wi < weakPicked.length) ids.push(weakPicked[wi++]);
      if (oi < otherPicked.length) ids.push(otherPicked[oi++]);
    }
    const label = weakPicked.length
      ? "약점 집중: " + weakTopics.join(" · ")
      : "새 변형 세트 · 핵심 유형을 골고루";
    return { ids: ids.slice(0, size), weakTopics: weakPicked.length ? weakTopics.slice() : [], label, adaptive: true };
  }

  function grammarIdsToOrder(bank, ids) {
    const order = [];
    ids.forEach((id) => { const i = bank.findIndex((q) => q.id === id); if (i >= 0) order.push(i); });
    return order;
  }

  function grammarSetNoteHtml(setInfo) {
    if (!setInfo || !setInfo.adaptive) return "";
    return `<div class="g-set-note" id="gSetNote"><span class="g-set-note-tag">새 문제</span><span class="g-set-note-text">${esc(setInfo.label || "새 변형 세트")}</span></div>`;
  }

  // ---------- 객관식 퀴즈 ----------
  function grammarStartQuiz(onlyWrong) {
    const isRetry = !!(onlyWrong && grammarSession.order);
    if (isRetry) {
      grammarSession.order = grammarSession.order.filter((qi) => grammarSession.picks[qi] !== GRAMMAR_QUIZ[qi].a);
      grammarSession.mode = "retry";
    } else {
      grammarSession.order = GRAMMAR_QUIZ.slice(0, GRAMMAR_QUIZ_BASE_COUNT).map((_, i) => i);
      grammarSession.mode = "full";
      grammarSession.setInfo = { adaptive: false, weakTopics: [], label: "" };
    }
    grammarSession.idx = 0;
    grammarSession.picks = {};
    grammarSession.picksLog = {};
    grammarSession.retrying = {};
    grammarSession.done = false;
  }

  // 완료 화면의 '새 문제 풀기 (약점 집중)': 지금까지의 오답 기록으로 새 세트를 뽑는다.
  function grammarStartAdaptiveQuiz() {
    const plan = grammarBuildAdaptive(GRAMMAR_QUIZ, "quiz", 10);
    let order = grammarIdsToOrder(GRAMMAR_QUIZ, plan.ids);
    if (!order.length) order = GRAMMAR_QUIZ.slice(0, GRAMMAR_QUIZ_BASE_COUNT).map((_, i) => i);
    grammarSession.order = order;
    grammarSession.mode = "adaptive";
    grammarSession.setInfo = plan;
    grammarSession.idx = 0;
    grammarSession.picks = {};
    grammarSession.picksLog = {};
    grammarSession.retrying = {};
    grammarSession.done = false;
  }

  function grammarScore() {
    const order = grammarSession.order || [];
    return order.filter((qi) => grammarSession.picks[qi] === GRAMMAR_QUIZ[qi].a).length;
  }

  function grammarQuizLog(qi) {
    const log = grammarSession.picksLog[qi];
    return Array.isArray(log) ? log : [];
  }

  // ---------- 시제 영작 ----------
  function grammarNormalize(s) {
    let t = String(s === null || s === undefined ? "" : s).toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”]/g, '"');
    t = t.replace(/\s+/g, " ").trim();
    t = t.replace(/\bcannot\b/g, "can not").replace(/\bcan't\b/g, "can not").replace(/\bwon't\b/g, "will not");
    t = t.replace(/\b(\w+)n't\b/g, "$1 not");
    t = t.replace(/\bi'm\b/g, "i am").replace(/\b(you|we|they)'re\b/g, "$1 are");
    t = t.replace(/\b(i|you|we|they)'ve\b/g, "$1 have").replace(/\b(i|you|we|they)'ll\b/g, "$1 will");
    t = t.replace(/[.!?]+$/g, "").replace(/\s+/g, " ").trim();
    return t;
  }

  function grammarGradeWriting(q, raw) {
    const norm = grammarNormalize(raw);
    const accepted = (q.accept && q.accept.length ? q.accept : [q.answer]).map(grammarNormalize);
    if (norm && accepted.indexOf(norm) >= 0) return { correct: true, why: q.why };
    const checks = q.checks || [];
    for (let i = 0; i < checks.length; i++) {
      if (checks[i].re.test(norm)) return { correct: false, why: checks[i].why };
    }
    return { correct: false, why: q.why };
  }

  function grammarWriteLog(qId) {
    const log = grammarWrite.attempts[qId];
    return Array.isArray(log) ? log : [];
  }

  function grammarWriteOrder() {
    if (!Array.isArray(grammarWrite.order) || !grammarWrite.order.length) {
      grammarWrite.order = GRAMMAR_WRITING.slice(0, GRAMMAR_WRITING_BASE_COUNT).map((_, i) => i);
    }
    return grammarWrite.order;
  }

  function grammarWriteRestart() {
    grammarWrite.order = GRAMMAR_WRITING.slice(0, GRAMMAR_WRITING_BASE_COUNT).map((_, i) => i);
    grammarWrite.setInfo = { adaptive: false, weakTopics: [], label: "" };
    grammarWrite.idx = 0;
    grammarWrite.attempts = {};
    grammarWrite.draft = "";
    grammarWrite.editing = false;
    grammarWrite.done = false;
  }

  // 완료 화면의 '새 문제 풀기 (약점 집중)': 영작 8문항을 약점 시제 위주로 새로 뽑는다.
  function grammarWriteStartAdaptive() {
    const plan = grammarBuildAdaptive(GRAMMAR_WRITING, "writing", 8);
    let order = grammarIdsToOrder(GRAMMAR_WRITING, plan.ids);
    if (!order.length) order = GRAMMAR_WRITING.slice(0, GRAMMAR_WRITING_BASE_COUNT).map((_, i) => i);
    grammarWrite.order = order;
    grammarWrite.setInfo = plan;
    grammarWrite.idx = 0;
    grammarWrite.attempts = {};
    grammarWrite.draft = "";
    grammarWrite.editing = false;
    grammarWrite.done = false;
  }

  function grammarWriteScore() {
    const order = grammarWriteOrder();
    return order.filter((qi) => {
      const log = grammarWriteLog(GRAMMAR_WRITING[qi].id);
      return log.length && log[log.length - 1].isCorrect;
    }).length;
  }

  function grammarWriteItem(q) {
    const log = grammarWriteLog(q.id).map((a, i) => ({ n: i + 1, text: a.text || "", isCorrect: !!a.isCorrect, why: a.why || "" }));
    const first = log[0] || { text: "", isCorrect: false };
    const last = log[log.length - 1] || first;
    let wrongWhy = "";
    for (let i = log.length - 1; i >= 0; i--) { if (!log[i].isCorrect) { wrongWhy = log[i].why; break; } }
    return {
      qId: q.id,
      kind: "writing",
      topic: q.topic,
      prompt: q.ko + " → " + q.en + " (" + q.hint + ")",
      selectedIndex: null,
      selectedText: first.text || "",
      correctIndex: null,
      correctText: q.answer,
      isCorrect: !!last.isCorrect,
      firstTryCorrect: !!first.isCorrect,
      reason: last.isCorrect ? (q.why || "") : (wrongWhy || q.why || ""),
      attempts: log
    };
  }

  // ---------- 풀이 기록 (msp_grammar_quiz_history, 최근 20회·최신순) ----------
  function loadGrammarHistory() {
    const list = lsGet(GRAMMAR_HISTORY_KEY, []);
    return Array.isArray(list) ? list.filter((e) => e && typeof e === "object") : [];
  }

  function grammarItemAttempts(it) {
    if (Array.isArray(it.attempts) && it.attempts.length) return it.attempts;
    return [{ n: 1, index: it.selectedIndex === undefined ? null : it.selectedIndex, text: it.selectedText || "", isCorrect: !!it.isCorrect }];
  }

  function grammarLastAttempt(it) {
    const list = grammarItemAttempts(it);
    return list[list.length - 1];
  }

  function grammarFirstTryCorrect(it) {
    if (it.firstTryCorrect !== undefined) return !!it.firstTryCorrect;
    return !!it.isCorrect;
  }

  function grammarAttemptText(a) {
    const idx = a && a.index !== null && a.index !== undefined ? Number(a.index) : null;
    const text = a && a.text ? String(a.text) : "";
    if (idx !== null && GRAMMAR_CIRCLED[idx]) return GRAMMAR_CIRCLED[idx] + " " + text;
    return text;
  }

  function grammarItemSnapshot(qi) {
    const q = GRAMMAR_QUIZ[qi];
    const log = grammarQuizLog(qi).map((a) => ({ n: a.n, index: a.index, text: a.text, isCorrect: !!a.isCorrect }));
    const first = log[0] || { index: null, text: "", isCorrect: false };
    const last = log[log.length - 1] || first;
    return {
      qId: q.id,
      kind: "quiz",
      topic: q.topic,
      prompt: q.q,
      selectedIndex: first.index === null || first.index === undefined ? null : first.index,
      selectedText: first.text || "",
      correctIndex: q.a,
      correctText: q.opts[q.a],
      isCorrect: !!last.isCorrect,
      firstTryCorrect: !!first.isCorrect,
      reason: q.why,
      attempts: log.length ? log : [{ n: 1, index: first.index === undefined ? null : first.index, text: first.text || "", isCorrect: false }]
    };
  }

  // 퀴즈를 끝낼 때마다 총점 요약(msp_grammar_quiz_stats)과 문제별 풀이 기록(msp_grammar_quiz_history)을 함께 저장한다.
  // 적응형 새 세트(mode:"adaptive")는 기본 15문항 누적 통계(msp_grammar_quiz_stats)는 건드리지 않고 기록만 남긴다.
  function saveGrammarStats() {
    const order = grammarSession.order || [];
    const mode = grammarSession.mode === "retry" ? "retry" : grammarSession.mode === "adaptive" ? "adaptive" : "full";
    const correct = grammarScore();
    const total = order.length;
    let attempts = null;
    if (mode !== "adaptive") {
      const prev = lsGet("msp_grammar_quiz_stats", null) || {};
      attempts = (Number(prev.attempts) || 0) + 1;
      safeSave("msp_grammar_quiz_stats", {
        attempts,
        lastDate: TODAY_KEY,
        lastCorrect: correct,
        lastTotal: total
      }, true);
    }
    const items = order.map(grammarItemSnapshot);
    const info = grammarSession.setInfo || {};
    const entry = {
      id: uid("gh"),
      date: TODAY_KEY,
      timestamp: Date.now(),
      mode,
      setKind: mode === "adaptive" ? "adaptive" : "base",
      weakTopics: mode === "adaptive" && Array.isArray(info.weakTopics) ? info.weakTopics.slice() : [],
      attemptNumber: mode === "full" ? attempts : null,
      correct,
      total,
      fixed: items.filter((it) => it.isCorrect && !it.firstTryCorrect).length,
      items
    };
    const history = [entry].concat(loadGrammarHistory()).slice(0, GRAMMAR_HISTORY_MAX);
    safeSave(GRAMMAR_HISTORY_KEY, history, true);
  }

  // 시제 영작은 msp_grammar_quiz_stats(객관식 누적)는 건드리지 않고 기록만 mode:"writing"으로 남긴다.
  function saveGrammarWriting() {
    const order = grammarWriteOrder();
    const items = order.map((qi) => grammarWriteItem(GRAMMAR_WRITING[qi]));
    const correct = items.filter((it) => it.isCorrect).length;
    const info = grammarWrite.setInfo || {};
    const entry = {
      id: uid("gh"),
      date: TODAY_KEY,
      timestamp: Date.now(),
      mode: "writing",
      setKind: info.adaptive ? "adaptive" : "base",
      weakTopics: info.adaptive && Array.isArray(info.weakTopics) ? info.weakTopics.slice() : [],
      attemptNumber: null,
      correct,
      total: items.length,
      fixed: items.filter((it) => it.isCorrect && !it.firstTryCorrect).length,
      items
    };
    const history = [entry].concat(loadGrammarHistory()).slice(0, GRAMMAR_HISTORY_MAX);
    safeSave(GRAMMAR_HISTORY_KEY, history, true);
  }

  function formatGrammarTime(ts) {
    const n = Number(ts);
    if (!n) return "";
    const d = new Date(n + 9 * 3600000);
    return String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0");
  }

  function grammarWhen(e) {
    const time = formatGrammarTime(e && e.timestamp);
    const d = String((e && e.date) || "");
    return (d.length === 10 ? d.slice(5) : d) + (time ? " " + time : "");
  }

  function grammarSummaryHtml() {
    const stats = lsGet("msp_grammar_quiz_stats", null);
    if (!stats || typeof stats !== "object") return `<div class="g-summary" id="grammarSummary">아직 푼 기록이 없어요</div>`;
    return `<div class="g-summary" id="grammarSummary">최근: ${esc(stats.lastDate || "-")} · ${Number(stats.lastCorrect) || 0}/${Number(stats.lastTotal) || 0} (누적 ${Number(stats.attempts) || 0}회)</div>`;
  }

  // 답안 비교 체인: 빨강=오답, 파랑=고쳐서 맞힘(수정 후 정답), 초록=한 번에 맞힘
  function grammarChainHtml(attempts, opts) {
    const o = opts || {};
    const list = Array.isArray(attempts) && attempts.length ? attempts : [{ text: "", isCorrect: false }];
    const first = list[0];
    if (first.isCorrect && !o.prev && !o.next) {
      return `<div class="g-hist-ans ok"><span class="g-hist-ans-label">${o.kind === "writing" ? "쓴 답" : "고른 답"}</span><span class="g-hist-ans-value">${esc(grammarAttemptText(first))}</span></div>`;
    }
    const rows = [];
    if (o.prev) rows.push({ label: "수정 전" + (o.prev.when ? " (" + o.prev.when + ")" : ""), text: o.prev.text, state: "wrong" });
    list.forEach((a, i) => {
      let label;
      if (i === 0) {
        if (o.prev) label = a.isCorrect ? "수정 후 정답" : "이번 회차도 오답";
        else label = a.isCorrect ? (o.kind === "writing" ? "쓴 답" : "고른 답") : "1차 오답";
      } else {
        label = a.isCorrect ? (i === 1 ? "수정 후 정답" : (i + 1) + "차 수정 후 정답") : (i + 1) + "차도 오답";
      }
      const state = a.isCorrect ? (i === 0 && !o.prev ? "ok" : "fixed") : "wrong";
      rows.push({ label, text: grammarAttemptText(a), state });
    });
    if (o.next) rows.push({ label: o.next.label || ("다시 풀기" + (o.next.when ? " (" + o.next.when + ")" : "")), text: o.next.text, state: o.next.isCorrect ? "fixed" : "wrong" });
    return `<div class="g-hist-chain">${rows.map((r) => `<div class="g-hist-try ${r.state}"><span class="g-hist-try-tag">${esc(r.label)}</span><span class="g-hist-try-text">${esc(r.text || "(답 없음)")}</span></div>`).join("")}</div>`;
  }

  function grammarRevisionInfo(history, idx, item) {
    const qId = item.qId;
    const e = history[idx];
    let prev = null;
    if (e && e.mode === "retry") {
      for (let i = idx + 1; i < history.length; i++) {
        const older = history[i];
        const it = (older && Array.isArray(older.items) ? older.items : []).find((x) => x && x.qId === qId);
        if (it && !it.isCorrect && !grammarFirstTryCorrect(it)) {
          prev = { when: grammarWhen(older), text: grammarAttemptText(grammarLastAttempt(it)) };
          break;
        }
      }
    }
    let next = null;
    if (!item.isCorrect && e && e.mode !== "writing") {
      for (let i = idx - 1; i >= 0; i--) {
        const newer = history[i];
        if (!newer || newer.mode !== "retry") continue;
        const it = (Array.isArray(newer.items) ? newer.items : []).find((x) => x && x.qId === qId);
        if (it) {
          const la = grammarLastAttempt(it);
          next = { when: grammarWhen(newer), text: grammarAttemptText(la), isCorrect: !!la.isCorrect };
          break;
        }
      }
    }
    return { prev, next };
  }

  function grammarHistoryItemHtml(it, rev) {
    const firstOk = grammarFirstTryCorrect(it);
    const finalOk = !!it.isCorrect;
    const fixed = finalOk && (!firstOk || !!(rev && rev.prev));
    const everWrong = !firstOk || !finalOk || !!(rev && rev.prev);
    const kind = it.kind === "writing" ? "writing" : "quiz";
    const cls = firstOk ? "ok" : (finalOk ? "fixed" : "ng");
    const markCls = firstOk ? "ok" : (finalOk ? "fixed" : "ng");
    const markTxt = finalOk ? "O" : "X";
    const chain = grammarChainHtml(grammarItemAttempts(it), { prev: rev && rev.prev, next: rev && rev.next, kind });
    return `
      <div class="g-hist-q ${cls}">
        <div class="g-hist-q-head">
          <span class="g-hist-mark ${markCls}">${markTxt}</span>
          <span class="g-hist-topic">${esc(it.topic || "")}</span>
          ${fixed ? `<span class="g-hist-fixed-chip">고침</span>` : ""}
        </div>
        <div class="g-hist-prompt">${esc(it.prompt || "")}</div>
        ${chain}
        ${!finalOk ? `<div class="g-hist-ans answer"><span class="g-hist-ans-label">정답</span><span class="g-hist-ans-value">${esc(it.correctText || "")}</span></div>` : ""}
        ${everWrong && it.reason ? `<div class="g-hist-why">${esc(it.reason)}</div>` : ""}
      </div>`;
  }

  function grammarHistoryEntryHtml(e, idx, history, open, filter) {
    const items = Array.isArray(e.items) ? e.items : [];
    const revMap = items.map((it) => grammarRevisionInfo(history, idx, it));
    const everWrongFlags = items.map((it, i) => !grammarFirstTryCorrect(it) || !it.isCorrect || !!(revMap[i] && revMap[i].prev));
    const wrongCount = everWrongFlags.filter(Boolean).length;
    const finalCorrect = items.filter((it) => !!it.isCorrect).length;
    const stillWrong = items.length - finalCorrect;
    const fixedCount = items.filter((it, i) => !!it.isCorrect && (!grammarFirstTryCorrect(it) || !!(revMap[i] && revMap[i].prev))).length;
    const total = items.length || (Number(e.total) || 0);
    const time = formatGrammarTime(e.timestamp);
    const mode = e.mode === "retry" ? "retry" : e.mode === "writing" ? "writing" : e.mode === "adaptive" ? "adaptive" : "full";
    const modeLabel = mode === "retry" ? "틀린 문제 다시 풀기" : mode === "writing" ? (e.setKind === "adaptive" ? "시제 영작 · 새 문제" : "시제 영작") : mode === "adaptive" ? "새 문제 · 약점 집중" : "전체 퀴즈";
    const shown = items.map((it, i) => ({ it, rev: revMap[i], everWrong: everWrongFlags[i] })).filter((p) => filter !== "wrong" || p.everWrong);
    return `
      <div class="g-hist-entry ${open ? "open" : ""}" data-ghentry="${esc(e.id)}">
        <button type="button" class="g-hist-head" data-ghist="${esc(e.id)}" aria-expanded="${open ? "true" : "false"}">
          <span class="g-hist-head-main">
            <span class="g-hist-when">${esc(e.date || "")}${time ? ` <span class="g-hist-time">${esc(time)}</span>` : ""}</span>
            <span class="g-hist-meta">
              <span class="g-hist-mode ${mode}">${modeLabel}</span>
              <span class="g-hist-badge good${stillWrong === 0 ? " perfect" : ""}">${finalCorrect} / ${total} 맞음</span>
              <span class="g-hist-badge bad${stillWrong === 0 ? " zero" : ""}">${stillWrong}개 틀림</span>
              ${fixedCount ? `<span class="g-hist-badge fix">${fixedCount}개 고침</span>` : ""}
              ${Array.isArray(e.weakTopics) && e.weakTopics.length ? `<span class="g-hist-weak">약점: ${esc(e.weakTopics.join(" · "))}</span>` : ""}
            </span>
          </span>
          <span class="g-hist-caret" aria-hidden="true">${open ? "▾" : "▸"}</span>
        </button>
        ${open ? `
        <div class="g-hist-detail">
          <div class="g-hist-filters">
            <button type="button" class="g-hist-filter ${filter === "all" ? "active" : ""}" data-ghfilter="all">전체 (${items.length})</button>
            <button type="button" class="g-hist-filter ${filter === "wrong" ? "active" : ""}" data-ghfilter="wrong">틀린 것만 (${wrongCount})</button>
          </div>
          <div class="g-hist-items">
            ${shown.length === 0 ? `<div class="empty-state">${filter === "wrong" ? "이 회차는 틀린 문제가 없어요." : "저장된 문항이 없어요."}</div>` : shown.map((p) => grammarHistoryItemHtml(p.it, p.rev)).join("")}
          </div>
        </div>` : ""}
      </div>`;
  }

  function grammarHistoryHtml() {
    const history = loadGrammarHistory();
    const stats = lsGet("msp_grammar_quiz_stats", null);
    if (!history.length) {
      if (stats && typeof stats === "object" && (Number(stats.attempts) || 0) > 0) {
        return `
          <div class="g-hist-empty" id="grammarHistoryEmpty">
            <div class="g-hist-empty-main">이전 누적 ${Number(stats.attempts) || 0}회 · 최근 ${esc(stats.lastDate || "-")} ${Number(stats.lastCorrect) || 0}/${Number(stats.lastTotal) || 0}는 총점만 저장됐어요.</div>
            <div class="g-hist-empty-sub">문제별 고른 답·정답·이유는 다음 퀴즈부터 여기에 기록돼요.</div>
          </div>`;
      }
      return `
        <div class="g-hist-empty" id="grammarHistoryEmpty">
          <div class="g-hist-empty-main">아직 푼 기록이 없어요.</div>
          <div class="g-hist-empty-sub">퀴즈를 풀면 문제별로 고른 답·정답·이유가 여기에 기록돼요.</div>
        </div>`;
    }
    const openId = grammarSession.histOpenId === null ? history[0].id : grammarSession.histOpenId;
    const filter = grammarSession.histFilter === "wrong" ? "wrong" : "all";
    const quizEntries = history.filter((e) => e.mode !== "writing").length;
    const legacyCount = history.length < GRAMMAR_HISTORY_MAX && stats ? Math.max(0, (Number(stats.attempts) || 0) - quizEntries) : 0;
    return `
      <div class="g-hist-note">날짜를 누르면 문제별로 고른 답·쓴 답을 볼 수 있어요. <span class="g-legend"><span class="g-legend-wrong">빨강=오답</span> · <span class="g-legend-fixed">파랑=고쳐서 맞힘</span> · <span class="g-legend-ok">초록=한 번에 맞힘</span></span></div>
      ${legacyCount > 0 ? `<div class="g-hist-legacy">그 이전 누적 ${legacyCount}회는 총점만 저장돼 있어요.</div>` : ""}
      <div class="g-hist-list">${history.map((e, i) => grammarHistoryEntryHtml(e, i, history, e.id === openId, filter)).join("")}</div>`;
  }

  // ---------- 화면 ----------
  function grammarConceptHtml() {
    return GRAMMAR_CONCEPTS.map((c) => `
      <div class="g-concept">
        <div class="g-concept-head">
          <span class="g-concept-title">${esc(c.title)}</span>
          <span class="g-concept-pages">${esc(c.pages)}</span>
        </div>
        <ul class="g-lines">${c.lines.map((l) => `<li>${l}</li>`).join("")}</ul>
      </div>
    `).join("");
  }

  function grammarAdaptiveButtonHtml(id, sub) {
    return `<button type="button" class="btn-adaptive" id="${id}">
        <span class="btn-adaptive-main">새 문제 풀기 (약점 집중)</span>
        <span class="btn-adaptive-sub">${esc(sub)}</span>
      </button>`;
  }

  function grammarQuizHtml() {
    const order = grammarSession.order || [];
    const total = order.length;
    const setInfo = grammarSession.setInfo || { adaptive: false, weakTopics: [] };
    if (grammarSession.done) {
      const correct = grammarScore();
      const wrong = order.filter((qi) => grammarSession.picks[qi] !== GRAMMAR_QUIZ[qi].a);
      const fixed = order.filter((qi) => grammarSession.picks[qi] === GRAMMAR_QUIZ[qi].a && grammarQuizLog(qi).length > 1).length;
      const pct = total ? Math.round((correct / total) * 100) : 0;
      const cheer = pct === 100 ? "완벽해! 이제 이 유형은 안 틀리겠는데?" : pct >= 80 ? "아주 좋아! 거의 다 잡았어." : pct >= 50 ? "조금만 더! 틀린 문제만 다시 풀어 보자." : "괜찮아, 핵심 개념 다시 보고 한 번 더 해보자.";
      const stats = lsGet("msp_grammar_quiz_stats", null);
      return `
        <div class="gq-result">
          ${grammarSetNoteHtml(setInfo)}
          <div class="gq-score">${correct}<span> / ${total}</span></div>
          <div class="gq-result-msg">${esc(cheer)}</div>
          ${fixed ? `<div class="gq-stats">다시 골라서 고친 문제 ${fixed}개</div>` : ""}
          ${stats ? `<div class="gq-stats">전체 퀴즈 누적 ${Number(stats.attempts) || 1}회 · 최근 기록 ${Number(stats.lastCorrect) || 0} / ${Number(stats.lastTotal) || total}</div>` : ""}
          ${wrong.length ? `<div class="gq-wrong-list">${wrong.map((qi) => {
            const q = GRAMMAR_QUIZ[qi];
            const log = grammarQuizLog(qi);
            const last = log.length ? log[log.length - 1] : null;
            return `<div class="gq-wrong-row"><span class="gq-wrong-topic">${esc(q.topic)}</span>${esc(q.q)} → <b class="g-text-ok">${esc(q.opts[q.a])}</b>${last ? ` <span class="g-text-wrong">내 답: ${esc(grammarAttemptText(last))}</span>` : ""}</div>`;
          }).join("")}</div>` : ""}
          <div class="gq-actions">
            ${grammarAdaptiveButtonHtml("gqAdaptive", setInfo.adaptive ? "방금 틀린 유형과 최근 약점 위주로 새 10문제" : "자주 틀리는 유형 위주로 새 10문제")}
            ${wrong.length ? `<button type="button" class="btn-primary" id="gqWrongOnly">틀린 문제만 다시 풀기 (${wrong.length})</button>` : ""}
            <button type="button" class="btn-secondary" id="gqAll">${setInfo.adaptive ? "기본 15문항 풀기" : "전체 다시 풀기"}</button>
            <button type="button" class="btn-secondary" id="gqViewHistory">이번 풀이 기록 보기</button>
          </div>
        </div>`;
    }
    const qi = order[grammarSession.idx];
    const q = GRAMMAR_QUIZ[qi];
    const log = grammarQuizLog(qi);
    const answered = log.length > 0;
    const last = answered ? log[log.length - 1] : null;
    const retrying = !!grammarSession.retrying[qi];
    const showFeedback = answered && !retrying;
    const picked = last ? last.index : undefined;
    const corrected = showFeedback && last.isCorrect && log.length > 1;
    return `
      ${grammarSetNoteHtml(setInfo)}
      <div class="gq-head">
        <span class="badge">${esc(q.topic)}</span>
        <span class="gq-progress">${grammarSession.idx + 1} / ${total}</span>
      </div>
      <div class="gq-q">${esc(q.q)}</div>
      ${retrying ? `<div class="gq-retry-note">1차 오답: <b class="g-text-wrong">${esc(grammarAttemptText(last))}</b> · 다시 골라 보세요!</div>` : ""}
      <div class="gq-opts">
        ${q.opts.map((op, oi) => {
          let cls = "gq-opt";
          if (showFeedback) {
            if (oi === q.a) cls += picked === q.a ? (corrected ? " corrected" : " correct") : " correct";
            else if (oi === picked) cls += " wrong";
          }
          return `<button type="button" class="${cls}" data-qopt="${oi}"${answered && !retrying ? " disabled" : ""}><span class="gq-num">${GRAMMAR_CIRCLED[oi] || (oi + 1)}</span> ${esc(op)}</button>`;
        }).join("")}
      </div>
      ${showFeedback ? `
        <div class="gq-feedback ${last.isCorrect ? "ok" : "ng"}">
          ${(log.length > 1 || !last.isCorrect) ? grammarChainHtml(log, { kind: "quiz" }) : ""}
          <div class="gq-verdict">${last.isCorrect ? (corrected ? "⭕ 수정 후 정답! 👍" : "⭕ 정답!") : "❌ 아쉬워! 정답은 <b class=\"g-text-ok\">" + esc(q.opts[q.a]) + "</b>"}</div>
          <div class="gq-why">${esc(q.why)}</div>
        </div>
        ${last.isCorrect
          ? `<button type="button" class="btn-primary" id="gqNext" style="width:100%;">${grammarSession.idx < total - 1 ? "다음 문제 →" : "결과 보기"}</button>`
          : `<div class="gq-actions" style="margin-top:0;">
              <button type="button" class="btn-primary" id="gqRetryPick">다시 골라 보기</button>
              <button type="button" class="btn-secondary" id="gqNext">${grammarSession.idx < total - 1 ? "다음 문제 →" : "결과 보기"}</button>
            </div>`}
      ` : retrying ? `<button type="button" class="btn-secondary" id="gqNext" style="width:100%;">${grammarSession.idx < total - 1 ? "그냥 다음 문제 →" : "그냥 결과 보기"}</button>` : ""}
    `;
  }

  function grammarWritingHtml() {
    const order = grammarWriteOrder();
    const total = order.length;
    const setInfo = grammarWrite.setInfo || { adaptive: false, weakTopics: [] };
    if (grammarWrite.done) {
      const items = order.map((qi) => grammarWriteItem(GRAMMAR_WRITING[qi]));
      const correct = items.filter((it) => it.isCorrect).length;
      const fixed = items.filter((it) => it.isCorrect && !it.firstTryCorrect).length;
      const wrong = items.filter((it) => !it.isCorrect);
      const pct = total ? Math.round((correct / total) * 100) : 0;
      const cheer = pct === 100 ? "완벽해! 시제 영작까지 다 잡았어." : pct >= 75 ? "아주 좋아! 틀린 문장만 다시 써 보자." : pct >= 50 ? "조금만 더! 이유를 읽고 다시 써 보자." : "괜찮아, 핵심 개념 다시 보고 한 번 더 해보자.";
      return `
        <div class="gq-result">
          ${grammarSetNoteHtml(setInfo)}
          <div class="gq-score">${correct}<span> / ${total}</span></div>
          <div class="gq-result-msg">${esc(cheer)}</div>
          ${fixed ? `<div class="gq-stats">처음에 틀려서 고친 문장 ${fixed}개</div>` : ""}
          ${wrong.length ? `<div class="gq-wrong-list">${wrong.map((it) => `<div class="gq-wrong-row"><span class="gq-wrong-topic">${esc(it.topic)}</span>${esc(it.prompt)} → <b class="g-text-ok">${esc(it.correctText)}</b></div>`).join("")}</div>` : ""}
          <div class="gq-actions">
            ${grammarAdaptiveButtonHtml("gwAdaptive", setInfo.adaptive ? "방금 틀린 시제와 최근 약점 위주로 새 8문장" : "자주 틀리는 시제 위주로 새 8문장")}
            <button type="button" class="btn-secondary" id="gwAll">${setInfo.adaptive ? "기본 8문항 다시 쓰기" : "전체 다시 쓰기"}</button>
            <button type="button" class="btn-secondary" id="gwViewHistory">이번 풀이 기록 보기</button>
          </div>
        </div>`;
    }
    const q = GRAMMAR_WRITING[order[grammarWrite.idx]];
    const log = grammarWriteLog(q.id);
    const last = log.length ? log[log.length - 1] : null;
    const showFeedback = log.length > 0 && !grammarWrite.editing;
    const inputVal = showFeedback ? "" : grammarWrite.draft;
    const nextLabel = grammarWrite.idx < total - 1 ? "다음 문제 →" : "결과 보기";
    return `
      ${grammarSetNoteHtml(setInfo)}
      <div class="gq-head">
        <span class="badge">${esc(q.topic)}</span>
        <span class="gq-progress">${grammarWrite.idx + 1} / ${total}</span>
      </div>
      <div class="gw-ko">${esc(q.ko)}</div>
      <div class="gq-q">${esc(q.en)} <span class="gw-hint">(${esc(q.hint)})</span></div>
      ${showFeedback ? `
        <div class="gq-feedback ${last.isCorrect ? "ok" : "ng"}">
          ${grammarChainHtml(log, { kind: "writing" })}
          <div class="gq-verdict">${last.isCorrect ? (log.length > 1 ? "⭕ 수정 후 정답! 👍" : "⭕ 정답!") : "❌ 아쉬워! 정답은 <b class=\"g-text-ok\">" + esc(q.answer) + "</b>"}</div>
          <div class="gq-why">${esc(last.why || q.why)}</div>
        </div>
        <div class="gq-actions" style="margin-top:0;">
          ${last.isCorrect
            ? `<button type="button" class="btn-primary" id="gwNext">${nextLabel}</button>`
            : `<button type="button" class="btn-primary" id="gwRetry">다시 써서 확인하기</button>
               <button type="button" class="btn-secondary" id="gwNext">${nextLabel}</button>`}
        </div>
      ` : `
        ${log.length ? `<div class="gw-prev">${grammarChainHtml(log, { kind: "writing" })}</div>` : ""}
        <input type="text" class="form-control gw-input" id="gwInput" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="영어로 써 보세요" value="${esc(inputVal)}">
        <button type="button" class="btn-primary" id="gwCheck" style="width:100%; margin-top:8px;">확인</button>
      `}
    `;
  }

  function grammarCardHtml() {
    if (grammarSession.view === "quiz" && !grammarSession.order) grammarStartQuiz(false);
    if (grammarSession.view === "writing" && !grammarWrite.order) grammarWriteRestart();
    const view = grammarSession.view;
    const body = view === "quiz" ? grammarQuizHtml() : view === "writing" ? grammarWritingHtml() : view === "history" ? grammarHistoryHtml() : grammarConceptHtml();
    return `
      <div class="card" id="grammarCard" style="margin-bottom:12px;">
        <div class="card-head">
          <h2 class="card-title">영어 문법 콕콕</h2>
          <span class="card-sub">쉽게 보고, 바로 풀어 보자</span>
        </div>
        <div class="pill-tabs g-tabs" style="margin-bottom:8px;">
          <button type="button" class="pill-tab ${view === "concept" ? "active" : ""}" data-gview="concept">핵심 개념</button>
          <button type="button" class="pill-tab ${view === "quiz" ? "active" : ""}" data-gview="quiz">퀴즈</button>
          <button type="button" class="pill-tab ${view === "writing" ? "active" : ""}" data-gview="writing">시제 영작</button>
          <button type="button" class="pill-tab ${view === "history" ? "active" : ""}" data-gview="history">풀이 기록</button>
        </div>
        ${grammarSummaryHtml()}
        <div id="grammarCoachBody">${body}</div>
      </div>`;
  }

  function bindGrammarEvents(wrap) {
    wrap.querySelectorAll("[data-gview]").forEach((b) => {
      b.onclick = () => { grammarSession.view = b.dataset.gview; renderReview(); };
    });

    // 객관식: 보기 선택 (오답이면 '다시 골라 보기'로 같은 문제를 수정 제출)
    wrap.querySelectorAll("[data-qopt]").forEach((b) => {
      b.onclick = () => {
        const qi = grammarSession.order[grammarSession.idx];
        const q = GRAMMAR_QUIZ[qi];
        const log = grammarQuizLog(qi);
        const blocked = log.length > 0 && (log[log.length - 1].isCorrect || !grammarSession.retrying[qi]);
        if (blocked) return;
        const oi = Number(b.dataset.qopt);
        log.push({ n: log.length + 1, index: oi, text: q.opts[oi], isCorrect: oi === q.a });
        grammarSession.picksLog[qi] = log;
        grammarSession.picks[qi] = oi;
        delete grammarSession.retrying[qi];
        renderReview();
      };
    });
    const retryPick = wrap.querySelector("#gqRetryPick");
    if (retryPick) retryPick.onclick = () => {
      const qi = grammarSession.order[grammarSession.idx];
      grammarSession.retrying[qi] = true;
      renderReview();
    };
    const next = wrap.querySelector("#gqNext");
    if (next) next.onclick = () => {
      if (grammarSession.idx < grammarSession.order.length - 1) grammarSession.idx += 1;
      else {
        grammarSession.done = true;
        saveGrammarStats();
        grammarSession.histOpenId = null;
        grammarSession.histFilter = "all";
      }
      renderReview();
      const card = document.getElementById("grammarCard");
      if (card && typeof card.scrollIntoView === "function") card.scrollIntoView({ block: "start" });
    };
    const onlyWrong = wrap.querySelector("#gqWrongOnly");
    if (onlyWrong) onlyWrong.onclick = () => { grammarStartQuiz(true); renderReview(); };
    const again = wrap.querySelector("#gqAll");
    if (again) again.onclick = () => { grammarStartQuiz(false); renderReview(); };
    const gqAdaptive = wrap.querySelector("#gqAdaptive");
    if (gqAdaptive) gqAdaptive.onclick = () => {
      grammarStartAdaptiveQuiz();
      renderReview();
      const card = document.getElementById("grammarCard");
      if (card && typeof card.scrollIntoView === "function") card.scrollIntoView({ block: "start" });
    };
    const quizHistory = wrap.querySelector("#gqViewHistory");
    if (quizHistory) quizHistory.onclick = () => { grammarSession.view = "history"; renderReview(); };

    // 시제 영작
    const gwInput = wrap.querySelector("#gwInput");
    if (gwInput) {
      gwInput.oninput = () => { grammarWrite.draft = gwInput.value; };
      gwInput.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); const c = document.getElementById("gwCheck"); if (c) c.click(); } };
    }
    const gwCheck = wrap.querySelector("#gwCheck");
    if (gwCheck) gwCheck.onclick = () => {
      const inp = wrap.querySelector("#gwInput");
      const raw = inp ? inp.value : grammarWrite.draft;
      if (!raw || !raw.trim()) { showToast("영어로 답을 써 주세요"); return; }
      const q = GRAMMAR_WRITING[grammarWriteOrder()[grammarWrite.idx]];
      const res = grammarGradeWriting(q, raw);
      const log = grammarWriteLog(q.id).slice();
      log.push({ n: log.length + 1, text: raw.trim().replace(/\s+/g, " "), isCorrect: !!res.correct, why: res.why || q.why });
      grammarWrite.attempts[q.id] = log;
      grammarWrite.draft = "";
      grammarWrite.editing = false;
      renderReview();
    };
    const gwRetry = wrap.querySelector("#gwRetry");
    if (gwRetry) gwRetry.onclick = () => {
      grammarWrite.editing = true;
      grammarWrite.draft = "";
      renderReview();
      const inp = document.getElementById("gwInput");
      if (inp && typeof inp.focus === "function") inp.focus();
    };
    const gwNext = wrap.querySelector("#gwNext");
    if (gwNext) gwNext.onclick = () => {
      if (grammarWrite.idx < grammarWriteOrder().length - 1) {
        grammarWrite.idx += 1;
        grammarWrite.draft = "";
        grammarWrite.editing = false;
      } else {
        grammarWrite.done = true;
        saveGrammarWriting();
        grammarSession.histOpenId = null;
        grammarSession.histFilter = "all";
      }
      renderReview();
      const card = document.getElementById("grammarCard");
      if (card && typeof card.scrollIntoView === "function") card.scrollIntoView({ block: "start" });
    };
    const gwAll = wrap.querySelector("#gwAll");
    if (gwAll) gwAll.onclick = () => { grammarWriteRestart(); renderReview(); };
    const gwAdaptive = wrap.querySelector("#gwAdaptive");
    if (gwAdaptive) gwAdaptive.onclick = () => {
      grammarWriteStartAdaptive();
      renderReview();
      const card = document.getElementById("grammarCard");
      if (card && typeof card.scrollIntoView === "function") card.scrollIntoView({ block: "start" });
    };
    const gwHist = wrap.querySelector("#gwViewHistory");
    if (gwHist) gwHist.onclick = () => { grammarSession.view = "history"; renderReview(); };

    // 풀이 기록: 회차 접기/펼치기 · 전체/틀린 것만 필터
    wrap.querySelectorAll("[data-ghist]").forEach((b) => {
      b.onclick = () => {
        const list = loadGrammarHistory();
        const id = b.dataset.ghist;
        const current = grammarSession.histOpenId === null ? (list[0] ? list[0].id : "") : grammarSession.histOpenId;
        grammarSession.histOpenId = current === id ? "" : id;
        renderReview();
      };
    });
    wrap.querySelectorAll("[data-ghfilter]").forEach((b) => {
      b.onclick = () => {
        grammarSession.histFilter = b.dataset.ghfilter === "wrong" ? "wrong" : "all";
        renderReview();
      };
    });
  }

  function reviewTitle(r) {
    const first = String(r.desc || "").split("\n").map((s) => s.trim()).find(Boolean);
    return first || "복습 필요";
  }

  function openReviewDetail(id) {
    const r = lsGet("msp_reviews", []).find((x) => x.id === id);
    if (!r) return;
    const lines = String(r.desc || "").split("\n");
    const memo = lines.slice(1).join("\n").trim() || String(r.desc || "").trim();
    openModal(reviewTitle(r), `
      <div class="flex-wrap" style="margin-bottom:10px;">
        <span class="badge"><span class="subj-dot ${dotCls(r.subject)}" style="display:inline-block;margin-right:5px;"></span>${esc(r.subject)}</span>
        ${r.book || r.page ? `<span class="badge badge-gray">${esc(r.book)}${r.page ? ` ${esc(r.page)}` : ""}</span>` : ""}
        <span class="badge ${r.status === "이해 완료" ? "badge-mint" : "badge-warn"}">${esc(r.status)}</span>
      </div>
      ${memo ? `<div class="review-memo">${esc(memo)}</div>` : ""}
      ${r.photoData ? `<img src="${esc(r.photoData)}" class="thumb-img" alt="문제 사진">` : ""}
      <div class="flex-wrap" style="justify-content:space-between; margin-top:14px;">
        <button type="button" class="mini-btn pink" id="rdToggle">${r.status === "이해 완료" ? "이해 필요로 되돌리기" : "이해 완료로 표시"}</button>
        <button type="button" class="mini-btn danger" id="rdDel">삭제</button>
      </div>
    `, (body) => {
      body.querySelector("#rdToggle").onclick = () => {
        const all = lsGet("msp_reviews", []);
        const t = all.find((x) => x.id === r.id);
        if (t) { t.status = t.status === "이해 완료" ? "이해 필요" : "이해 완료"; safeSave("msp_reviews", all, true); closeModal(); renderReview(); }
      };
      body.querySelector("#rdDel").onclick = () => showConfirmModal("삭제할까요?", () => {
        safeSave("msp_reviews", lsGet("msp_reviews", []).filter((x) => x.id !== r.id));
        renderReview();
      });
    });
  }

  function renderReview() {
    const wrap = document.getElementById("reviewContent");
    const reviews = lsGet("msp_reviews", []);
    const filtered = reviews.filter((r) => state.reviewFilterStatus === "전체" || r.status === state.reviewFilterStatus);

    wrap.innerHTML = `
      ${grammarCardHtml()}
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">복습 노트</h2>
          <button type="button" class="mini-btn pink" id="btnAddRev">+ 복습 등록</button>
        </div>
        <div class="pill-tabs" style="margin-bottom:8px;">
          ${["전체", "이해 필요", "복습 중", "이해 완료"].map((st) => `<button type="button" class="pill-tab ${state.reviewFilterStatus === st ? "active" : ""}" data-rst="${st}">${st}</button>`).join("")}
        </div>
        ${filtered.length === 0 ? `<div class="empty-state">등록된 복습 노트가 없어요.</div>` : filtered.map((r) => `
          <div class="diary-row ${r.status === "이해 완료" ? "done" : ""}">
            <button type="button" class="check-btn" data-rcomp="${esc(r.id)}">${r.status === "이해 완료" ? "✓" : ""}</button>
            <span class="subj-dot ${dotCls(r.subject)}"></span>
            <div class="diary-main review-main" data-rdetail="${esc(r.id)}">
              <div class="diary-title">${esc(reviewTitle(r))}</div>
              <div class="diary-sub">${esc(r.subject)}${r.book ? ` · ${esc(r.book)}` : ""}${r.page ? ` ${esc(r.page)}` : ""} · ${esc(r.status)}</div>
              ${r.photoData ? `<img src="${r.photoData}" class="thumb-img" alt="문제 사진">` : ""}
            </div>
            <button type="button" class="mini-btn danger" data-rdel="${esc(r.id)}">삭제</button>
          </div>
        `).join("")}
      </div>`;

    wrap.querySelector("#btnAddRev").onclick = () => openDifficultModal({});
    wrap.querySelectorAll("[data-rst]").forEach((b) => { b.onclick = () => { state.reviewFilterStatus = b.dataset.rst; renderReview(); }; });
    wrap.querySelectorAll("[data-rdetail]").forEach((el) => { el.onclick = () => openReviewDetail(el.dataset.rdetail); });
    bindGrammarEvents(wrap);
    wrap.querySelectorAll("[data-rcomp]").forEach((b) => {
      b.onclick = () => {
        const all = lsGet("msp_reviews", []);
        const r = all.find((x) => x.id === b.dataset.rcomp);
        if (r) { r.status = r.status === "이해 완료" ? "이해 필요" : "이해 완료"; safeSave("msp_reviews", all, true); renderReview(); }
      };
    });
    wrap.querySelectorAll("[data-rdel]").forEach((b) => {
      b.onclick = () => showConfirmModal("삭제할까요?", () => {
        safeSave("msp_reviews", lsGet("msp_reviews", []).filter((x) => x.id !== b.dataset.rdel));
        renderReview();
      });
    });
  }

  // ---------- ⚙ 설정 ----------
  function renderSettings() {
    const wrap = document.getElementById("settingsContent");
    const mode = lsGet("msp_mode", "student");
    const activeTerm = lsGet("msp_term", "semester");
    const editTerm = state.settingsTerm || activeTerm;
    const vac = lsGet("msp_vacation", { start: "", end: "" });
    const acads = lsGet("msp_academies", []).filter((a) => a.term === editTerm);
    const letter = lsGet("msp_mom_letter", { text: "", date: "", read: false });

    wrap.innerHTML = `
      <div class="col-stack">
        <div class="card">
          <div class="card-head">
            <h2 class="card-title">모드 · 엄마의 한마디</h2>
            <button type="button" class="mini-btn pink" id="btnModeSet">${mode === "guardian" ? "학생 모드로" : "보호자 모드로"}</button>
          </div>
          ${mode === "guardian" ? `
            <div class="flex-between" style="margin-bottom:6px;">
              <span class="card-sub">홈 화면 편지 작성</span>
              ${letter.text ? `<span class="badge ${letter.read ? "badge-mint" : "badge-warn"}">${letter.read ? "읽음" : "안 읽음"}</span>` : ""}
            </div>
            <textarea class="form-control" id="setMomIn" placeholder="예: 오늘도 우리 딸 응원해♡">${esc(letter.text || "")}</textarea>
            <div class="flex-between" style="gap:8px; margin-top:8px;">
              ${letter.text ? `<button type="button" class="btn-secondary" id="btnMomDel">삭제</button>` : ""}
              <button type="button" class="btn-primary" style="flex:1;" id="btnMomSave">저장하기</button>
            </div>
          ` : `<div class="card-sub">보호자 모드에서 '엄마의 한마디'를 작성할 수 있어요.</div>`}
        </div>

        <div class="card">
          <div class="card-head">
            <h2 class="card-title">학원 시간표 · 방학</h2>
            <button type="button" class="mini-btn pink" id="btnApplyTerm">적용: ${activeTerm === "vacation" ? "방학" : "학기 중"}</button>
          </div>
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${editTerm === "semester" ? "active" : ""}" data-eterm="semester">학기 중</button>
            <button type="button" class="pill-tab ${editTerm === "vacation" ? "active" : ""}" data-eterm="vacation">방학</button>
          </div>
          <div class="form-row">
            <div class="form-group"><label class="form-label">방학 시작</label><input type="date" class="form-control" id="vacStart" value="${esc(vac.start || "")}"></div>
            <div class="form-group"><label class="form-label">방학 종료</label><input type="date" class="form-control" id="vacEnd" value="${esc(vac.end || "")}"></div>
          </div>
          <button type="button" class="btn-secondary" style="width:100%; margin-bottom:10px;" id="btnSaveVac">방학 기간 저장</button>
          <div class="flex-between" style="margin-bottom:6px;">
            <strong style="font-size:13px;">${editTerm === "vacation" ? "방학" : "학기 중"} 학원 목록</strong>
            <button type="button" class="mini-btn pink" id="btnAddAcad">+ 학원 추가</button>
          </div>
          ${acads.map((a) => `
            <div class="simple-row">
              <div><strong>${esc(a.name)}</strong><div class="card-sub">${(a.days || []).map((d) => { const dt = getTimeForDay(a, d); return `${WEEKDAYS[d]}(${dt.startTime}~${dt.endTime})`; }).join(" · ")}</div></div>
              <div class="flex-wrap"><button type="button" class="mini-btn" data-eacad="${esc(a.id)}">수정</button><button type="button" class="mini-btn danger" data-dacad="${esc(a.id)}">삭제</button></div>
            </div>
          `).join("")}
        </div>

        <div class="card">
          <h2 class="card-title" style="margin-bottom:8px;">데이터 백업 · 복원</h2>
          <div class="flex-between" style="gap:8px;">
            <button type="button" class="btn-secondary" style="flex:1;" id="btnExp">백업 저장</button>
            <label class="btn-secondary" style="flex:1; text-align:center; cursor:pointer;">백업 불러오기<input type="file" accept="application/json" id="inpImp" style="display:none;"></label>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <h2 class="card-title">잠금 · 실시간 동기화</h2>
            <button type="button" class="mini-btn" id="btnSyncNow">지금 동기화</button>
          </div>
          <div class="card-sub" id="syncStatusText">실시간 동기화 준비 중…</div>
          <button type="button" class="btn-secondary" style="width:100%; margin-top:10px;" id="btnLockApp">🔒 잠그기</button>
        </div>
      </div>`;

    wrap.querySelector("#btnModeSet").onclick = toggleMode;
    if (mode === "guardian") {
      wrap.querySelector("#btnMomSave").onclick = () => {
        const text = wrap.querySelector("#setMomIn").value.trim();
        if (!text) return;
        if (safeSave("msp_mom_letter", { text, date: TODAY_KEY, read: false })) {
          // 방금 쓴 메시지는 엄마 화면에서는 바로 띄우지 않는다 (다시 열 때 크게 표시)
          momPopupState.dismissedKey = momLetterKey(lsGet("msp_mom_letter", { text: "", date: "", read: false }));
          renderSettings();
        }
      };
      const del = wrap.querySelector("#btnMomDel");
      if (del) del.onclick = () => { if (safeSave("msp_mom_letter", { text: "", date: "", read: false })) { momPopupState.dismissedKey = ""; renderSettings(); } };
    }
    wrap.querySelector("#btnApplyTerm").onclick = () => { safeSave("msp_term", activeTerm === "vacation" ? "semester" : "vacation"); renderAll(); };
    wrap.querySelectorAll("[data-eterm]").forEach((b) => {
      b.onclick = () => { state.settingsTerm = b.dataset.eterm; sessionStorage.setItem("msp_settings_term", state.settingsTerm); renderSettings(); };
    });
    wrap.querySelector("#btnSaveVac").onclick = () => safeSave("msp_vacation", { start: wrap.querySelector("#vacStart").value, end: wrap.querySelector("#vacEnd").value });
    wrap.querySelector("#btnAddAcad").onclick = () => openAcadEditModal(null, editTerm);
    wrap.querySelectorAll("[data-eacad]").forEach((b) => { b.onclick = () => openAcadEditModal(lsGet("msp_academies", []).find((a) => a.id === b.dataset.eacad), editTerm); });
    wrap.querySelectorAll("[data-dacad]").forEach((b) => {
      b.onclick = () => showConfirmModal("삭제할까요?", () => { safeSave("msp_academies", lsGet("msp_academies", []).filter((a) => a.id !== b.dataset.dacad)); renderSettings(); });
    });
    wrap.querySelector("#btnExp").onclick = () => {
      const dump = {};
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith("msp_")) dump[k] = localStorage.getItem(k); }
      const url = URL.createObjectURL(new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" }));
      const a = document.createElement("a"); a.href = url; a.download = `my-study-planner-${TODAY_KEY}.json`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    };
    wrap.querySelector("#inpImp").onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = (ev) => {
        try {
          const data = JSON.parse(ev.target.result);
          Object.keys(data).forEach((k) => { if (k.startsWith("msp_")) localStorage.setItem(k, data[k]); });
          showToast("저장되었습니다"); renderAll();
        } catch (err) { showToast("백업 파일을 읽을 수 없어요."); }
      };
      r.readAsText(f);
    };

    wrap.querySelector("#btnLockApp").onclick = () => {
      if (window.MSP_SYNC && typeof window.MSP_SYNC.lock === "function") window.MSP_SYNC.lock();
      else { localStorage.removeItem("mspweb_unlocked"); location.reload(); }
    };
    wrap.querySelector("#btnSyncNow").onclick = () => {
      if (window.MSP_SYNC && typeof window.MSP_SYNC.syncNow === "function") window.MSP_SYNC.syncNow(true);
    };
    if (window.MSP_SYNC && typeof window.MSP_SYNC.updateStatusUI === "function") window.MSP_SYNC.updateStatusUI();
  }

  function openAcadEditModal(existing, term) {
    const days = existing ? (existing.days || []) : [1, 3, 5];
    const dayTimes = existing && existing.dayTimes ? { ...existing.dayTimes } : {};
    function buildRows(sel) {
      return sel.map((d) => {
        const dt = dayTimes[d] || { startTime: existing ? (existing.startTime || "16:00") : "16:00", endTime: existing ? (existing.endTime || "18:00") : "18:00", departTime: existing ? (existing.departTime || "") : "", returnTime: existing ? (existing.returnTime || "") : "" };
        return `
          <div class="card-soft" style="margin-bottom:6px;" data-dt-day="${d}">
            <div style="font-weight:700; font-size:12.5px; color:var(--pink-deep); margin-bottom:4px;">${WEEKDAYS[d]}요일</div>
            <div class="form-row">
              <div class="form-group"><label class="form-label">시작</label><input type="time" class="form-control dt-start" value="${esc(dt.startTime)}"></div>
              <div class="form-group"><label class="form-label">종료</label><input type="time" class="form-control dt-end" value="${esc(dt.endTime)}"></div>
            </div>
            <div class="form-row">
              <div class="form-group"><label class="form-label">출발</label><input type="time" class="form-control dt-dep" value="${esc(dt.departTime)}"></div>
              <div class="form-group"><label class="form-label">귀가</label><input type="time" class="form-control dt-ret" value="${esc(dt.returnTime)}"></div>
            </div>
          </div>`;
      }).join("");
    }
    openModal(existing ? "학원 수정" : "학원 추가", `
      <div class="form-group"><label class="form-label">학원명</label><input type="text" class="form-control" id="acName" value="${esc(existing ? existing.name : "")}"></div>
      <div class="form-group"><label class="form-label">요일</label><div class="flex-wrap">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label class="badge" style="cursor:pointer;"><input type="checkbox" class="ac-chk" value="${d}" ${days.includes(d) ? "checked" : ""}> ${WEEKDAYS[d]}</label>`).join("")}</div></div>
      <div id="dtWrap">${buildRows(days)}</div>
      <button type="button" class="btn-primary" style="width:100%;" id="acSave">저장하기</button>
    `, (body) => {
      body.querySelectorAll(".ac-chk").forEach((c) => {
        c.onchange = () => {
          body.querySelectorAll("[data-dt-day]").forEach((row) => {
            dayTimes[Number(row.dataset.dtDay)] = { startTime: row.querySelector(".dt-start").value, endTime: row.querySelector(".dt-end").value, departTime: row.querySelector(".dt-dep").value, returnTime: row.querySelector(".dt-ret").value };
          });
          body.querySelector("#dtWrap").innerHTML = buildRows(Array.from(body.querySelectorAll(".ac-chk:checked")).map((x) => Number(x.value)));
        };
      });
      body.querySelector("#acSave").onclick = () => {
        const name = body.querySelector("#acName").value.trim();
        if (!name) return;
        const picked = Array.from(body.querySelectorAll(".ac-chk:checked")).map((x) => Number(x.value));
        const finalDT = {};
        body.querySelectorAll("[data-dt-day]").forEach((row) => {
          finalDT[Number(row.dataset.dtDay)] = { startTime: row.querySelector(".dt-start").value, endTime: row.querySelector(".dt-end").value, departTime: row.querySelector(".dt-dep").value, returnTime: row.querySelector(".dt-ret").value };
        });
        const f = picked.length && finalDT[picked[0]] ? finalDT[picked[0]] : { startTime: "", endTime: "", departTime: "", returnTime: "" };
        const all = lsGet("msp_academies", []);
        const item = { ...(existing || {}), id: existing ? existing.id : uid("acad"), name, days: picked, dayTimes: finalDT, ...f, repeat: true, term: existing ? existing.term : term, exceptions: existing ? (existing.exceptions || {}) : {} };
        if (existing) { const i = all.findIndex((x) => x.id === existing.id); if (i !== -1) all[i] = item; }
        else all.push(item);
        if (safeSave("msp_academies", all)) { closeModal(); renderHeader(); renderSettings(); }
      };
    });
  }

  function toggleMode() {
    const next = lsGet("msp_mode", "student") === "student" ? "guardian" : "student";
    safeSave("msp_mode", next, true);
    renderAll();
    showToast(next === "guardian" ? "보호자 모드" : "학생 모드");
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    sessionStorage.setItem("msp_active_tab", tabName);
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    document.getElementById("tab-" + tabName).classList.add("active");
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
    renderHeader();
    if (tabName === "today") renderToday();
    else if (tabName === "planner") renderPlanner();
    else if (tabName === "books") renderBooks();
    else if (tabName === "review") renderReview();
    else if (tabName === "settings") renderSettings();
  }

  function renderAll() {
    renderHeader();
    switchTab(state.activeTab);
    maybeShowMomPopup();
  }

  function bindGlobalEvents() {
    document.getElementById("modalCloseBtn").onclick = closeModal;
    document.getElementById("modalBackdrop").onclick = (e) => { if (e.target === e.currentTarget) closeModal(); };
    document.getElementById("headerModeBtn").onclick = toggleMode;
    document.getElementById("headerTermBtn").onclick = () => {
      safeSave("msp_term", lsGet("msp_term", "semester") === "vacation" ? "semester" : "vacation", true);
      renderAll();
    };
    document.getElementById("headerSettingsBtn").onclick = () => switchTab("settings");
    document.getElementById("btnAddTodayTask").onclick = openAddTodayTaskModal;
    document.getElementById("btnToggleDoneList").onclick = () => { state.doneCollapsed = !state.doneCollapsed; renderToday(); };
    document.getElementById("momLetterReadBtn").onclick = () => {
      const l = lsGet("msp_mom_letter", { text: "", date: "", read: false });
      if (!l.text) return;
      l.read = true;
      safeSave("msp_mom_letter", l, true);
      renderToday();
      showToast("엄마의 한마디를 확인했어요 ♡");
    };
    document.getElementById("momLetterOpenBtn").onclick = () => maybeShowMomPopup(true);
    document.getElementById("momPopupOk").onclick = () => momPopupClose(true);
    document.getElementById("momPopupClose").onclick = () => momPopupClose(true);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) maybeShowMomPopup(); });
    document.querySelectorAll(".nav-btn").forEach((b) => { b.onclick = () => switchTab(b.dataset.tab); });
    document.getElementById("tab-today").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (btn) handleTaskAction(btn.dataset.action, btn.dataset.id);
    });
    document.querySelectorAll("#plannerSubTabs .pill-tab").forEach((b) => {
      b.onclick = () => { state.plannerView = b.dataset.pview; sessionStorage.setItem("msp_planner_view", state.plannerView); renderPlanner(); };
    });
    document.querySelectorAll("#bookSubTabs .pill-tab").forEach((b) => {
      b.onclick = () => { state.bookView = b.dataset.bookview; sessionStorage.setItem("msp_book_view", state.bookView); renderBooks(); };
    });
  }

  window.MSP = {
    renderAll: renderAll,
    switchTab: switchTab,
    showToast: showToast,
    maybeShowMomPopup: maybeShowMomPopup
  };

  // 검증 스크립트용 (화면에는 보이지 않음)
  window.MSP_GRAMMAR = {
    quiz: GRAMMAR_QUIZ,
    writing: GRAMMAR_WRITING,
    baseQuizCount: GRAMMAR_QUIZ_BASE_COUNT,
    baseWritingCount: GRAMMAR_WRITING_BASE_COUNT,
    normalize: grammarNormalize,
    gradeWriting: grammarGradeWriting,
    buildAdaptive: grammarBuildAdaptive,
    weakTopics: grammarWeakTopics,
    canonTopic: grammarCanonTopic
  };

  seedIfNeeded();
  bindGlobalEvents();
  renderAll();
})();
