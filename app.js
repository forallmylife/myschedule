const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwRzpz-wZthIFfK73HPBqzdeEgxRn9KZPlvN4rnzkzAS7lcbuFGoc5Vll9i99-R3TMl/exec";
const MY_DATA_KEY = "myschedule_personal_v13";
const ROOMS_INDEX_KEY = "myschedule_rooms_index_v13";
const DEFAULT_COUPLE_ROOM = "couple-main";

const KR_HOLIDAYS = {
  "2026-01-01": "신정", "2026-02-16": "설연휴", "2026-02-17": "설날", "2026-02-18": "설연휴",
  "2026-03-01": "삼일절", "2026-03-02": "대체", "2026-05-05": "어린이", "2026-05-24": "부처님",
  "2026-05-25": "대체", "2026-06-03": "선거일", "2026-06-06": "현충일", "2026-08-15": "광복절",
  "2026-08-17": "대체", "2026-09-24": "추석연휴", "2026-09-25": "추석", "2026-09-26": "추석연휴",
  "2026-10-03": "개천절", "2026-10-05": "대체", "2026-10-09": "한글날", "2026-12-25": "성탄절",
  "2027-01-01": "신정", "2027-02-06": "설연휴", "2027-02-07": "설날", "2027-02-08": "설연휴",
  "2027-02-09": "대체", "2027-03-01": "삼일절", "2027-05-05": "어린이", "2027-05-13": "부처님",
  "2027-06-06": "현충일", "2027-08-15": "광복절", "2027-08-16": "대체", "2027-09-14": "추석연휴",
  "2027-09-15": "추석", "2027-09-16": "추석연휴", "2027-10-03": "개천절", "2027-10-04": "대체",
  "2027-10-09": "한글날", "2027-10-11": "대체", "2027-12-25": "성탄절", "2027-12-27": "대체"
};

const DEFAULT_SHIFTS_JH = {
  "2026-12-01": "D", "2026-12-02": "off", "2026-12-03": "D", "2026-12-04": "N",
  "2026-12-05": "N", "2026-12-06": "N", "2026-12-07": "off", "2026-12-08": "off",
  "2026-12-09": "off", "2026-12-10": "D", "2026-12-11": "D", "2026-12-12": "off",
  "2026-12-19": "off", "2026-12-20": "off", "2026-12-24": "off", "2026-12-27": "off"
};

const THEMES = {
  pink: { bg: "#FCE7F3", text: "#BE185D", mutual: "rgba(244, 114, 182, 0.16)" },
  mint: { bg: "#D1FAE5", text: "#047857", mutual: "rgba(16, 185, 129, 0.16)" },
  sky:  { bg: "#E0F2FE", text: "#0369A1", mutual: "rgba(56, 189, 248, 0.18)" }
};

const FLEX_CYCLE = ["D", "E", "N", "off"];
const OFF_SET = new Set(["비", "휴", "off", "연차", "휴가", "휴무", "가능"]);
const WEEK_NAMES = ["일", "월", "화", "수", "목", "금", "토"];

function pad2(n) { return String(n).padStart(2, "0"); }
function fmtDate(y, m, d) { return `${y}-${pad2(m)}-${pad2(d)}`; }
function getTodayParts() {
  const now = new Date();
  return {
    year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(),
    str: fmtDate(now.getFullYear(), now.getMonth() + 1, now.getDate())
  };
}
function getInitialRoomFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return (params.get("room") || "").trim().replace(/[^a-zA-Z0-9_-]/g, "");
}
function genRoomCode() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}
function buildRoomShareUrl(roomId) {
  const u = new URL(window.location.href);
  u.searchParams.set("room", roomId);
  return u.toString();
}

let todayCache = getTodayParts();

let personal = {
  name: "박재진",
  workMode: "fixed",       // "fixed" | "flexible" (변동근무)
  fixedType: "dangbibi",   // "dangbibi" | "9to6"
  team: "team3",           // "team1" | "team2" | "team3"
  manualShifts: {},        // 호환용 활성 근무 맵
  flexibleShifts: {},      // 변동근무 전용 수동 입력 맵
  fixedOverrides: {},      // 고정근무 전용 수동 덮어쓰기(휴가 등) 맵
  prevShifts: {},          // 길게 누르기 토글 복구용 이전 근무 저장
  events: [],              // 첫 번째 탭 개인 일정 메모
  sharePersonalMemo: "0",  // 기본값: 적용안함 ("0")
  offTheme: "pink",
  showMutual: "1",
  inviteCode: "",
  receivedInvites: [],
  customUrl: ""
};

let ui = {
  mainTab: "my",
  activeRoomId: null,
  year: todayCache.year,
  month: todayCache.month,
  selectedDate: todayCache.str,
  touchMode: false,
  editorOpen: false,
  newRoomColor: "pink",
  editingRoomId: null,
  editingRoomColor: "pink",
  invitingRoomId: null,
  pendingJoinRoom: null,
  onboardingMode: "fixed"
};

let roomData = {
  roomId: DEFAULT_COUPLE_ROOM,
  roomTitle: "정현·박재진",
  roomColor: "pink",
  members: ["정현", "박재진"],
  memberShifts: {},
  memberProfiles: {},
  events: []
};

let dirty = {
  personalShifts: {},
  personalEventsAdded: {},
  personalEventsDeleted: {},
  personalConfig: false,
  roomShifts: {},
  roomEventsAdded: {},
  roomEventsDeleted: {},
  roomConfig: false
};
let isSaving = false;

function storageKeyForRoom(roomId) { return `myschedule_shared_room_v13_${roomId}`; }

function loadRoomsIndex() {
  try {
    const raw = localStorage.getItem(ROOMS_INDEX_KEY);
    if (raw) return JSON.parse(raw);
    const initial = [{ id: DEFAULT_COUPLE_ROOM, title: "정현·박재진", members: ["정현", "박재진"], color: "pink" }];
    localStorage.setItem(ROOMS_INDEX_KEY, JSON.stringify(initial));
    return initial;
  } catch (e) {
    return [{ id: DEFAULT_COUPLE_ROOM, title: "정현·박재진", members: ["정현", "박재진"], color: "pink" }];
  }
}

function saveRoomsIndex(list) {
  localStorage.setItem(ROOMS_INDEX_KEY, JSON.stringify(list.slice(0, 30)));
}

function upsertRoomIndex(entry) {
  const existing = loadRoomsIndex().find((r) => r.id === entry.id);
  const merged = {
    color: (existing && existing.color) || "pink",
    ...existing,
    ...entry
  };
  const list = loadRoomsIndex().filter((r) => r.id !== entry.id);
  list.unshift(merged);
  saveRoomsIndex(list);
}

function removeRoomFromIndex(roomId) {
  const list = loadRoomsIndex().filter((r) => r.id !== roomId);
  saveRoomsIndex(list);
  localStorage.removeItem(storageKeyForRoom(roomId));
}

function savePersonalLocal() {
  localStorage.setItem(MY_DATA_KEY, JSON.stringify(personal));
}

