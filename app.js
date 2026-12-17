"use strict";

// Classic scripts share ADMISSIONS and UNIV_INFO without fetch or a server.
const tabs = Array.from(document.querySelectorAll('[role="tab"]'));

function activateTab(selectedTab, moveFocus = false) {
  for (const tab of tabs) {
    const active = tab === selectedTab;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !active;
  }
  if (moveFocus) selectedTab.focus();
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => activateTab(tab));
  tab.addEventListener("keydown", (event) => {
    let nextIndex;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabs.length - 1;
    else return;
    event.preventDefault();
    activateTab(tabs[nextIndex], true);
  });
});

// Each grade is anchored at the midpoint of its cumulative percentile band.
function percentileMidpoints(cumulative) {
  return cumulative.map((end, index) => ((cumulative[index - 1] || 0) + end) / 2);
}

function interpolate(value, xs, ys) {
  if (value <= xs[0]) return ys[0];
  if (value >= xs[xs.length - 1]) return ys[ys.length - 1];
  const right = xs.findIndex(x => x >= value);
  const ratio = (value - xs[right - 1]) / (xs[right] - xs[right - 1]);
  return ys[right - 1] + ratio * (ys[right] - ys[right - 1]);
}

function convertFiveToNine(grade) {
  const fiveMidpoints = percentileMidpoints([10, 34, 66, 90, 100]);
  const nineMidpoints = percentileMidpoints([4, 11, 23, 40, 60, 77, 89, 96, 100]);
  const percentile = interpolate(grade, [1, 2, 3, 4, 5], fiveMidpoints);
  return interpolate(percentile, nineMidpoints, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
}

function classifyAdmission(grade, cutoff) {
  if (!Number.isFinite(cutoff) || cutoff < 1 || cutoff > 9) return null;
  const advantage = cutoff - grade;
  // Tolerance preserves decimal boundaries such as 3.2 versus 3.7.
  const epsilon = 1e-10;
  if (advantage >= 0.5 - epsilon) return "안정";
  if (advantage >= -0.5 - epsilon) return "적정";
  if (advantage >= -1 - epsilon) return "도전";
  return null;
}

const recommendForm = document.getElementById("recommend-form");
const gradeSystem = document.getElementById("grade-system");
const gradeInput = document.getElementById("average-grade");
let recommendedUniversity = "";
const majorSearch = document.getElementById("major-search");
const establishment = document.getElementById("establishment");
const sortOrder = document.getElementById("sort-order");
const selectedRegions = new Set();
const regionContainer = document.getElementById("region-chips");
const regions = [...new Set(ADMISSIONS.map(row => row.지역).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko"));

// Editable keyword lists. Matching is against the admission's 모집단위 only.
const INTERESTS = {
  "컴퓨터·AI": { icon: "💻", keywords: ["컴퓨터", "소프트웨어", "인공지능", "데이터", "정보보호", "사이버보안", "AI", "프로그래밍"] },
  "기계·전자": { icon: "🤖", keywords: ["기계", "전자", "전기", "로봇", "반도체", "메카트로닉스", "자동차", "모빌리티"] },
  "의료·건강": { icon: "🩺", keywords: ["의학", "의예", "간호", "약학", "약과학", "치의", "치위생", "보건", "물리치료", "작업치료", "임상병리", "응급구조", "재활", "방사선"] },
  "교육": { icon: "🧑‍🏫", keywords: ["교육", "사범", "교직", "유아"] },
  "경영·경제": { icon: "💰", keywords: ["경영", "경제", "회계", "세무", "금융", "무역", "통상", "마케팅"] },
  "디자인·미술": { icon: "🎨", keywords: ["디자인", "미술", "조형", "회화", "공예", "시각", "패션", "웹툰", "애니메이션"] },
  "미디어·방송": { icon: "🎬", keywords: ["미디어", "방송", "영상", "영화", "언론", "광고", "홍보", "콘텐츠", "신문"] },
  "외국어·국제": { icon: "🌏", keywords: ["영어", "영문", "중국", "중어", "일본", "일어", "독어", "독일", "불어", "프랑스", "스페인", "러시아", "외국어", "국제", "통번역", "글로벌"] },
  "사회·심리": { icon: "🤝", keywords: ["사회", "심리", "상담", "복지", "가족", "아동", "청소년"] },
  "법·행정": { icon: "⚖️", keywords: ["법학", "법무", "행정", "경찰", "정치", "정책", "공공", "소방"] },
  "자연·과학": { icon: "🔬", keywords: ["수학", "통계", "물리", "화학", "생명", "생물", "지구", "천문", "과학"] },
  "환경·에너지": { icon: "🌱", keywords: ["환경", "에너지", "자원", "신재생", "기후", "산림", "생태"] },
  "건축·도시": { icon: "🏙️", keywords: ["건축", "도시", "토목", "건설", "조경", "공간", "부동산"] },
  "문화·예술·체육": { icon: "🎭", keywords: ["문화", "예술", "음악", "공연", "연극", "무용", "체육", "스포츠", "운동", "실용음악"] },
  "식품·생명·동물": { icon: "🐾", keywords: ["식품", "영양", "조리", "생명", "바이오", "농업", "원예", "동물", "수의", "반려", "축산", "수산"] }
};

const SUBJECTS = {
  "국어": ["국어", "국문", "문예", "문학", "작문", "언어"],
  "수학": ["수학", "통계", "데이터", "금융", "보험", "산업공학"],
  "영어": ["영어", "영문", "통번역", "국제", "글로벌"],
  "사회": ["사회", "정치", "행정", "경제", "경영", "법학", "복지", "지리"],
  "역사": ["역사", "사학", "고고", "문화재", "인류", "박물관"],
  "물리": ["물리", "기계", "전자", "전기", "반도체", "항공", "로봇"],
  "화학": ["화학", "화공", "신소재", "재료", "고분자", "약학"],
  "생명과학": ["생명", "생물", "바이오", "의학", "의예", "간호", "약학", "식품", "동물", "수의"],
  "지구과학": ["지구", "지질", "천문", "대기", "해양", "환경", "기후", "자원"],
  "정보": ["컴퓨터", "소프트웨어", "데이터", "인공지능", "정보보호", "사이버", "프로그래밍", "AI"],
  "미술": ["미술", "디자인", "조형", "회화", "공예", "애니메이션", "웹툰"],
  "음악": ["음악", "성악", "기악", "작곡", "피아노", "관현악", "국악"],
  "체육": ["체육", "스포츠", "운동", "태권도", "무도", "레저", "건강"]
};

const EXPERIENCES = [
  { label: "코딩", words: ["코딩", "프로그래밍", "개발", "파이썬", "python"], keywords: ["컴퓨터", "소프트웨어", "프로그래밍", "데이터", "인공지능", "AI"] },
  { label: "로봇", words: ["로봇", "아두이노", "메이커"], keywords: ["로봇", "기계", "전자", "메카트로닉스"] },
  { label: "봉사", words: ["봉사", "나눔"], keywords: ["복지", "사회", "간호", "보건", "교육", "상담"] },
  { label: "의료", words: ["의료", "간호", "병원", "응급"], keywords: ["의학", "의예", "간호", "보건", "응급", "치료"] },
  { label: "교육", words: ["멘토링", "교육", "가르치기", "또래교사", "학습지도"], keywords: ["교육", "사범", "유아", "아동"] },
  { label: "경영", words: ["창업", "경영", "경제", "주식", "마케팅", "회계"], keywords: ["경영", "경제", "금융", "회계", "마케팅", "무역"] },
  { label: "미술·디자인", words: ["미술", "그림", "디자인", "웹툰", "일러스트"], keywords: ["미술", "디자인", "조형", "회화", "웹툰", "애니메이션"] },
  { label: "영상·방송", words: ["영상", "방송", "영화", "유튜브", "사진", "신문"], keywords: ["영상", "방송", "영화", "미디어", "사진", "언론", "콘텐츠"] },
  { label: "외국어", words: ["영어", "외국어", "번역", "국제교류", "중국어", "일본어"], keywords: ["영어", "영문", "외국어", "통번역", "국제", "중국", "일본", "글로벌"] },
  { label: "독서·글쓰기", words: ["독서", "글쓰기", "문예", "시쓰기", "소설"], keywords: ["국어", "국문", "문예", "문학", "언어", "인문"] },
  { label: "토론", words: ["토론", "학생회", "모의국회", "모의재판"], keywords: ["정치", "행정", "법학", "사회", "정책"] },
  { label: "상담", words: ["상담", "심리", "또래상담"], keywords: ["심리", "상담", "복지", "청소년"] },
  { label: "실험·탐구", words: ["실험", "과학탐구", "과학동아리"], keywords: ["과학", "화학", "물리", "생명", "생물", "신소재"] },
  { label: "환경", words: ["환경", "재활용", "기후", "생태", "플로깅"], keywords: ["환경", "에너지", "기후", "생태", "산림"] },
  { label: "건축", words: ["건축", "도시", "모형제작"], keywords: ["건축", "도시", "토목", "조경", "공간"] },
  { label: "공연·음악", words: ["공연", "연극", "밴드", "합창", "악기", "음악", "댄스", "무용"], keywords: ["공연", "연극", "음악", "기악", "성악", "무용", "예술"] },
  { label: "운동", words: ["운동", "체육", "축구", "농구", "야구", "수영", "태권도"], keywords: ["체육", "스포츠", "운동", "태권도", "레저"] },
  { label: "동물", words: ["동물", "반려", "유기견"], keywords: ["동물", "반려", "수의", "축산"] },
  { label: "요리", words: ["요리", "조리", "제과", "제빵", "영양"], keywords: ["조리", "식품", "영양", "외식", "제과", "제빵"] },
  { label: "데이터", words: ["데이터", "통계", "설문조사"], keywords: ["데이터", "통계", "컴퓨터", "산업공학"] }
];

function normalizeKeyword(value) {
  return String(value || "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

function scoreCompatibility(major, interests, subjects, experience) {
  const name = normalizeKeyword(major);
  const matches = keywords => keywords.some(keyword => name.includes(normalizeKeyword(keyword)));
  const interestMatches = [...interests].filter(label => INTERESTS[label] && matches(INTERESTS[label].keywords));
  const subjectMatches = [...subjects].filter(label => SUBJECTS[label] && matches(SUBJECTS[label]));
  const activity = normalizeKeyword(experience);
  const experienceMatches = EXPERIENCES.filter(entry => entry.words.some(word => activity.includes(normalizeKeyword(word))) && matches(entry.keywords));
  const score = (interestMatches.length ? 3 : 0) + (subjectMatches.length ? 2 : 0) + (experienceMatches.length ? 1.5 : 0);
  const reasons = [];
  if (interestMatches.length) reasons.push(`관심 ${interestMatches.join("·")} +3`);
  if (subjectMatches.length) reasons.push(`과목 ${subjectMatches.join("·")} +2`);
  if (experienceMatches.length) reasons.push(`경험 ${experienceMatches.map(entry => entry.label).join("·")} +1.5`);
  return { score, percent: Math.round(score / 6.5 * 1000) / 10, reasons };
}

const selectedInterests = new Set();
const selectedSubjects = new Set();
const experienceInput = document.getElementById("experience");
function mountChoiceChips(containerId, choices, selection) {
  const container = document.getElementById(containerId);
  choices.forEach(([key, label]) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "region-chip";
    chip.dataset.choice = key;
    chip.textContent = label;
    chip.setAttribute("aria-pressed", "false");
    chip.addEventListener("click", () => {
      if (selection.has(key)) selection.delete(key);
      else selection.add(key);
      chip.setAttribute("aria-pressed", String(selection.has(key)));
    });
    container.append(chip);
  });
}
mountChoiceChips("interest-chips", Object.entries(INTERESTS).map(([label, entry]) => [label, `${entry.icon} ${label}`]), selectedInterests);
mountChoiceChips("subject-chips", Object.keys(SUBJECTS).map(label => [label, label]), selectedSubjects);

regions.forEach(region => {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "region-chip";
  chip.dataset.choice = region;
  chip.textContent = region === "전남광주" ? "전남·광주" : region;
  chip.setAttribute("aria-pressed", "false");
  chip.addEventListener("click", () => {
    if (selectedRegions.has(region)) selectedRegions.delete(region);
    else selectedRegions.add(region);
    chip.setAttribute("aria-pressed", String(selectedRegions.has(region)));
  });
  regionContainer.append(chip);
});

gradeSystem.addEventListener("change", () => {
  gradeInput.max = gradeSystem.value;
  document.getElementById("grade-help").textContent = `1.0~${gradeSystem.value}.0 사이의 등급을 입력해 주세요.`;
  if (gradeInput.value) gradeInput.reportValidity();
});

function formatNumber(value) {
  return Number.isFinite(value) ? value.toLocaleString("ko-KR", { maximumFractionDigits: 2 }) : "정보 없음";
}

function createAdmissionCard(row) {
  const card = document.createElement("article");
  card.className = "admission-card";
  card.append(createFavoriteButton(admissionFavoriteId(row)));
  const university = document.createElement("h4");
  university.textContent = row.대학명;
  const major = document.createElement("p");
  major.className = "major-name";
  major.textContent = row.모집단위 || "모집단위 정보 없음";
  const meta = document.createElement("p");
  meta.className = "card-meta";
  meta.textContent = [row.지역, row.설립, row.전형명].filter(Boolean).join(" · ");
  const details = document.createElement("dl");
  for (const [label, value] of [
    ["70% 컷", `${formatNumber(row.컷70)}등급`],
    ["경쟁률", row.경쟁률 === null ? "정보 없음" : `${formatNumber(row.경쟁률)} : 1`],
    ["모집인원", row.모집인원 === null ? "정보 없음" : `${formatNumber(row.모집인원)}명`]
  ]) {
    const pair = document.createElement("div");
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = label;
    description.textContent = value;
    pair.append(term, description);
    details.append(pair);
  }
  card.append(university, major, meta, details);
  const fit = row.compatibility;
  const matchBox = document.createElement("div");
  matchBox.className = "compatibility";
  const matchLabel = document.createElement("p");
  matchLabel.className = "match-label";
  matchLabel.textContent = `어울림 ${fit.percent}%`;
  const meter = document.createElement("progress");
  meter.max = 100;
  meter.value = fit.percent;
  meter.setAttribute("aria-label", `어울림 ${fit.percent}%`);
  const reason = document.createElement("p");
  reason.className = "match-reason";
  reason.textContent = fit.reasons.length ? fit.reasons.join(" · ") : "관심 조건을 입력하면 어울림을 계산해요.";
  matchBox.append(matchLabel, meter, reason);
  card.append(matchBox);
  return card;
}

function renderResultColumn(label, rows, index) {
  const column = document.createElement("section");
  column.className = `result-column result-type-${index}`;
  const title = document.createElement("h3");
  title.textContent = `${label} · ${rows.length.toLocaleString("ko-KR")}개`;
  column.append(title);
  const cards = document.createElement("div");
  cards.className = "card-list";
  column.append(cards);
  const more = document.createElement("button");
  more.type = "button";
  more.className = "more-button";
  let visible = 0;
  function showMore() {
    const end = Math.min(visible + 10, rows.length);
    rows.slice(visible, end).forEach(row => cards.append(createAdmissionCard(row)));
    visible = end;
    more.hidden = visible >= rows.length;
    more.textContent = `더 보기 (${visible.toLocaleString("ko-KR")} / ${rows.length.toLocaleString("ko-KR")})`;
    more.setAttribute("aria-label", `${label} 결과 더 보기, ${rows.length - visible}개 남음`);
  }
  more.addEventListener("click", showMore);
  if (!rows.length) {
    const empty = document.createElement("p");
    empty.className = "empty-results";
    empty.textContent = "조건에 맞는 전형이 없어요. 등급·지역·관심 조건을 바꿔 보세요.";
    cards.append(empty);
  }
  showMore();
  column.append(more);
  return column;
}

function matchesEstablishment(row, filter) {
  if (filter === "public") return ["국립", "공립", "국립대법인"].includes(row.설립);
  if (filter === "private") return row.설립 === "사립";
  return true;
}

function compareRecommendations(a, b, grade, order) {
  let difference = 0;
  if (order === "competition") difference = (a.경쟁률 ?? Infinity) - (b.경쟁률 ?? Infinity);
  else if (order === "capacity") difference = (b.모집인원 ?? -Infinity) - (a.모집인원 ?? -Infinity);
  else if (order === "compatibility") difference = b.compatibility.score - a.compatibility.score;
  return difference || Math.abs(a.컷70 - grade) - Math.abs(b.컷70 - grade) || a.대학명.localeCompare(b.대학명, "ko");
}

function getTopMajors(candidates) {
  const majors = new Map();
  for (const row of candidates) {
    if (!row.모집단위 || row.compatibility.score <= 0) continue;
    if (!majors.has(row.모집단위)) majors.set(row.모집단위, { name: row.모집단위, percent: row.compatibility.percent, universities: new Set() });
    const entry = majors.get(row.모집단위);
    entry.percent = Math.max(entry.percent, row.compatibility.percent);
    entry.universities.add(row.대학명);
  }
  return [...majors.values()].sort((a, b) => b.percent - a.percent || b.universities.size - a.universities.size || a.name.localeCompare(b.name, "ko")).slice(0, 5);
}

function renderTopMajors(candidates, useCompatibility) {
  const container = document.getElementById("top-major-chips");
  container.replaceChildren();
  const top = getTopMajors(candidates);
  for (const entry of top) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "region-chip top-major-chip";
    chip.dataset.major = entry.name;
    chip.setAttribute("aria-pressed", String(normalizeKeyword(majorSearch.value) === normalizeKeyword(entry.name)));
    chip.textContent = `${entry.name} (${entry.universities.size}곳) · ${entry.percent}%`;
    chip.addEventListener("click", () => {
      majorSearch.value = entry.name;
      saveInputs();
      renderRecommendations();
    });
    container.append(chip);
  }
  if (!top.length) {
    const empty = document.createElement("p");
    empty.textContent = useCompatibility ? "조건에 맞는 학과가 없어요. 등급·지역·설립·관심 조건을 바꿔 보세요." : "분야·과목을 고르거나 경험을 적으면 나와 어울리는 학과를 보여 드려요.";
    container.append(empty);
  }
}

function renderRecommendations() {
  if (!recommendForm.reportValidity()) return false;
  const inputGrade = Number(gradeInput.value);
  if (!Number.isFinite(inputGrade) || inputGrade < 1 || inputGrade > Number(gradeSystem.value)) return false;
  const grade = gradeSystem.value === "5" ? convertFiveToNine(inputGrade) : inputGrade;
  const groups = { 안정: [], 적정: [], 도전: [] };
  const candidates = [];
  const search = normalizeKeyword(majorSearch.value.trim());
  const experience = experienceInput.value.trim();
  const useCompatibility = selectedInterests.size > 0 || selectedSubjects.size > 0 || experience.length > 0;
  for (const row of ADMISSIONS) {
    if (recommendedUniversity && row.대학명 !== recommendedUniversity) continue;
    if (selectedRegions.size && !selectedRegions.has(row.지역)) continue;
    if (!matchesEstablishment(row, establishment.value)) continue;
    const group = classifyAdmission(grade, row.컷70);
    if (!group) continue;
    const compatibility = scoreCompatibility(row.모집단위, selectedInterests, selectedSubjects, experience);
    if (useCompatibility && compatibility.score === 0) continue;
    const candidate = { ...row, compatibility };
    candidates.push(candidate);
    if (!search || normalizeKeyword(row.모집단위).includes(search)) groups[group].push(candidate);
  }
  renderTopMajors(candidates, useCompatibility);
  const columns = document.getElementById("result-columns");
  columns.replaceChildren();
  Object.entries(groups).forEach(([label, rows], index) => {
    rows.sort((a, b) => compareRecommendations(a, b, grade, sortOrder.value));
    columns.append(renderResultColumn(label, rows, index));
  });
  const conversionNote = document.getElementById("conversion-note");
  conversionNote.hidden = gradeSystem.value !== "5";
  conversionNote.textContent = gradeSystem.value === "5"
    ? `내 5등급제 ${formatNumber(inputGrade)}등급을 9등급제 ${formatNumber(grade)}등급으로 바꿔 비교했어요`
    : "";
  const total = Object.values(groups).reduce((sum, rows) => sum + rows.length, 0);
  const regionLabel = selectedRegions.size ? [...selectedRegions].join(" · ") : "전국";
  const sortDescription = sortOrder.selectedOptions[0].textContent;
  const conditions = [recommendedUniversity || null, regionLabel, establishment.selectedOptions[0].textContent, search ? `학과 ‘${majorSearch.value.trim()}’` : null].filter(Boolean).join(" · ");
  document.getElementById("result-summary").textContent = `${conditions} · 비교 등급 ${formatNumber(grade)} · 총 ${total.toLocaleString("ko-KR")}개 전형. 각 칸은 ${sortDescription}이에요.`;
  document.getElementById("recommend-results").hidden = false;
  return true;
}

function updateUniversityScope() {
  document.getElementById("university-scope").hidden = !recommendedUniversity;
  document.getElementById("university-scope-label").textContent = recommendedUniversity ? `${recommendedUniversity} 학과만 보고 있어요` : "";
}

function openUniversityRecommendations(name) {
  recommendedUniversity = name;
  updateUniversityScope();
  saveInputs();
  activateTab(document.getElementById("tab-recommend"), true);
  if (renderRecommendations()) {
    document.getElementById("university-scope").scrollIntoView({ block: "start" });
  } else {
    // Never leave results for a different university visible after switching.
    document.getElementById("recommend-results").hidden = true;
    gradeInput.focus();
  }
}

document.getElementById("clear-university-scope").addEventListener("click", () => {
  recommendedUniversity = "";
  updateUniversityScope();
  saveInputs();
  if (recommendForm.checkValidity()) renderRecommendations();
  document.querySelector(".primary-button").focus({ preventScroll: true });
});

const INPUT_STORAGE_KEY = "dream-university.recommendation.v1";
function saveInputs() {
  const state = {
    grade: gradeInput.value, system: gradeSystem.value,
    regions: [...selectedRegions], interests: [...selectedInterests], subjects: [...selectedSubjects],
    experience: experienceInput.value, search: majorSearch.value,
    establishment: establishment.value, sort: sortOrder.value,
    scopedUniversity: recommendedUniversity
  };
  try {
    localStorage.setItem(INPUT_STORAGE_KEY, JSON.stringify(state));
    document.getElementById("storage-note").hidden = true;
  } catch {
    document.getElementById("storage-note").hidden = false;
  }
}

function restoreInputs() {
  try {
    const state = JSON.parse(localStorage.getItem(INPUT_STORAGE_KEY));
    if (!state || typeof state !== "object" || Array.isArray(state)) return;
    if (typeof state.scopedUniversity === "string" && ADMISSIONS.some(row => row.대학명 === state.scopedUniversity)) recommendedUniversity = state.scopedUniversity;
    if (["5", "9"].includes(state.system)) gradeSystem.value = state.system;
    if (typeof state.grade === "string" && state.grade.length <= 30) gradeInput.value = state.grade;
    if (typeof state.experience === "string") experienceInput.value = state.experience.slice(0, 500);
    if (typeof state.search === "string") majorSearch.value = state.search.slice(0, 100);
    if (["all", "public", "private"].includes(state.establishment)) establishment.value = state.establishment;
    if (["compatibility", "distance", "competition", "capacity"].includes(state.sort)) sortOrder.value = state.sort;
    for (const [key, allowed, selection, containerId] of [
      ["regions", regions, selectedRegions, "region-chips"],
      ["interests", Object.keys(INTERESTS), selectedInterests, "interest-chips"],
      ["subjects", Object.keys(SUBJECTS), selectedSubjects, "subject-chips"]
    ]) {
      if (Array.isArray(state[key])) state[key].filter(value => allowed.includes(value)).forEach(value => selection.add(value));
      document.querySelectorAll(`#${containerId} button`).forEach(chip => chip.setAttribute("aria-pressed", String(selection.has(chip.dataset.choice))));
    }
  } catch {
    // Ignore damaged or unavailable storage; keep the form usable.
  }
  gradeInput.max = gradeSystem.value;
  document.getElementById("grade-help").textContent = `1.0~${gradeSystem.value}.0 사이의 등급을 입력해 주세요.`;
}

recommendForm.addEventListener("input", saveInputs);
recommendForm.addEventListener("change", saveInputs);
// Chip handlers run before this bubbling listener, so sets are already current.
recommendForm.addEventListener("click", saveInputs);
recommendForm.addEventListener("submit", event => {
  event.preventDefault();
  saveInputs();
  renderRecommendations();
});

// One card per admission university, with distinct major names counted once.
function buildUniversityCatalog(admissions, info) {
  const catalog = new Map();
  for (const row of admissions) {
    if (!row.대학명) continue;
    if (!catalog.has(row.대학명)) catalog.set(row.대학명, {
      name: row.대학명, regions: new Set(), establishment: row.설립,
      majors: new Set(), info: info[row.대학명] || {}
    });
    const university = catalog.get(row.대학명);
    if (row.지역) university.regions.add(row.지역);
    if (row.모집단위) university.majors.add(row.모집단위);
  }
  return [...catalog.values()];
}

const UNIVERSITY_METRICS = [
  { key: "신입생경쟁률", label: "📈 신입생 경쟁률", max: 20, unit: " : 1", type: "competition" },
  { key: "취업률", label: "💼 취업률", max: 100, unit: "%", type: "employment" },
  { key: "등록금", label: "💳 평균 등록금", max: 1000, unit: "만원", type: "tuition" },
  { key: "장학금", label: "🎁 1인 장학금", max: 800, unit: "만원", type: "scholarship" },
  { key: "기숙사수용률", label: "🛏️ 기숙사 수용률", max: 100, unit: "%", type: "dormitory" }
];
const universityCatalog = buildUniversityCatalog(ADMISSIONS, UNIV_INFO);
const exploreRegions = new Set(["부산"]);
const universitySearch = document.getElementById("university-search");
const exploreEstablishment = document.getElementById("explore-establishment");
const exploreSort = document.getElementById("explore-sort");
const exploreRegionContainer = document.getElementById("explore-region-chips");

function compareUniversities(a, b, order) {
  const metric = UNIVERSITY_METRICS.find(item => item.type === order);
  if (metric) {
    const left = a.info[metric.key];
    const right = b.info[metric.key];
    const leftKnown = Number.isFinite(left);
    const rightKnown = Number.isFinite(right);
    if (leftKnown !== rightKnown) return leftKnown ? -1 : 1;
    if (leftKnown && left !== right) return order === "tuition" ? left - right : right - left;
  }
  return a.name.localeCompare(b.name, "ko");
}

function createUniversityCard(university) {
  const card = document.createElement("article");
  card.className = "university-card";
  card.dataset.university = university.name;
  card.append(createFavoriteButton(universityFavoriteId(university.name)));
  const title = document.createElement("h3");
  title.textContent = `🏛️ ${university.name}`;
  const tags = document.createElement("div");
  tags.className = "university-tags";
  const studentCount = Number.isFinite(university.info.재학생) ? `${formatNumber(university.info.재학생)}명` : "정보 없음";
  for (const text of [
    `📍 ${[...university.regions].join(" · ")}`, `🏫 ${university.establishment || "정보 없음"}`,
    `👥 재학생 ${studentCount}`, `📚 모집단위 ${university.majors.size}개`
  ]) {
    const tag = document.createElement("span");
    tag.textContent = text;
    tags.append(tag);
  }
  card.append(title, tags);
  const metrics = document.createElement("div");
  metrics.className = "university-metrics";
  for (const metric of UNIVERSITY_METRICS) {
    const value = university.info[metric.key];
    const known = Number.isFinite(value);
    const item = document.createElement("div");
    item.className = `university-metric metric-${metric.type}`;
    item.dataset.metric = metric.key;
    const heading = document.createElement("div");
    heading.className = "metric-heading";
    const label = document.createElement("span");
    label.textContent = metric.label;
    const number = document.createElement("strong");
    number.className = known ? "metric-value" : "metric-value missing-value";
    number.textContent = known ? `${formatNumber(value)}${metric.unit}` : "정보 없음";
    heading.append(label, number);
    item.append(heading);
    if (known) {
      const bar = document.createElement("progress");
      bar.max = metric.max;
      bar.value = Math.min(metric.max, Math.max(0, value));
      bar.setAttribute("aria-label", metric.label);
      bar.setAttribute("aria-valuetext", `${formatNumber(value)}${metric.unit}, 막대 최대 ${metric.max}${metric.unit}`);
      item.append(bar);
    }
    metrics.append(item);
  }
  card.append(metrics);
  const recommend = document.createElement("button");
  recommend.type = "button";
  recommend.className = "university-recommend-button";
  recommend.textContent = "🎯 이 대학 학과 추천";
  recommend.setAttribute("aria-label", `${university.name} 이 대학 학과 추천`);
  recommend.addEventListener("click", () => openUniversityRecommendations(university.name));
  card.append(recommend);
  return card;
}

function renderUniversities() {
  const query = normalizeKeyword(universitySearch.value.trim());
  const filtered = universityCatalog.filter(university =>
    (!query || normalizeKeyword(university.name).includes(query)) &&
    (!exploreRegions.size || [...university.regions].some(region => exploreRegions.has(region))) &&
    (!document.getElementById("explore-favorites-only").checked || isFavoriteUniversity(university.name)) &&
    matchesEstablishment({ 설립: university.establishment }, exploreEstablishment.value)
  ).sort((a, b) => compareUniversities(a, b, exploreSort.value));
  document.getElementById("university-count").textContent = `🎓 ${filtered.length}개 대학`;
  document.getElementById("university-cards").replaceChildren(...filtered.map(createUniversityCard));
  document.getElementById("university-empty").hidden = filtered.length > 0;
}

for (const region of ["전체", ...regions]) {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "region-chip";
  chip.dataset.region = region;
  chip.textContent = region === "전남광주" ? "전남·광주" : region;
  chip.setAttribute("aria-pressed", String(exploreRegions.has(region)));
  chip.addEventListener("click", () => {
    if (region === "전체") exploreRegions.clear();
    else if (exploreRegions.has(region)) exploreRegions.delete(region);
    else exploreRegions.add(region);
    for (const button of exploreRegionContainer.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.region === "전체" ? exploreRegions.size === 0 : exploreRegions.has(button.dataset.region)));
    }
    renderUniversities();
  });
  exploreRegionContainer.append(chip);
}
universitySearch.addEventListener("input", renderUniversities);
exploreEstablishment.addEventListener("change", renderUniversities);
exploreSort.addEventListener("change", renderUniversities);
document.getElementById("explore-form").addEventListener("submit", event => {
  event.preventDefault();
  renderUniversities();
});

// Store source identifiers, then resolve values from the original datasets.
const FAVORITES_STORAGE_KEY = "dream-university.favorites.v1";
function admissionFavoriteId(row) {
  return "admission:" + JSON.stringify([row.대학명, row.지역, row.설립, row.전형명, row.모집단위, row.계열, row.모집인원, row.경쟁률, row.컷50, row.컷70]);
}
function universityFavoriteId(name) { return "university:" + name; }
const favoriteCatalog = new Map();
for (const row of ADMISSIONS) favoriteCatalog.set(admissionFavoriteId(row), { kind: "admission", name: row.대학명, row });
for (const university of universityCatalog) favoriteCatalog.set(universityFavoriteId(university.name), { kind: "university", name: university.name, university });
const favoriteIds = new Set();
const comparisonIds = new Set();

function isFavoriteUniversity(name) {
  return [...favoriteIds].some(id => favoriteCatalog.get(id)?.name === name);
}

function restoreFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY));
    if (!saved || typeof saved !== "object") return;
    if (Array.isArray(saved.ids)) saved.ids.filter(id => typeof id === "string" && favoriteCatalog.has(id)).forEach(id => favoriteIds.add(id));
    if (Array.isArray(saved.compare)) saved.compare.filter(id => favoriteIds.has(id)).slice(0, 3).forEach(id => comparisonIds.add(id));
  } catch { /* A damaged or unavailable store must not stop the app. */ }
}

