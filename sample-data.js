"use strict";

// 학습 및 화면 제작에 사용하는 예시 데이터입니다.
// 모든 대학명과 컷70 값은 가상이며, 실제 입시 자료가 아닙니다.
// cut70: 연습용 최종 등록자 70% 지점의 내신 등급을 가정한 값입니다.

const SAMPLE_MAJORS = [
  {
    name: "컴퓨터공학과",
    category: "공학계열",
    careers: ["소프트웨어 개발자", "정보보안 전문가", "데이터 엔지니어"],
    description: "프로그래밍과 컴퓨터의 원리를 배우고, 기술로 일상의 문제를 해결하는 방법을 공부합니다.",
  },
  {
    name: "경영학과",
    category: "사회계열",
    careers: ["경영 컨설턴트", "마케팅 기획자", "인사 담당자"],
    description: "조직의 운영과 마케팅, 회계 등을 배우며 사람과 자원을 효과적으로 연결하는 방법을 공부합니다.",
  },
  {
    name: "간호학과",
    category: "의약계열",
    careers: ["간호사", "보건교사", "연구간호사"],
    description: "인체와 건강에 대한 지식을 바탕으로 환자를 돌보고 건강을 증진하는 간호 이론과 실무를 배웁니다.",
  },
  {
    name: "시각디자인학과",
    category: "예체능계열",
    careers: ["그래픽 디자이너", "브랜드 디자이너", "UI·UX 디자이너"],
    description: "색채, 이미지, 타이포그래피를 활용해 생각과 정보를 시각적으로 전달하는 방법을 배웁니다.",
  },
  {
    name: "심리학과",
    category: "사회계열",
    careers: ["상담심리 전문가", "심리 연구원", "소비자 행동 분석가"],
    description: "사람의 마음과 행동을 과학적으로 탐구하고, 개인과 사회를 이해하는 다양한 관점을 배웁니다.",
  },
];

const SAMPLE_UNIVERSITIES = [
  { university: "한빛미래대학교", region: "서울", major: "컴퓨터공학과", category: "공학계열", cut70: 2.8 },
  { university: "푸른바다대학교", region: "부산", major: "경영학과", category: "사회계열", cut70: 3.6 },
  { university: "새봄누리대학교", region: "경기", major: "간호학과", category: "의약계열", cut70: 2.9 },
  { university: "다온예술대학교", region: "서울", major: "시각디자인학과", category: "예체능계열", cut70: 3.4 },
  { university: "마음나래대학교", region: "대전", major: "심리학과", category: "사회계열", cut70: 3.2 },
  { university: "별빛창의대학교", region: "대구", major: "컴퓨터공학과", category: "공학계열", cut70: 4.1 },
  { university: "온새미로대학교", region: "광주", major: "경영학과", category: "사회계열", cut70: 4.3 },
  { university: "해솔배움대학교", region: "부산", major: "간호학과", category: "의약계열", cut70: 3.7 },
];