function loadPersonalLocal() {
  try {
    const raw = localStorage.getItem(MY_DATA_KEY);
    if (raw) personal = { ...personal, ...JSON.parse(raw) };
  } catch (e) {}
  if (!personal.prevShifts) personal.prevShifts = {};
  if (!personal.flexibleShifts) personal.flexibleShifts = {};
  if (!personal.fixedOverrides) personal.fixedOverrides = {};
  // 기존 manualShifts 데이터 마이그레이션
  if (personal.manualShifts && Object.keys(personal.manualShifts).length > 0) {
    Object.entries(personal.manualShifts).forEach(([ds, val]) => {
      if (!val) return;
      if (FLEX_CYCLE.includes(val) && !personal.flexibleShifts[ds]) {
        personal.flexibleShifts[ds] = val;
      } else if (!FLEX_CYCLE.includes(val) && !personal.fixedOverrides[ds]) {
        personal.fixedOverrides[ds] = val;
      }
    });
  }
  ui.touchMode = (personal.workMode === "flexible");
}

function saveRoomLocal() {
  if (!ui.activeRoomId) return;
  localStorage.setItem(storageKeyForRoom(ui.activeRoomId), JSON.stringify(roomData));
  upsertRoomIndex({
    id: roomData.roomId,
    title: roomData.roomTitle,
    members: roomData.members,
    color: roomData.roomColor || "pink"
  });
}

function loadRoomLocal(roomId) {
  const idxEntry = loadRoomsIndex().find((r) => r.id === roomId);
  roomData = {
    roomId,
    roomTitle: idxEntry ? idxEntry.title : `공유 방 (${roomId})`,
    roomColor: (idxEntry && idxEntry.color) || "pink",
    members: idxEntry ? [...idxEntry.members] : [personal.name, "정현"],
    memberShifts: roomId === DEFAULT_COUPLE_ROOM ? { "정현": { ...DEFAULT_SHIFTS_JH } } : {},
    memberProfiles: {},
    events: []
  };
  try {
    const raw = localStorage.getItem(storageKeyForRoom(roomId));
    if (raw) {
      const saved = JSON.parse(raw);
      roomData = { ...roomData, ...saved };
    }
  } catch (e) {}
  if (personal.name && roomData.members.includes(personal.name)) {
    roomData.memberProfiles[personal.name] = {
      workMode: personal.workMode,
      fixedType: personal.fixedType,
      team: personal.team
    };
  }
}

// '저장' 버튼을 누를 때만 호출되어 내 확정 근무표를 모든 공유방 로컬 데이터에 동기화
function propagatePersonalToAllRooms() {
  if (!personal.name) return;
  const rooms = loadRoomsIndex();
  rooms.forEach((r) => {
    try {
      const raw = localStorage.getItem(storageKeyForRoom(r.id));
      let rd = raw
        ? JSON.parse(raw)
        : {
            roomId: r.id,
            roomTitle: r.title,
            roomColor: r.color || "pink",
            members: r.members || [personal.name],
            memberShifts: r.id === DEFAULT_COUPLE_ROOM ? { "정현": { ...DEFAULT_SHIFTS_JH } } : {},
            memberProfiles: {},
            events: []
          };
      if (!rd.memberShifts) rd.memberShifts = {};
      if (!rd.memberProfiles) rd.memberProfiles = {};
      if (Array.isArray(rd.members) && rd.members.includes(personal.name)) {
        rd.memberShifts[personal.name] = getEffectiveShiftsMap();
        rd.memberProfiles[personal.name] = {
          workMode: personal.workMode,
          fixedType: personal.fixedType,
          team: personal.team
        };
        if (personal.sharePersonalMemo === "1") {
          if (!Array.isArray(rd.events)) rd.events = [];
          const existingIds = new Set(rd.events.map((e) => e.id));
          personal.events.forEach((ev) => {
            if (!existingIds.has(ev.id)) {
              rd.events.push({ ...ev, fromPersonal: true });
            }
          });
          const deletedIds = Object.keys(dirty.personalEventsDeleted || {});
          if (deletedIds.length) {
            const delSet = new Set(deletedIds);
            rd.events = rd.events.filter((e) => !(e.fromPersonal && delSet.has(e.id)));
          }
        }
        localStorage.setItem(storageKeyForRoom(r.id), JSON.stringify(rd));
        if (ui.activeRoomId === r.id) {
          roomData = rd;
        }
      }
    } catch (e) {}
  });
}

function isDirty() {
  return (
    Object.keys(dirty.personalShifts).length > 0 ||
    Object.keys(dirty.personalEventsAdded).length > 0 ||
    Object.keys(dirty.personalEventsDeleted).length > 0 ||
    dirty.personalConfig ||
    Object.keys(dirty.roomShifts).length > 0 ||
    Object.keys(dirty.roomEventsAdded).length > 0 ||
    Object.keys(dirty.roomEventsDeleted).length > 0 ||
    dirty.roomConfig
  );
}

function clearDirty() {
  dirty = {
    personalShifts: {}, personalEventsAdded: {}, personalEventsDeleted: {}, personalConfig: false,
    roomShifts: {}, roomEventsAdded: {}, roomEventsDeleted: {}, roomConfig: false
  };
}