function saveFavorites() {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify({ ids: [...favoriteIds], compare: [...comparisonIds] }));
    document.getElementById("favorite-storage-note").hidden = true;
  } catch { document.getElementById("favorite-storage-note").hidden = false; }
}

function updateFavoriteButton(button) {
  const saved = favoriteIds.has(button.dataset.favoriteId);
  const entry = favoriteCatalog.get(button.dataset.favoriteId);
  const detail = entry.kind === "admission" ? `${entry.name} ${entry.row.모집단위} ${entry.row.전형명}` : entry.name;
  button.setAttribute("aria-pressed", String(saved));
  button.setAttribute("aria-label", `${detail} 관심 목록 ${saved ? "해제" : "추가"}`);
  button.title = saved ? "관심 목록에서 해제" : "관심 목록에 추가";
  button.textContent = saved ? "⭐" : "☆";
}

function createFavoriteButton(id) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "favorite-button";
  button.dataset.favoriteId = id;
  updateFavoriteButton(button);
  button.addEventListener("click", () => {
    if (favoriteIds.has(id)) { favoriteIds.delete(id); comparisonIds.delete(id); }
    else favoriteIds.add(id);
    onFavoritesChanged();
  });
  return button;
}

function onFavoritesChanged() {
  saveFavorites();
  document.querySelectorAll(".favorite-button").forEach(updateFavoriteButton);
  renderFavorites();
  if (document.getElementById("explore-favorites-only").checked) renderUniversities();
}

