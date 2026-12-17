"use strict";

// 숫자 전체가 유효할 때만 사용합니다. 빈 값은 0으로 바꾸지 않습니다.
function parseGrade(value) {
  const text = String(value ?? "").trim();
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) && number >= 1 && number <= 9 ? number : null;
}

function classifyAdmission(grade, cut) {
  // 소수점 연산 오차로 정확한 경계값이 다른 그룹에 들어가지 않도록 합니다.
  const difference = Math.round((grade - cut) * 1e8) / 1e8;
  if (difference <= -0.5) return "safe";
  if (difference <= 0.5) return "match";
  if (difference <= 1) return "reach";
  return null;
}

function parseNonNegativeNumber(value) {
  const text = String(value ?? "").trim();
  if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

function getRecommendations(records, grade, regions = [], categories = [], majorKeyword = "", establishments = [], sortOrder = "distance") {
  const keyword = majorKeyword.trim().toLocaleLowerCase("ko");
  const groups = { safe: [], match: [], reach: [] };
  for (const record of records) {
    if (record.cut === null) continue;
    if (regions.length && !regions.includes(record.region)) continue;
    if (categories.length && !categories.includes(record.category)) continue;
    if (establishments.length && !establishments.includes(record.establishment)) continue;
    if (keyword && !String(record.major ?? "").toLocaleLowerCase("ko").includes(keyword)) continue;
    const group = classifyAdmission(grade, record.cut);
    if (group) groups[group].push(record);
  }
  const totals = {};
  for (const key of Object.keys(groups)) {
    groups[key].sort((a, b) => {
      if (sortOrder === "competition" || sortOrder === "capacity") {
        const field = sortOrder === "competition" ? "competitionValue" : "capacity";
        const valueA = a[field] ?? null;
        const valueB = b[field] ?? null;
        if (valueA === null && valueB !== null) return 1;
        if (valueA !== null && valueB === null) return -1;
        if (valueA !== null && valueB !== null && valueA !== valueB) {
          return sortOrder === "competition" ? valueA - valueB : valueB - valueA;
        }
      }
      const gapA = Math.round(Math.abs(grade - a.cut) * 1e8);
      const gapB = Math.round(Math.abs(grade - b.cut) * 1e8);
      return gapA - gapB || a.id - b.id;
    });
    totals[key] = groups[key].length;
    groups[key] = groups[key].slice(0, 10);
  }
  return { groups, totals };
}

function initializeApp() {
  const $ = (id) => document.getElementById(id);
  const form = $("recommend-form");
  if (typeof ADMISSIONS === "undefined" || !Array.isArray(ADMISSIONS)) {
    $("form-error").textContent = "입결 데이터를 불러오지 못했습니다. data.js가 index.html과 같은 폴더에 있는지 확인해 주세요.";
    form.querySelector('button[type="submit"]').disabled = true;
    return;
  }
  const records = ADMISSIONS.map((row, id) => ({
    id,
    university: row["대학명"],
    major: row["모집단위"],
    region: row["지역"],
    category: row["계열(자동분류)"],
    admission: row["전형명"],
    competition: row["경쟁률"],
    competitionValue: parseNonNegativeNumber(row["경쟁률"]),
    capacity: parseNonNegativeNumber(row["모집인원"]),
    establishment: row["설립"] === "국립대법인" ? "국립" : row["설립"],
    establishmentLabel: row["설립"],
    cut: parseGrade(row["환산등급_70컷"]),
  }));
  const storageKey = "dream-university-favorites-2026-v1";
  let favorites = new Set();
  let lastGrade = null;
  let lastConditions = null;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (Array.isArray(saved)) favorites = new Set(saved.filter(id => Number.isInteger(id) && id >= 0 && id < records.length));
  } catch {
    $("storage-note").textContent = "이 브라우저에서는 저장 기능을 사용할 수 없어 현재 화면에서만 관심 대학을 유지합니다.";
  }

  function populateOptions(containerId, field, name) {
    const values = [...new Set(records.map(record => record[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko"));
    for (const value of values) {
      const label = document.createElement("label");
      label.className = "chip";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = name;
      input.value = value;
      const span = document.createElement("span");
      span.textContent = `${field === "region" ? "📍" : field === "establishment" ? "🏛️" : "🧭"} ${value}`;
      label.append(input, span);
      $(containerId).append(label);
    }
  }
  populateOptions("region-options", "region", "region");
  populateOptions("category-options", "category", "category");
  populateOptions("establishment-options", "establishment", "establishment");

  function formatNumber(value) { return Number(value).toFixed(2).replace(/0$/, ""); }
  function updateFavoriteButtons() {
    $("favorites-count").textContent = favorites.size;
    document.querySelectorAll(".favorite-button[data-id]").forEach(button => {
      const record = records[Number(button.dataset.id)];
      const selected = favorites.has(record.id);
      button.textContent = selected ? "★" : "☆";
      button.setAttribute("aria-pressed", String(selected));
      button.setAttribute("aria-label", `${record.university} ${record.major} ${record.admission} 관심 대학 ${selected ? "해제" : "추가"}`);
    });
  }
  function createCard(record, grade) {
    const card = $("admission-card").content.firstElementChild.cloneNode(true);
    const setText = (selector, value) => { card.querySelector(selector).textContent = value; };
    setText(".category-badge", record.category || "계열 미상");
    setText(".university-name", record.university);
    setText(".major-name", record.major);
    setText(".admission-name", record.admission || "전형명 미제공");
    setText(".region", record.region);
    setText(".cut", record.cut === null ? "미제공" : `${formatNumber(record.cut)}등급`);
    const competition = String(record.competition ?? "").trim();
    setText(".competition", competition ? (/^\d+(?:\.\d+)?$/.test(competition) ? `${competition}:1` : competition) : "미제공");
    setText(".establishment", record.establishmentLabel || "미제공");
    setText(".capacity", record.capacity === null ? "미제공" : `${record.capacity.toLocaleString("ko-KR")}명`);
    if (grade !== null && record.cut !== null) {
      const gap = Math.round((grade - record.cut) * 1e8) / 1e8;
      setText(".grade-difference", gap === 0 ? "내 등급과 컷이 같아요" : `내 등급이 컷보다 ${formatNumber(Math.abs(gap))} ${gap < 0 ? "좋아요" : "부족해요"}`);
    }
    const favoriteButton = card.querySelector(".favorite-button");
    favoriteButton.dataset.id = record.id;
    favoriteButton.addEventListener("click", () => {
      if (favorites.has(record.id)) favorites.delete(record.id);
      else favorites.add(record.id);
      try { localStorage.setItem(storageKey, JSON.stringify([...favorites])); }
      catch { $("storage-note").textContent = "브라우저 저장이 제한되어 새로고침하면 관심 목록이 초기화될 수 있습니다."; }
      renderFavorites();
      updateFavoriteButtons();
    });
    return card;
  }
  function showEmpty(container, text) {
    const p = document.createElement("p");
    p.className = "empty";
    p.textContent = text;
    container.replaceChildren(p);
  }
  function renderFavorites() {
    const container = $("favorites-list");
    container.replaceChildren();
    for (const id of favorites) container.append(createCard(records[id], lastGrade));
    if (!favorites.size) showEmpty(container, "아직 관심 대학이 없어요. 추천 결과에서 별을 눌러 추가해 보세요.");
  }
  function showPanel(showFavorites) {
    $("recommend-panel").hidden = showFavorites;
    $("favorites-panel").hidden = !showFavorites;
    for (const [id, active] of [["recommend-tab", !showFavorites], ["favorites-tab", showFavorites]]) {
      $(id).classList.toggle("active", active);
      if (active) $(id).setAttribute("aria-current", "page");
      else $(id).removeAttribute("aria-current");
    }
    if (showFavorites) { renderFavorites(); updateFavoriteButtons(); }
  }
  $("recommend-tab").addEventListener("click", () => showPanel(false));
  $("favorites-tab").addEventListener("click", () => showPanel(true));
  // 각 CTA는 기존 추천 입력 화면으로 이동합니다.
  document.querySelectorAll("[data-start]").forEach(link => {
    link.addEventListener("click", event => {
      event.preventDefault();
      showPanel(false);
      form.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
      $("grade").focus({ preventScroll: true });
    });
  });

  function renderRecommendations() {
    const { grade, regions, categories, majorKeyword, establishments } = lastConditions;
    const sortOrder = $("sort-order").value;
    const { groups, totals } = getRecommendations(records, grade, regions, categories, majorKeyword, establishments, sortOrder);
    let total = 0;
    let displayed = 0;
    for (const key of Object.keys(groups)) {
      const container = $(`${key}-list`);
      container.replaceChildren();
      for (const record of groups[key]) container.append(createCard(record, grade));
      if (!groups[key].length) showEmpty(container, "조건에 맞는 전형이 없어요. 지역·계열·설립 조건을 넓히거나 학과 낱말을 바꿔 보세요.");
      $(`${key}-count`).textContent = `${groups[key].length}개 표시 / ${totals[key].toLocaleString("ko-KR")}개`;
      total += totals[key];
      displayed += groups[key].length;
    }
    const sortLabel = $("sort-order").selectedOptions[0].textContent;
    $("result-summary").textContent = `내신 ${formatNumber(grade)}등급 · ${regions.join(", ") || "전체 지역"} · ${categories.join(", ") || "전체 계열"} · ${establishments.join(", ") || "전체 설립"}${majorKeyword ? ` · 학과 낱말: ${majorKeyword}` : ""} — 조건에 맞는 ${total.toLocaleString("ko-KR")}개 전형 중 ${displayed}개 표시 · ${sortLabel}`;
    updateFavoriteButtons();
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    const grade = parseGrade($("grade").value);
    if (grade === null) {
      $("form-error").textContent = "내신 평균 등급을 1.0~9.0 사이의 숫자로 입력해 주세요.";
      $("grade").focus();
      return;
    }
    $("form-error").textContent = "";
    lastGrade = grade;
    const selected = name => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map(input => input.value);
    lastConditions = { grade, regions: selected("region"), categories: selected("category"), majorKeyword: $("major-keyword").value.trim(), establishments: selected("establishment") };
    renderRecommendations();
  });
  $("sort-order").addEventListener("change", () => {
    if (lastConditions) renderRecommendations();
  });
  form.addEventListener("reset", () => {
    lastGrade = null;
    lastConditions = null;
    $("sort-order").value = "distance";
    $("form-error").textContent = "";
    $("result-summary").textContent = "내신 등급을 입력하고 추천받기를 눌러 주세요.";
    for (const key of ["safe", "match", "reach"]) {
      $(`${key}-count`).textContent = "0";
      showEmpty($(`${key}-list`), "추천 결과가 여기에 표시됩니다.");
    }
  });
  renderFavorites();
  updateFavoriteButtons();
}

if (typeof document !== "undefined") initializeApp();