function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function setupAppIcon() {
  try {
    const c = document.createElement("canvas");
    c.width = 180; c.height = 180;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#F472B6";
    ctx.beginPath();
    ctx.roundRect(0, 0, 180, 180, 40);
    ctx.fill();

    // Calendar body
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(34, 46, 112, 98, 16);
    ctx.fill();

    // Calendar top band
    ctx.fillStyle = "#DB2777";
    ctx.beginPath();
    ctx.roundRect(34, 46, 112, 28, [16, 16, 0, 0]);
    ctx.fill();

    // Rings
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(58, 30, 12, 26, 6);
    ctx.roundRect(110, 30, 12, 26, 6);
    ctx.fill();

    // Mini grid dots
    const cols = [58, 90, 122];
    const rows = [98, 122];
    rows.forEach((ry, ri) => {
      cols.forEach((cx, ci) => {
        ctx.fillStyle = (ri === 0 && ci === 2) ? "#EC4899" : "#94A3B8";
        ctx.beginPath();
        ctx.arc(cx, ry, 6.5, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    const pngUrl = c.toDataURL("image/png");
    const fav = document.getElementById("favicon-link");
    const appIcon = document.getElementById("apple-icon-link");
    if (fav) fav.href = pngUrl;
    if (appIcon) appIcon.href = pngUrl;
  } catch (e) {}
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
}

function getBaseScriptUrl() {
  return (SCRIPT_URL || personal.customUrl || "").trim();
}

function setSaveBtn(mode, text) {
  const btn = document.getElementById("save-sync-btn");
  if (!btn) return;
  btn.className = "save-btn " + (mode || "");
  btn.textContent = text;
}

function updateSaveBtn() {
  if (isSaving) return;
  if (isDirty()) setSaveBtn("dirty", "저장");
  else if (getBaseScriptUrl()) setSaveBtn("ok", "저장됨 ✓");
  else setSaveBtn("", "로컬");
}

function applyTheme() {
  const t = THEMES[personal.offTheme] || THEMES.pink;
  document.documentElement.style.setProperty("--off-bg", t.bg);
  document.documentElement.style.setProperty("--off-text", t.text);
  document.documentElement.style.setProperty("--mutual-bg", t.mutual);
}

function calcFixedShift(fixedType, team, dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (fixedType === "9to6") {
    const dow = new Date(y, m - 1, d).getDay();
    if (dow === 0 || dow === 6 || KR_HOLIDAYS[dateStr]) return "휴무";
    return "9-6";
  }
  const targetUtc = Date.UTC(y, m - 1, d);
  let anchorUtc = Date.UTC(2026, 11, 30);
  if (team === "team1") anchorUtc = Date.UTC(2026, 11, 31);
  if (team === "team2") anchorUtc = Date.UTC(2027, 0, 1);
  const diffDays = Math.round((targetUtc - anchorUtc) / 86400000);
  const idx = ((diffDays % 3) + 3) % 3;
  return ["당", "비", "비"][idx];
}

function getEffectiveShiftsMap() {
  if (personal.workMode === "flexible") {
    return { ...(personal.flexibleShifts || {}) };
  }
  const out = {};
  const baseDate = new Date(ui.year, ui.month - 4, 1);
  for (let i = 0; i < 550; i++) {
    const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + i);
    const ds = fmtDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    out[ds] = (personal.fixedOverrides && personal.fixedOverrides[ds])
      || calcFixedShift(personal.fixedType, personal.team, ds);
  }
  if (personal.fixedOverrides) {
    Object.entries(personal.fixedOverrides).forEach(([ds, val]) => {
      if (val) out[ds] = val;
    });
  }
  return out;
}

function getMyShiftForDate(dateStr) {
  if (personal.workMode === "flexible") {
    return (personal.flexibleShifts && personal.flexibleShifts[dateStr]) || "";
  }
  const ov = personal.fixedOverrides && personal.fixedOverrides[dateStr];
  if (ov) return ov;
  return calcFixedShift(personal.fixedType, personal.team, dateStr);
}

// 고정근무 사용자 전용: 길게 누르기 -> '휴가' 토글 (공유방 반영은 상단 '저장' 버튼 시점)
function toggleLongPressVacation(dateStr) {
  if (personal.workMode !== "fixed") return;
  const current = getMyShiftForDate(dateStr);
  if (current === "휴가") {
    const prev = personal.prevShifts[dateStr] || "";
    if (prev) personal.fixedOverrides[dateStr] = prev;
    else delete personal.fixedOverrides[dateStr];
    delete personal.prevShifts[dateStr];
    dirty.personalShifts[dateStr] = prev;
  } else {
    personal.prevShifts[dateStr] = personal.fixedOverrides[dateStr] || "";
    personal.fixedOverrides[dateStr] = "휴가";
    dirty.personalShifts[dateStr] = "휴가";
  }
  personal.manualShifts = getEffectiveShiftsMap();
  savePersonalLocal();
  renderAll();
}

function getRoomMemberShift(member, dateStr, idx) {
  if (member === personal.name) {
    // 내 칸은 방에 동기화된 스냅샷이 있으면 우선 표시하되, 고정근무 프로필이면 자동 계산값 반영
    if (roomData.memberShifts && roomData.memberShifts[member] && Object.prototype.hasOwnProperty.call(roomData.memberShifts[member], dateStr)) {
      return roomData.memberShifts[member][dateStr] || "";
    }
    return getMyShiftForDate(dateStr);
  }
  const savedInRoom = (roomData.memberShifts[member] && roomData.memberShifts[member][dateStr]) || "";
  if (savedInRoom) return savedInRoom;
  if (idx === 0 && roomData.roomId === DEFAULT_COUPLE_ROOM && member === "정현") {
    return DEFAULT_SHIFTS_JH[dateStr] || "";
  }
  const prof = roomData.memberProfiles && roomData.memberProfiles[member];
  if (prof && prof.workMode === "fixed") {
    return calcFixedShift(prof.fixedType || "dangbibi", prof.team || "team3", dateStr);
  }
  return "";
}

function getEventsForDate(dateStr, inRoom) {
  if (!inRoom) {
    return personal.events.filter((e) => e.date === dateStr).map((e) => ({ ...e, isSharedPersonal: false }));
  }
  const roomEvs = roomData.events.filter((e) => e.date === dateStr).map((e) => ({ ...e, isSharedPersonal: false }));
  if (personal.sharePersonalMemo === "1") {
    const seenIds = new Set(roomEvs.map((e) => e.id));
    const pEvs = personal.events
      .filter((e) => e.date === dateStr && !seenIds.has(e.id))
      .map((e) => ({ ...e, isSharedPersonal: true }));
    return [...roomEvs, ...pEvs];
  }
  return roomEvs;
}

function isOffStatus(st) {
  if (!st) return false;
  return OFF_SET.has(String(st).trim().toLowerCase());
}

function badgeClass(st) {
  if (!st) return "b-empty";
  if (st === "D") return "b-D";
  if (st === "E") return "b-E";
  if (st === "N") return "b-N";
  if (isOffStatus(st)) return "b-off";
  return "b-work";
}

function getWorkModeLabel() {
  if (personal.workMode === "flexible") return "변동근무 (수동 터치)";
  if (personal.fixedType === "9to6") return "고정근무 · 9-6";
  const tName = personal.team === "team1" ? "1팀" : personal.team === "team2" ? "2팀" : "3팀";
  return `고정근무 · 당비비 (${tName})`;
}

async function syncSaveAll() {
  ui.touchMode = false;
  personal.manualShifts = getEffectiveShiftsMap();
  savePersonalLocal();
  propagatePersonalToAllRooms();
  if (ui.activeRoomId) saveRoomLocal();

  const base = getBaseScriptUrl();
  if (!base) {
    clearDirty();
    renderAll();
    setSaveBtn("ok", "저장됨 ✓");
    return;
  }
  if (isSaving) return;
  isSaving = true;
  setSaveBtn("busy", "저장 중...");
  try {
    const sep = base.includes("?") ? "&" : "?";
    const personalRoomId = `personal_${personal.name || "user"}`;

    const resPersonal = await fetch(`${base}${sep}room=${encodeURIComponent(personalRoomId)}`, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "batchSave",
        roomId: personalRoomId,
        memberShifts: { [personal.name]: getEffectiveShiftsMap() },
        addedEvents: Object.values(dirty.personalEventsAdded),
        deletedEventIds: Object.keys(dirty.personalEventsDeleted),
        config: {
          myName: personal.name,
          workMode: personal.workMode,
          fixedType: personal.fixedType,
          team: personal.team
        }
      })
    });
    const jsonPersonal = await resPersonal.json();

    const rooms = loadRoomsIndex();
    for (const r of rooms) {
      const isCurrentActive = (ui.activeRoomId === r.id);
      await fetch(`${base}${sep}room=${encodeURIComponent(r.id)}`, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "batchSave",
          roomId: r.id,
          memberShifts: { [personal.name]: getEffectiveShiftsMap() },
          addedEvents: [
            ...(isCurrentActive ? Object.values(dirty.roomEventsAdded) : []),
            ...(personal.sharePersonalMemo === "1" ? Object.values(dirty.personalEventsAdded) : [])
          ],
          deletedEventIds: [
            ...(isCurrentActive ? Object.keys(dirty.roomEventsDeleted) : []),
            ...(personal.sharePersonalMemo === "1" ? Object.keys(dirty.personalEventsDeleted) : [])
          ],
          config: isCurrentActive ? { roomTitle: roomData.roomTitle, members: roomData.members.join(",") } : {}
        })
      });
    }

    isSaving = false;
    if (jsonPersonal && jsonPersonal.ok) {
      clearDirty();
      renderAll();
      setSaveBtn("ok", "저장됨 ✓");
    } else {
      renderAll();
      setSaveBtn("err", "저장 실패");
    }
  } catch (e) {
    isSaving = false;
    renderAll();
    setSaveBtn("err", "저장 실패");
  }
}