function renderFavorites() {
  document.getElementById("favorites-count").textContent = `⭐ 관심 목록 ${favoriteIds.size}개`;
  document.getElementById("favorites-empty").hidden = favoriteIds.size > 0;
  const list = document.getElementById("favorites-list");
  list.replaceChildren();
  for (const id of favoriteIds) {
    const entry = favoriteCatalog.get(id);
    const card = document.createElement("article");
    card.className = "favorite-item";
    const label = document.createElement("label");
    label.className = "compare-choice";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.dataset.compareId = id;
    checkbox.checked = comparisonIds.has(id);
    checkbox.setAttribute("aria-label", `${entry.name}${entry.row ? ` ${entry.row.모집단위} ${entry.row.전형명}` : " 대학 정보"} 비교 선택`);
    const text = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = `🏛️ ${entry.name}`;
    const detail = document.createElement("span");
    detail.className = "favorite-detail";
    detail.textContent = entry.kind === "admission" ? `📚 ${entry.row.모집단위} · ${entry.row.전형명} · 📍 ${entry.row.지역}` : `🏫 대학 전체 정보 · 📍 ${[...entry.university.regions].join(" · ")}`;
    text.append(title, detail);
    label.append(checkbox, text);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked && comparisonIds.size < 3) comparisonIds.add(id);
      else if (!checkbox.checked) comparisonIds.delete(id);
      else checkbox.checked = false;
      saveFavorites();
      updateComparisonChoices();
      renderComparison();
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-favorite";
    remove.textContent = "해제";
    remove.setAttribute("aria-label", `${entry.name}${entry.row ? ` ${entry.row.모집단위} ${entry.row.전형명}` : ""} 관심 해제`);
    remove.addEventListener("click", () => { favoriteIds.delete(id); comparisonIds.delete(id); onFavoritesChanged(); });
    card.append(label, remove);
    list.append(card);
  }
  updateComparisonChoices();
  renderComparison();
}