async function pullCurrentView() {
  const base = getBaseScriptUrl();
  if (!base) { updateSaveBtn(); return; }
  setSaveBtn("busy", "불러오는 중...");
  try {
    const targetRoom = ui.activeRoomId || `personal_${personal.name || "user"}`;
    const sep = base.includes("?") ? "&" : "?";
    const res = await fetch(`${base}${sep}room=${encodeURIComponent(targetRoom)}`);
    const json = await res.json();
    if (json && json.ok && json.data) {
      if (ui.activeRoomId) {
        if (json.data.memberShifts) {
          roomData.memberShifts = { ...roomData.memberShifts, ...json.data.memberShifts };
        }
        if (json.data.events) roomData.events = json.data.events;
        saveRoomLocal();
      } else {
        if (json.data.memberShifts && json.data.memberShifts[personal.name]) {
          const incoming = json.data.memberShifts[personal.name];
          if (personal.workMode === "flexible") {
            personal.flexibleShifts = { ...personal.flexibleShifts, ...incoming };
          } else {
            Object.entries(incoming).forEach(([ds, val]) => {
              if (val && !FLEX_CYCLE.includes(val) && val !== calcFixedShift(personal.fixedType, personal.team, ds)) {
                personal.fixedOverrides[ds] = val;
              }
            });
          }
          personal.manualShifts = getEffectiveShiftsMap();
        }
        if (json.data.events) personal.events = json.data.events;
        savePersonalLocal();
        propagatePersonalToAllRooms();
      }
      clearDirty();
      renderAll();
      setSaveBtn("ok", "저장됨 ✓");
    } else {
      setSaveBtn("err", "연결 오류");
    }
  } catch (e) {
    setSaveBtn("err", "오프라인");
  }
}

function renderAll() {
  const inSharedRoom = Boolean(ui.activeRoomId);

  const subPill = document.getElementById("header-sub-pill");
  if (subPill) {
    subPill.textContent = inSharedRoom
      ? `${roomData.roomTitle} (${roomData.members.length}명)`
      : `${personal.name} · ${getWorkModeLabel()}`;
  }

  const banner = document.getElementById("room-banner");
  if (banner) {
    if (inSharedRoom && ui.mainTab !== "rooms") {
      banner.classList.remove("hidden");
      document.getElementById("room-banner-title").textContent =
        `${roomData.roomTitle} (${roomData.members.join("·")})`;
      const joinBtn = document.getElementById("join-room-btn");
      if (joinBtn) joinBtn.classList.toggle("hidden", roomData.members.includes(personal.name));
    } else {
      banner.classList.add("hidden");
    }
  }

  const showCal = (ui.mainTab === "my") || (ui.mainTab === "rooms" && inSharedRoom);
  const showRooms = (ui.mainTab === "rooms" && !inSharedRoom);
  const showSettings = (ui.mainTab === "settings");

  const viewCal = document.getElementById("view-calendar");
  const viewRooms = document.getElementById("view-rooms");
  const viewSettings = document.getElementById("view-settings");
  if (viewCal) viewCal.classList.toggle("hidden", !showCal);
  if (viewRooms) viewRooms.classList.toggle("hidden", !showRooms);
  if (viewSettings) viewSettings.classList.toggle("hidden", !showSettings);

  document.querySelectorAll(".nav-item").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === ui.mainTab);
  });

  if (showCal) renderCalendar();
  if (showRooms) renderRoomsTab();
  if (showSettings) renderSettingsTab();
  updateSaveBtn();
}

function applyCalendarSizing(inRoom, memberCount) {
  const grid = document.getElementById("cal-grid");
  if (!grid) return;
  const count = inRoom ? memberCount : 1;
  const heights = { 1: 86, 2: 86, 3: 108, 4: 130, 5: 152 };
  const minH = heights[count] || 170;
  document.documentElement.style.setProperty("--cell-min-h", minH + "px");
  grid.classList.toggle("dense-room", inRoom && count >= 4);
}

function renderCalendar() {
  const inRoom = Boolean(ui.activeRoomId);
  const members = inRoom ? roomData.members : [personal.name];
  const isCouple = inRoom && members.length === 2;
  const showMutual = personal.showMutual !== "0";
  const isFlexible = (personal.workMode === "flexible");

  applyCalendarSizing(inRoom, members.length);
  document.getElementById("month-label").textContent = `${ui.year}년 ${ui.month}월`;

  const pillsEl = document.getElementById("people-pills");
  pillsEl.innerHTML = members.map((m, idx) => {
    const isMe = m === personal.name;
    return `<button type="button" class="person-pill ${isMe ? "me" : ""}" data-pidx="${idx}">${isMe ? "❄️" : "🌸"} ${escapeHtml(m)}</button>`;
  }).join("");
  pillsEl.querySelectorAll(".person-pill").forEach((b) => {
    b.onclick = () => showStats(Number(b.dataset.pidx));
  });

  document.getElementById("legend-names").textContent = !inRoom
    ? (isFlexible ? "변동근무 · 터치 입력 후 상단 저장" : "길게 누르면 휴가 · 상단 저장 버튼으로 반영")
    : `${members.length}명 근무표 합침`;

  document.getElementById("mutual-toggle-wrap").classList.toggle("hidden", !inRoom);
  document.getElementById("mutual-switch").classList.toggle("on", showMutual);

  const touchWrap = document.getElementById("touch-toggle-wrap");
  const showTouchSwitch = (!inRoom && isFlexible);
  touchWrap.classList.toggle("hidden", !showTouchSwitch);
  if (!showTouchSwitch) ui.touchMode = false;
  document.getElementById("touch-switch").classList.toggle("on", ui.touchMode);

  const editToggleBtn = document.getElementById("toggle-editor-btn");
  if (editToggleBtn) {
    editToggleBtn.classList.toggle("hidden", inRoom);
    if (inRoom) ui.editorOpen = false;
  }

  const daysInMonth = new Date(ui.year, ui.month, 0).getDate();
  const firstDow = new Date(ui.year, ui.month - 1, 1).getDay();
  const prevMonthDays = new Date(ui.year, ui.month - 1, 0).getDate();
  const totalCells = Math.ceil((firstDow + daysInMonth) / 7) * 7;
  const grid = document.getElementById("cal-grid");
  const frag = document.createDocumentFragment();

  for (let i = 0; i < totalCells; i++) {
    let y = ui.year, m = ui.month, d = 0, isOther = false;
    if (i < firstDow) {
      d = prevMonthDays - firstDow + i + 1; m--; if (m < 1) { m = 12; y--; } isOther = true;
    } else if (i >= firstDow + daysInMonth) {
      d = i - (firstDow + daysInMonth) + 1; m++; if (m > 12) { m = 1; y++; } isOther = true;
    } else {
      d = i - firstDow + 1;
    }

    const ds = fmtDate(y, m, d);
    const dow = i % 7;
    const holiday = KR_HOLIDAYS[ds] || "";
    const dayEvs = getEventsForDate(ds, inRoom);

    const statuses = inRoom
      ? members.map((mem, idx) => getRoomMemberShift(mem, ds, idx))
      : [getMyShiftForDate(ds)];
    const offCount = statuses.filter((s) => isOffStatus(s)).length;
    const isMutual = inRoom && members.length >= 2 && offCount === members.length;

    const cell = document.createElement("div");
    cell.dataset.date = ds;
    let cellCls = "day-cell";
    if (ds === todayCache.str) cellCls += " today";
    if (ds === ui.selectedDate) cellCls += " selected";
    if (showMutual && isMutual) cellCls += " mutual-off";
    cell.className = cellCls;

    const numEl = document.createElement("div");
    let numCls = "day-num";
    if (isOther) numCls += " other";
    else if (holiday) numCls += " holiday";
    else if (dow === 0) numCls += " sun";
    else if (dow === 6) numCls += " sat";
    numEl.className = numCls;
    numEl.textContent = holiday ? `${d}.${holiday}` : String(d);
    cell.appendChild(numEl);

    statuses.forEach((st) => {
      const b = document.createElement("div");
      b.className = "badge " + badgeClass(st);
      b.textContent = st || "-";
      cell.appendChild(b);
    });

    if (dayEvs.length > 0) {
      const memoWrap = document.createElement("div");
      memoWrap.className = "memo-wrap";
      memoWrap.innerHTML = dayEvs.slice(0, 2).map((ev) =>
        `<div class="memo-bar ${ev.isSharedPersonal ? "shared-personal" : ""}">${escapeHtml(ev.title)}</div>`
      ).join("");
      cell.appendChild(memoWrap);
    }

    // Long press (480ms) on Tab 1 ONLY when fixed mode is selected
    let pressTimer = null;
    let longPressed = false;

    const startPress = () => {
      if (inRoom || personal.workMode !== "fixed") return;
      longPressed = false;
      pressTimer = setTimeout(() => {
        longPressed = true;
        ui.selectedDate = ds;
        toggleLongPressVacation(ds);
      }, 480);
    };
    const cancelPress = () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    cell.addEventListener("pointerdown", startPress);
    cell.addEventListener("pointerup", cancelPress);
    cell.addEventListener("pointerleave", cancelPress);
    cell.addEventListener("pointercancel", cancelPress);
    cell.addEventListener("contextmenu", (e) => {
      if (!inRoom) e.preventDefault();
    });

    cell.onclick = () => {
      if (longPressed) {
        longPressed = false;
        return;
      }
      ui.selectedDate = ds;
      if (!inRoom && isFlexible && ui.touchMode) {
        const cur = (personal.flexibleShifts && personal.flexibleShifts[ds]) || "";
        const pool = [...FLEX_CYCLE, ""];
        const next = pool[(pool.indexOf(cur) + 1) % pool.length];
        if (next) personal.flexibleShifts[ds] = next;
        else delete personal.flexibleShifts[ds];
        delete personal.prevShifts[ds];
        personal.manualShifts = getEffectiveShiftsMap();
        dirty.personalShifts[ds] = next;
        savePersonalLocal();
        updateSaveBtn();
      }
      renderAll();
    };

    frag.appendChild(cell);
  }

  grid.innerHTML = "";
  grid.appendChild(frag);
  renderDetailCard();
}

function renderDetailCard() {
  const inRoom = Boolean(ui.activeRoomId);
  const ds = ui.selectedDate;
  const [y, m, d] = ds.split("-").map(Number);
  const dowName = WEEK_NAMES[new Date(y, m - 1, d).getDay()];
  const holiday = KR_HOLIDAYS[ds] ? ` · ${KR_HOLIDAYS[ds]}` : "";
  const members = inRoom ? roomData.members : [personal.name];

  if (!inRoom) {
    const mySt = getMyShiftForDate(ds) || "미입력";
    document.getElementById("detail-title").textContent = `${m}월 ${d}일 (${dowName})${holiday} · 내 근무: ${mySt}`;
  } else {
    const sts = members.map((mem, i) => getRoomMemberShift(mem, ds, i));
    const offCnt = sts.filter((s) => isOffStatus(s)).length;
    document.getElementById("detail-title").textContent =
      `${m}월 ${d}일 (${dowName})${holiday} · ${offCnt}/${members.length} 휴무`;
  }

  const rowsEl = document.getElementById("member-rows");
  rowsEl.innerHTML = members.map((mem, idx) => {
    const st = inRoom ? getRoomMemberShift(mem, ds, idx) : getMyShiftForDate(ds);
    const isMe = mem === personal.name;
    return `
      <div class="member-row">
        <span>${escapeHtml(mem)}${isMe ? " (나)" : ""}</span>
        <span class="status-pill ${badgeClass(st)}">${escapeHtml(st || "미입력")}</span>
      </div>
    `;
  }).join("");

  const editor = document.getElementById("shift-editor");
  editor.classList.toggle("hidden", !ui.editorOpen || inRoom);
  if (ui.editorOpen && !inRoom) {
    const isFixed = personal.workMode === "fixed";
    const opts = isFixed
      ? ["", "휴가", "당", "비", "9-6"]
      : ["", "D", "E", "N", "off"];
    const store = isFixed ? personal.fixedOverrides : personal.flexibleShifts;
    const cur = (store && store[ds]) || "";
    const chips = opts.map((opt) =>
      `<button type="button" class="opt-btn ${cur === opt ? "active" : ""}" data-v="${escapeHtml(opt)}">${opt || "자동"}</button>`
    ).join("");
    editor.innerHTML = `<div class="editor-row"><span class="editor-label">${escapeHtml(personal.name)}</span><div class="chip-group">${chips}</div></div>`;

    editor.querySelectorAll(".opt-btn").forEach((btn) => {
      btn.onclick = () => {
        const val = btn.dataset.v;
        if (val) store[ds] = val;
        else delete store[ds];
        delete personal.prevShifts[ds];
        personal.manualShifts = getEffectiveShiftsMap();
        dirty.personalShifts[ds] = val;
        savePersonalLocal();
        renderAll();
      };
    });
  }

  const dayEvents = getEventsForDate(ds, inRoom);
  const listEl = document.getElementById("event-list");
  listEl.innerHTML = dayEvents.length
    ? dayEvents.map((ev) => `
        <div class="event-item ${ev.isSharedPersonal ? "shared-personal" : ""}">
          <span>${ev.isSharedPersonal ? "👤" : "📅"} ${escapeHtml(ev.title)}${ev.time ? ` (${escapeHtml(ev.time)})` : ""}</span>
          ${ev.isSharedPersonal ? "" : `<button type="button" class="del-ev" data-del="${ev.id}">✕</button>`}
        </div>
      `).join("")
    : `<div style="font-size:12.5px;color:#94A3B8;padding:2px 2px 4px;">등록된 일정이 없습니다.</div>`;

  listEl.querySelectorAll(".del-ev").forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.del;
      if (inRoom) {
        roomData.events = roomData.events.filter((e) => e.id !== id);
        if (dirty.roomEventsAdded[id]) delete dirty.roomEventsAdded[id];
        else dirty.roomEventsDeleted[id] = true;
        saveRoomLocal();
      } else {
        personal.events = personal.events.filter((e) => e.id !== id);
        if (dirty.personalEventsAdded[id]) delete dirty.personalEventsAdded[id];
        else dirty.personalEventsDeleted[id] = true;
        savePersonalLocal();
      }
      renderAll();
    };
  });
}