function updateComparisonChoices() {
  document.getElementById("compare-count").textContent = `비교 선택 ${comparisonIds.size} / 3${comparisonIds.size === 3 ? " · 최대 3개 선택됨" : ""}`;
  document.querySelectorAll("[data-compare-id]").forEach(input => {
    input.checked = comparisonIds.has(input.dataset.compareId);
    input.disabled = comparisonIds.size >= 3 && !input.checked;
  });
}

const COMPARISON_METRICS = [
  { key: "모집인원", label: "👥 모집인원", unit: "명", admission: true },
  { key: "경쟁률", label: "📈 경쟁률", unit: " : 1", best: "min" },
  { key: "컷50", label: "📊 50% 컷", unit: "등급", admission: true },
  { key: "컷70", label: "🎯 70% 컷", unit: "등급", admission: true },
  { key: "취업률", label: "💼 취업률", unit: "%", best: "max" },
  { key: "등록금", label: "💳 연 등록금", unit: "만원", best: "min" },
  { key: "장학금", label: "🎁 1인 장학금", unit: "만원", best: "max" },
  { key: "기숙사수용률", label: "🛏️ 기숙사 수용률", unit: "%", best: "max" }
];

function comparisonValue(entry, metric) {
  if (metric.admission) return entry.kind === "admission" ? entry.row[metric.key] : null;
  if (metric.key === "경쟁률") return entry.kind === "admission" ? entry.row.경쟁률 : UNIV_INFO[entry.name]?.신입생경쟁률;
  return UNIV_INFO[entry.name]?.[metric.key];
}