function ensureMyInviteCode() {
  if (personal.inviteCode) return personal.inviteCode;
  const clean = (personal.name || "USER").replace(/[^가-힣a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase() || "USER";
  const num = Math.floor(100 + Math.random() * 900);
  personal.inviteCode = `${clean}-${num}`;
  savePersonalLocal();
  return personal.inviteCode;
}

function openJoinOnboarding(roomInfo) {
  ui.pendingJoinRoom = roomInfo;
  document.getElementById("onboarding-title").textContent = `'${roomInfo.roomTitle || roomInfo.roomId}' 방 합류`;
  document.getElementById("onboarding-nickname").value = personal.name || "";
  const sumEl = document.getElementById("onboarding-profile-summary");
  if (sumEl) {
    sumEl.textContent = `적용될 내 근무표: ${getWorkModeLabel()}`;
  }
  document.getElementById("join-onboarding-modal").classList.remove("hidden");
}

function closeJoinOnboarding() {
  document.getElementById("join-onboarding-modal").classList.add("hidden");
  ui.pendingJoinRoom = null;
}

async function fetchReceivedInvites() {
  const base = getBaseScriptUrl();
  const myCode = ensureMyInviteCode();
  if (!base) {
    renderInvitesBox();
    return;
  }
  try {
    const sep = base.includes("?") ? "&" : "?";
    const res = await fetch(`${base}${sep}action=invites&code=${encodeURIComponent(myCode)}`);
    const json = await res.json();
    if (json && json.ok && Array.isArray(json.invites)) {
      personal.receivedInvites = json.invites;
      savePersonalLocal();
    }
  } catch (e) {}
  renderInvitesBox();
}

function renderInvitesBox() {
  const list = personal.receivedInvites || [];
  const titleEl = document.getElementById("received-invites-title");
  const boxEl = document.getElementById("received-invites-list");
  if (!titleEl || !boxEl) return;
  titleEl.textContent = `받은 초대 (${list.length})`;
  if (!list.length) {
    boxEl.innerHTML = `<div class="hint" style="margin:0;">대기 중인 초대가 없습니다.</div>`;
    return;
  }
  boxEl.innerHTML = list.map((inv) => `
    <div class="room-box-item rc-${escapeHtml(inv.roomColor || "pink")}" style="margin-bottom:8px;">
      <div style="min-width:0;">
        <div class="room-box-title">${escapeHtml(inv.roomTitle || inv.roomId)}</div>
        <div class="room-box-sub">${escapeHtml(inv.fromName || "회원")}님의 초대 · 코드 ${escapeHtml(inv.roomId)}</div>
      </div>
      <div class="room-box-actions">
        <button type="button" class="enter-pill" data-acc="${escapeHtml(inv.inviteId)}">수락</button>
        <button type="button" class="share-mini-btn" data-dec="${escapeHtml(inv.inviteId)}">거절</button>
      </div>
    </div>
  `).join("");

  boxEl.querySelectorAll("[data-acc]").forEach((btn) => {
    btn.onclick = () => {
      const inv = list.find((x) => x.inviteId === btn.dataset.acc);
      if (!inv) return;
      openJoinOnboarding({
        inviteId: inv.inviteId,
        roomId: inv.roomId,
        roomTitle: inv.roomTitle,
        roomColor: inv.roomColor || "pink"
      });
    };
  });

  boxEl.querySelectorAll("[data-dec]").forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.dec;
      personal.receivedInvites = (personal.receivedInvites || []).filter((x) => x.inviteId !== id);
      savePersonalLocal();
      renderInvitesBox();
      const base = getBaseScriptUrl();
      if (base) {
        try {
          await fetch(base, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({ action: "respondInvite", inviteId: id, status: "declined" })
          });
        } catch (e) {}
      }
    };
  });
}

function renderRoomsTab() {
  const codeBadge = document.getElementById("my-invite-code-badge");
  if (codeBadge) codeBadge.textContent = ensureMyInviteCode();
  renderInvitesBox();
  const rooms = loadRoomsIndex();
  document.getElementById("rooms-list-title").textContent = `참여 중인 공유 방 (${rooms.length}개)`;
  const box = document.getElementById("rooms-box-list");
  if (!rooms.length) {
    box.innerHTML = `<div style="font-size:13px;color:#64748B;padding:6px 0;">참여 중인 공유 방이 없습니다. 아래에서 새 방을 만들어 보세요.</div>`;
    return;
  }
  box.innerHTML = rooms.map((r) => {
    const colorCls = "rc-" + (r.color || "pink");
    return `
      <div class="room-box-item ${colorCls}">
        <div style="min-width:0;">
          <div class="room-box-title">${escapeHtml(r.title)}</div>
          <div class="room-box-sub">${escapeHtml((r.members || []).join(" · "))} (${(r.members || []).length}명)</div>
        </div>
        <div class="room-box-actions">
          <button type="button" class="share-mini-btn" data-editroom="${escapeHtml(r.id)}">설정</button>
          <button type="button" class="share-mini-btn" data-share="${escapeHtml(r.id)}">초대</button>
          <button type="button" class="enter-pill" data-enter="${escapeHtml(r.id)}">입장 ›</button>
        </div>
      </div>
    `;
  }).join("");

  box.querySelectorAll("[data-enter]").forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.enter;
      loadRoomLocal(id);
      ui.activeRoomId = id;
      ui.touchMode = false;
      ui.editorOpen = false;
      renderAll();
      pullCurrentView();
    };
  });

  box.querySelectorAll("[data-share]").forEach((btn) => {
    btn.onclick = () => openInviteModal(btn.dataset.share);
  });

  box.querySelectorAll("[data-editroom]").forEach((btn) => {
    btn.onclick = () => openRoomEditModal(btn.dataset.editroom);
  });
}

function openRoomEditModal(roomId) {
  const entry = loadRoomsIndex().find((r) => r.id === roomId);
  if (!entry) return;
  ui.editingRoomId = roomId;
  ui.editingRoomColor = entry.color || "pink";
  document.getElementById("edit-room-title-input").value = entry.title || "";
  document.querySelectorAll("[data-ercolor]").forEach((d) => {
    d.classList.toggle("active", d.dataset.ercolor === ui.editingRoomColor);
  });
  document.getElementById("room-edit-modal").classList.remove("hidden");
}

function closeRoomEditModal() {
  document.getElementById("room-edit-modal").classList.add("hidden");
  ui.editingRoomId = null;
}

function renderSettingsTab() {
  const codeBadge = document.getElementById("my-invite-code-badge");
  if (codeBadge) codeBadge.textContent = ensureMyInviteCode();
  document.getElementById("inp-my-name").value = personal.name || "";

  document.querySelectorAll("#work-mode-tabs .seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.wmode === personal.workMode);
  });
  document.getElementById("fixed-panel").classList.toggle("hidden", personal.workMode !== "fixed");
  document.getElementById("flexible-panel").classList.toggle("hidden", personal.workMode !== "flexible");

  document.querySelectorAll("[data-ftype]").forEach((b) => {
    b.classList.toggle("active", b.dataset.ftype === personal.fixedType);
  });
  document.getElementById("dangbibi-teams").classList.toggle("hidden", personal.fixedType !== "dangbibi");
  document.getElementById("9to6-desc").classList.toggle("hidden", personal.fixedType !== "9to6");

  document.querySelectorAll("[data-team]").forEach((b) => {
    b.classList.toggle("active", b.dataset.team === personal.team);
  });

  document.getElementById("setting-share-memo-switch").classList.toggle("on", personal.sharePersonalMemo === "1");
  document.getElementById("setting-mutual-switch").classList.toggle("on", personal.showMutual !== "0");
  document.querySelectorAll("#theme-buttons .seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.theme === personal.offTheme);
  });
  document.getElementById("inp-script-url").value = SCRIPT_URL || personal.customUrl || "";
}

function showStats(pidx) {
  const inRoom = Boolean(ui.activeRoomId);
  const members = inRoom ? roomData.members : [personal.name];
  const mem = members[pidx] || personal.name;
  const daysInMonth = new Date(ui.year, ui.month, 0).getDate();
  const counts = {};
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = fmtDate(ui.year, ui.month, d);
    const s = (inRoom ? getRoomMemberShift(mem, ds, pidx) : getMyShiftForDate(ds)) || "미입력";
    counts[s] = (counts[s] || 0) + 1;
  }
  document.getElementById("stat-modal-title").textContent = `${ui.month}월 ${mem} 근무 요약`;
  document.getElementById("stat-modal-body").innerHTML = Object.entries(counts)
    .map(([k, v]) => `<div style="display:flex;justify-content:space-between;"><span>${escapeHtml(k)}</span><strong>${v}일</strong></div>`)
    .join("");
  document.getElementById("stat-modal").classList.remove("hidden");
}

function closeStatModal() {
  const modal = document.getElementById("stat-modal");
  if (modal) modal.classList.add("hidden");
}

/* Bottom Navigation */
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.onclick = () => {
    closeStatModal();
    closeRoomEditModal();
    const tab = btn.dataset.tab;
    ui.mainTab = tab;
    ui.activeRoomId = null;
    ui.editorOpen = false;
    renderAll();
  };
});

/* Shared Room Banner Actions */
document.getElementById("back-rooms-btn").onclick = () => {
  ui.activeRoomId = null;
  ui.mainTab = "rooms";
  renderAll();
};

document.getElementById("join-room-btn").onclick = () => {
  if (!ui.activeRoomId || !personal.name) return;
  if (!roomData.members.includes(personal.name)) roomData.members.push(personal.name);
  roomData.memberShifts[personal.name] = getEffectiveShiftsMap();
  roomData.memberProfiles[personal.name] = {
    workMode: personal.workMode,
    fixedType: personal.fixedType,
    team: personal.team
  };
  dirty.roomConfig = true;
  saveRoomLocal();
  renderAll();
};



/* New Room Color Picker & Creation */
document.querySelectorAll("[data-rcolor]").forEach((dot) => {
  dot.onclick = () => {
    ui.newRoomColor = dot.dataset.rcolor;
    document.querySelectorAll("[data-rcolor]").forEach((d) => d.classList.toggle("active", d === dot));
  };
});

document.getElementById("create-room-btn").onclick = () => {
  const title = (document.getElementById("new-room-title").value || "").trim() || "새 일정 방";
  const members = [personal.name];
  const newId = genRoomCode();
  roomData = {
    roomId: newId,
    roomTitle: title,
    roomColor: ui.newRoomColor || "pink",
    members,
    memberShifts: {
      [personal.name]: getEffectiveShiftsMap()
    },
    memberProfiles: {
      [personal.name]: {
        workMode: personal.workMode,
        fixedType: personal.fixedType,
        team: personal.team
      }
    },
    events: []
  };
  ui.activeRoomId = newId;
  ui.touchMode = false;
  saveRoomLocal();
  document.getElementById("new-room-title").value = "";
  renderAll();
};

/* Room Edit & Leave Modal Actions */
document.querySelectorAll("[data-ercolor]").forEach((dot) => {
  dot.onclick = () => {
    ui.editingRoomColor = dot.dataset.ercolor;
    document.querySelectorAll("[data-ercolor]").forEach((d) => d.classList.toggle("active", d === dot));
  };
});

document.getElementById("close-room-edit-modal").onclick = closeRoomEditModal;
document.getElementById("room-edit-modal").onclick = (e) => {
  if (e.target.id === "room-edit-modal") closeRoomEditModal();
};

document.getElementById("save-room-edit-btn").onclick = () => {
  if (!ui.editingRoomId) return;
  const newTitle = document.getElementById("edit-room-title-input").value.trim() || "공유 방";
  upsertRoomIndex({
    id: ui.editingRoomId,
    title: newTitle,
    color: ui.editingRoomColor
  });
  try {
    const raw = localStorage.getItem(storageKeyForRoom(ui.editingRoomId));
    if (raw) {
      const rd = JSON.parse(raw);
      rd.roomTitle = newTitle;
      rd.roomColor = ui.editingRoomColor;
      localStorage.setItem(storageKeyForRoom(ui.editingRoomId), JSON.stringify(rd));
    }
  } catch (e) {}
  closeRoomEditModal();
  renderRoomsTab();
};

document.getElementById("leave-room-btn").onclick = async () => {
  const targetId = ui.editingRoomId;
  if (!targetId) return;
  const entry = loadRoomsIndex().find((r) => r.id === targetId);
  if (!entry) return;

  const remaining = (entry.members || []).filter((m) => m !== personal.name);

  if (remaining.length <= 1) {
    if (!confirm("내가 나가면 1명만 남아 방이 폭파(삭제)됩니다. 나갈까요?")) return;
    removeRoomFromIndex(targetId);
  } else {
    if (!confirm(`'${entry.title}' 방에서 나갈까요? (남은 인원 ${remaining.length}명은 유지됩니다)`)) return;
    removeRoomFromIndex(targetId);

    const base = getBaseScriptUrl();
    if (base) {
      try {
        const sep = base.includes("?") ? "&" : "?";
        await fetch(`${base}${sep}room=${encodeURIComponent(targetId)}`, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: "batchSave",
            roomId: targetId,
            memberShifts: {},
            addedEvents: [],
            deletedEventIds: [],
            config: { members: remaining.join(",") }
          })
        });
      } catch (e) {}
    }
  }

  closeRoomEditModal();
  renderRoomsTab();
};

/* Settings Controls (Tab 3) */
document.querySelectorAll("#work-mode-tabs .seg-btn").forEach((btn) => {
  btn.onclick = async () => {
    const nextMode = btn.dataset.wmode;
    if (personal.workMode === nextMode) return;
    personal.workMode = nextMode;
    personal.manualShifts = getEffectiveShiftsMap();
    dirty.personalConfig = true;
    savePersonalLocal();
    renderSettingsTab();
    await syncSaveAll();
    ui.touchMode = (personal.workMode === "flexible");
    renderAll();
  };
});

document.querySelectorAll("[data-ftype]").forEach((btn) => {
  btn.onclick = () => {
    personal.fixedType = btn.dataset.ftype;
    renderSettingsTab();
  };
});

document.querySelectorAll("[data-team]").forEach((btn) => {
  btn.onclick = () => {
    personal.team = btn.dataset.team;
    renderSettingsTab();
  };
});

document.getElementById("save-profile-btn").onclick = async () => {
  personal.name = document.getElementById("inp-my-name").value.trim() || "박재진";
  personal.manualShifts = getEffectiveShiftsMap();
  dirty.personalConfig = true;
  savePersonalLocal();
  await syncSaveAll();
  ui.touchMode = (personal.workMode === "flexible");
  ui.activeRoomId = null;
  ui.mainTab = "my";
  renderAll();
};

document.getElementById("setting-share-memo-switch").onclick = () => {
  personal.sharePersonalMemo = personal.sharePersonalMemo === "1" ? "0" : "1";
  savePersonalLocal();
  renderAll();
};

const toggleMutual = () => {
  personal.showMutual = personal.showMutual === "0" ? "1" : "0";
  savePersonalLocal();
  renderAll();
};
document.getElementById("mutual-toggle-wrap").onclick = toggleMutual;
document.getElementById("setting-mutual-switch").onclick = toggleMutual;