function bestComparisonValue(values, direction) {
  const known = values.filter(Number.isFinite);
  if (!direction || known.length < 2) return null;
  return direction === "min" ? Math.min(...known) : Math.max(...known);
}

function renderComparison() {
  const entries = [...comparisonIds].map(id => favoriteCatalog.get(id));
  document.getElementById("comparison-empty").hidden = entries.length > 0;
  document.getElementById("comparison-wrapper").hidden = entries.length === 0;
  const table = document.getElementById("comparison-table");
  table.replaceChildren();
  if (!entries.length) return;
  const caption = document.createElement("caption");
  caption.textContent = `선택한 관심 대학·전형 ${entries.length}개 비교 · 대학 정보: 취업률 2025년, 나머지 2026년`;
  const head = document.createElement("thead");
  const header = document.createElement("tr");
  const corner = document.createElement("th");
  corner.scope = "col"; corner.textContent = "비교 항목"; header.append(corner);
  entries.forEach(entry => {
    const cell = document.createElement("th"); cell.scope = "col";
    const title = document.createElement("strong"); title.textContent = entry.name;
    const detail = document.createElement("span"); detail.className = "comparison-detail";
    detail.textContent = entry.kind === "admission" ? `${entry.row.모집단위} · ${entry.row.전형명}` : "대학 전체 정보";
    cell.append(title, detail); header.append(cell);
  });
  head.append(header);
  const body = document.createElement("tbody");
  for (const metric of COMPARISON_METRICS) {
    const row = document.createElement("tr");
    const label = document.createElement("th"); label.scope = "row"; label.textContent = metric.label; row.append(label);
    const values = entries.map(entry => comparisonValue(entry, metric));
    const best = bestComparisonValue(values, metric.best);
    values.forEach((value, index) => {
      const cell = document.createElement("td");
      cell.textContent = Number.isFinite(value) ? `${formatNumber(value)}${metric.unit}` : "정보 없음";
      if (best !== null && Number.isFinite(value) && Math.abs(value - best) < 1e-9) {
        const crown = document.createElement("span"); crown.className = "best-crown"; crown.textContent = " 👑"; crown.setAttribute("aria-label", "선택 항목 중 좋은 값");
        cell.append(crown); cell.classList.add("best-value");
      }
      if (metric.key === "경쟁률") {
        const scope = document.createElement("span"); scope.className = "comparison-detail";
        scope.textContent = entries[index].kind === "admission" ? "전형 기준" : "대학 전체 신입생 기준"; cell.append(scope);
      }
      row.append(cell);
    });
    body.append(row);
  }
  table.append(caption, head, body);
}

restoreFavorites();
restoreInputs();
updateUniversityScope();
if (gradeInput.value && recommendForm.checkValidity()) renderRecommendations();
renderUniversities();
renderFavorites();
document.getElementById("explore-favorites-only").addEventListener("change", renderUniversities);