document.querySelectorAll("#theme-buttons .seg-btn").forEach((btn) => {
  btn.onclick = () => {
    personal.offTheme = btn.dataset.theme;
    savePersonalLocal();
    applyTheme();
    renderAll();
  };
});

document.getElementById("save-url-btn").onclick = () => {
  personal.customUrl = document.getElementById("inp-script-url").value.trim();
  savePersonalLocal();
  pullCurrentView();
};

/* Calendar Controls */
document.getElementById("prev-month").onclick = () => { ui.month--; if (ui.month < 1) { ui.month = 12; ui.year--; } renderAll(); };
document.getElementById("next-month").onclick = () => { ui.month++; if (ui.month > 12) { ui.month = 1; ui.year++; } renderAll(); };
document.getElementById("today-btn").onclick = () => { todayCache = getTodayParts(); ui.year = todayCache.year; ui.month = todayCache.month; ui.selectedDate = todayCache.str; renderAll(); };
document.getElementById("touch-toggle-wrap").onclick = () => {
  if (ui.activeRoomId || personal.workMode !== "flexible") return;
  ui.touchMode = !ui.touchMode;
  renderAll();
};
document.getElementById("toggle-editor-btn").onclick = () => {
  if (ui.activeRoomId) return;
  ui.editorOpen = !ui.editorOpen;
  renderDetailCard();
};

document.getElementById("event-form").onsubmit = (e) => {
  e.preventDefault();
  const titleEl = document.getElementById("ev-title-input");
  const timeEl = document.getElementById("ev-time-input");
  const title = titleEl.value.trim();
  if (!title) return;
  const ev = { id: "ev_" + Date.now() + "_" + Math.floor(Math.random() * 1000), date: ui.selectedDate, title, time: timeEl.value || "" };
  if (ui.activeRoomId) {
    roomData.events.push(ev);
    dirty.roomEventsAdded[ev.id] = ev;
    saveRoomLocal();
  } else {
    personal.events.push(ev);
    dirty.personalEventsAdded[ev.id] = ev;
    savePersonalLocal();
  }
  titleEl.value = "";
  timeEl.value = "";
  renderAll();
};

document.getElementById("save-sync-btn").onclick = () => syncSaveAll();
document.getElementById("refresh-btn").onclick = () => pullCurrentView();
document.getElementById("close-stat-modal").onclick = closeStatModal;
document.getElementById("stat-modal").onclick = (e) => {
  if (e.target.id === "stat-modal") closeStatModal();
};


document.getElementById("copy-my-code-btn").onclick = async () => {
  const code = ensureMyInviteCode();
  try {
    await navigator.clipboard.writeText(code);
    alert("내 초대 코드를 복사했습니다: " + code);
  } catch (e) {
    prompt("내 초대 코드", code);
  }
};

document.getElementById("check-invites-btn").onclick = () => fetchReceivedInvites();

function openInviteModal(roomId) {
  const entry = loadRoomsIndex().find((r) => r.id === roomId);
  if (!entry) return;
  ui.invitingRoomId = roomId;
  document.getElementById("invite-modal-title").textContent = `'${entry.title}' 초대 보내기`;
  document.getElementById("invite-modal-code-input").value = "";
  document.getElementById("send-invite-modal").classList.remove("hidden");
}

function closeInviteModal() {
  document.getElementById("send-invite-modal").classList.add("hidden");
  ui.invitingRoomId = null;
}

document.getElementById("close-invite-modal").onclick = closeInviteModal;
document.getElementById("send-invite-modal").onclick = (e) => {
  if (e.target.id === "send-invite-modal") closeInviteModal();
};

document.getElementById("confirm-send-invite-btn").onclick = async () => {
  const targetCode = (document.getElementById("invite-modal-code-input").value || "").trim().toUpperCase();
  if (!targetCode) { alert("상대 초대 코드를 입력해 주세요."); return; }
  const rooms = loadRoomsIndex();
  const entry = rooms.find((r) => r.id === ui.invitingRoomId);
  if (!entry) { alert("방을 찾을 수 없습니다."); return; }

  const invite = {
    inviteId: "inv_" + Date.now(),
    roomId: entry.id,
    roomTitle: entry.title,
    roomColor: entry.color || "pink",
    fromName: personal.name,
    fromCode: ensureMyInviteCode(),
    toCode: targetCode
  };

  const base = getBaseScriptUrl();
  if (!base) {
    alert("구글 시트 동기화 주소가 없어 앱 내 초대를 보낼 수 없습니다. 설정에서 연동 주소를 확인해 주세요.");
    return;
  }
  try {
    const res = await fetch(base, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "sendInvite", invite })
    });
    const json = await res.json();
    if (json && json.ok) {
      closeInviteModal();
      alert(`'${targetCode}'님에게 '${entry.title}' 방 초대를 보냈습니다.`);
    } else {
      alert("초대 전송에 실패했습니다.");
    }
  } catch (e) {
    alert("네트워크 오류로 초대를 보내지 못했습니다.");
  }
};

document.getElementById("close-onboarding-modal").onclick = closeJoinOnboarding;


document.getElementById("confirm-onboarding-btn").onclick = async () => {
  const pending = ui.pendingJoinRoom;
  if (!pending) return;
  const nick = (document.getElementById("onboarding-nickname").value || "").trim();
  if (!nick) { alert("이 방에서 사용할 닉네임을 입력해 주세요."); return; }

  personal.name = nick;
  savePersonalLocal();

  loadRoomLocal(pending.roomId);
  roomData.roomTitle = pending.roomTitle || roomData.roomTitle;
  roomData.roomColor = pending.roomColor || roomData.roomColor || "pink";
  if (!roomData.members.includes(nick)) roomData.members.push(nick);
  roomData.memberProfiles[nick] = {
    workMode: personal.workMode,
    fixedType: personal.fixedType,
    team: personal.team
  };
  roomData.memberShifts[nick] = { ...personal.manualShifts };
  ui.activeRoomId = pending.roomId;
  ui.touchMode = false;
  saveRoomLocal();

  if (pending.inviteId) {
    personal.receivedInvites = (personal.receivedInvites || []).filter((x) => x.inviteId !== pending.inviteId);
    savePersonalLocal();
  }

  const base = getBaseScriptUrl();
  if (base) {
    try {
      await fetch(base, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: pending.inviteId ? "respondInvite" : "joinRoom",
          inviteId: pending.inviteId,
          status: "accepted",
          roomId: pending.roomId,
          roomTitle: roomData.roomTitle,
          roomColor: roomData.roomColor,
          memberName: nick,
          memberProfile: roomData.memberProfiles[nick]
        })
      });
    } catch (e) {}
  }

  closeJoinOnboarding();
  renderAll();
  pullCurrentView();
};

/* Init */
setupAppIcon();
registerServiceWorker();
loadPersonalLocal();
applyTheme();

ensureMyInviteCode();
const urlRoom = getInitialRoomFromUrl();
if (urlRoom) {
  loadRoomLocal(urlRoom);
  ui.activeRoomId = urlRoom;
  ui.mainTab = "rooms";
  ui.touchMode = false;
  if (!roomData.members.includes(personal.name)) {
    openJoinOnboarding({ roomId: urlRoom, roomTitle: roomData.roomTitle, roomColor: roomData.roomColor || 'pink' });
  }
}

renderAll();
fetchReceivedInvites();
pullCurrentView();
