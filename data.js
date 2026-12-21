// My Study Planner - Default Data, 105+ Encouragement Messages, Verified EBS Links

const MSP_QUOTES = [
  "오늘의 노력이 내일의 실력이 돼.",
  "너의 속도로 충분히 잘하고 있어.",
  "꾸준함은 생각보다 큰 힘을 가지고 있어.",
  "작은 노력들이 모여 큰 변화를 만들어.",
  "어제보다 조금 더 알게 된 오늘.",
  "완벽하지 않아도 괜찮아.",
  "조금씩 나아가는 너를 응원해.",
  "노력한 시간은 너에게 남아 있어.",
  "모르는 것을 알아가는 게 공부야.",
  "다른 사람과 비교하지 않아도 돼.",
  "오늘도 스스로와의 약속을 지켰네.",
  "어려운 걸 만나면 천천히 생각해도 괜찮아.",
  "스스로 해냈다는 사실을 기억해.",
  "너에게는 너만의 속도가 있어.",
  "오늘 배운 것은 언젠가 너의 힘이 될 거야.",
  "한 페이지의 집중이 하루를 단단하게 만들어.",
  "실수는 더 잘 이해하기 위한 힌트일 뿐이야.",
  "지금 고민하는 시간이 실력이 자라는 순간이야.",
  "조급해하지 않고 차근차근 가는 게 제일 빨라.",
  "책상에 앉은 것만으로도 이미 절반은 시작했어.",
  "오늘 이해한 한 문장이 다음 단원의 열쇠가 돼.",
  "스스로 계획을 세우고 지키는 힘은 정말 멋져.",
  "잠깐 막혀도 다시 읽어보면 길이 보일 거야.",
  "남들보다 빠르기보다 나답게 꾸준히 가는 게 중요해.",
  "오늘 체크한 한 칸이 쌓여서 큰 자신감이 돼.",
  "모르는 문제를 표시해 둔 것도 훌륭한 공부야.",
  "질문할 내용을 정리하는 순간 이미 공부가 시작됐어.",
  "하루에 한 걸음씩만 가도 방학 끝엔 멀리 가 있을 거야.",
  "어려운 개념은 여러 번 만나면 자연스럽게 익숙해져.",
  "내가 정한 순서대로 해내는 기분은 꽤 뿌듯하지.",
  "지금의 성실함이 중학교 생활의 든든한 바탕이 될 거야.",
  "한 번에 다 알 필요 없어, 오늘 볼 만큼만 보면 돼.",
  "고민하고 찾아본 흔적이 진짜 실력으로 남아.",
  "오늘 컨디션에 맞춰 속도를 조절하는 것도 실력이야.",
  "작은 성취감이 모여 공부하는 즐거움을 만들어줘.",
  "틀린 문제를 다시 보는 용기가 가장 큰 성장으로 이어져.",
  "차분하게 한 문제씩 풀어나가는 모습이 멋져.",
  "오늘의 집중은 내일의 여유를 선물해 줘.",
  "스스로를 믿고 한 단계씩 올라가 보자.",
  "조금 느려 보여도 방향이 맞으면 분명 도착해.",
  "오늘 읽은 글과 푼 문제가 너의 생각을 넓혀줘.",
  "어제 어려웠던 문제가 오늘은 조금 덜 낯설 거야.",
  "스스로 점검하고 고치는 과정이 제일 값져.",
  "해야 할 일을 하나씩 줄여가는 재미를 느껴봐.",
  "꾸준히 쌓은 기본기는 절대 흔들리지 않아.",
  "오늘의 작은 실천이 내일의 큰 여유가 돼.",
  "잘 안 풀릴 땐 잠깐 숨을 고르고 다시 봐도 돼.",
  "내가 세운 목표를 향해 묵묵히 가는 네가 대견해.",
  "공부는 완벽함을 증명하는 게 아니라 배워가는 과정이야.",
  "하나를 끝내고 다음으로 넘어가는 리듬을 즐겨봐.",
  "오늘도 내 몫을 성실히 해내는 중이야.",
  "궁금한 걸 그냥 지나치지 않는 태도가 큰 자산이야.",
  "지금 들이는 정성은 분명 좋은 결과로 돌아올 거야.",
  "혼자 힘으로 생각해보는 시간이 가장 많이 자라게 해.",
  "한 주를 차곡차곡 채워가는 기분이 꽤 좋을 거야.",
  "어려움 앞에서 멈추지 않고 방법을 찾는 네가 멋져.",
  "오늘의 한 줄 정리가 시험 날 큰 힘이 될 거야.",
  "스스로에게 솔직하게 공부하는 태도가 제일 중요해.",
  "매일 조금씩 쌓인 실력은 쉽게 사라지지 않아.",
  "지금 이 순간의 집중이 미래의 너를 도와줄 거야.",
  "모르는 걸 인정하고 채워가는 과정이 진짜 공부야.",
  "오늘 계획한 일을 마주한 것만으로도 충분히 잘했어.",
  "천천히 읽고 정확히 이해하는 게 결국 더 빨라.",
  "작은 목표를 이루는 경험이 큰 목표도 가능하게 해.",
  "네가 쌓아온 습관이 앞으로의 큰 무기가 될 거야.",
  "복습 노트에 한 줄 적을 때마다 빈틈이 채워지고 있어.",
  "오늘의 성실한 기록이 나중에 보면 멋진 성장일기가 될 거야.",
  "남의 속도에 맞추지 말고 내 리듬을 지켜나가자.",
  "한 문제를 끝까지 고민해 본 경험이 다음 문제를 쉽게 해줘.",
  "필요할 때 도움을 구하고 강의를 찾아보는 것도 지혜야.",
  "지금의 작은 습관들이 중학교 3년을 편하게 만들어줘.",
  "오늘 해낸 만큼만 스스로를 칭찬해 줘도 충분해.",
  "차근차근 쌓아 올린 실력은 언제든 꺼내 쓸 수 있어.",
  "매일 조금씩 나아지는 자신과 만나는 즐거움을 느껴봐.",
  "어려운 단원도 한 걸음씩 들어가면 결국 이해할 수 있어.",
  "오늘도 내 자리를 지키며 공부하는 모습이 든든해.",
  "스스로 선택한 공부는 오래가고 힘이 세.",
  "한눈팔지 않고 오늘 할 일에 집중한 시간이 빛나.",
  "실수를 두려워하지 않을 때 더 많은 걸 배울 수 있어.",
  "조용히, 하지만 꾸준히 앞으로 나아가는 중이야.",
  "오늘의 고민이 내일의 '아, 이거!'로 바뀔 거야.",
  "할 수 있는 만큼만 정직하게 해내면 그걸로 충분해.",
  "매일 조금씩 채워가는 플래너가 너의 성실함을 보여줘.",
  "마음이 급할수록 기본으로 돌아가면 길이 보여.",
  "오늘 배운 내용이 머릿속에서 차곡차곡 연결되고 있어.",
  "자기주도적으로 움직이는 연습이 이미 큰 성과야.",
  "포기하지 않고 다시 펼쳐보는 그 마음이 제일 멋져.",
  "오늘 하루도 너만의 속도로 잘 채워가고 있어.",
  "공부한 뒤의 홀가분함은 성실한 사람만 누릴 수 있는 선물이야.",
  "모르는 건 부끄러운 게 아니라 배울 기회가 생긴 거야.",
  "내일의 내가 오늘의 나에게 고마워할 거야.",
  "작은 물방울이 모이듯 지식도 매일 조금씩 차오르고 있어.",
  "지금처럼 차분하고 단단하게 나아가면 돼.",
  "스스로 점검하고 계획하는 힘이 날마다 자라고 있어.",
  "오늘 끝낸 한 과목이 이번 주를 훨씬 가볍게 해줄 거야.",
  "어제보다 조금 더 익숙해진 개념들이 늘어나고 있어.",
  "빈틈을 찾아 메우는 과정이 실력을 가장 빠르게 키워줘.",
  "무엇보다 스스로를 믿고 끝까지 해보는 태도가 멋져.",
  "오늘의 작은 성실함이 내일의 큰 자신감을 만들어줄 거야.",
  "지금 이 노력들이 쌓여 너만의 단단한 실력이 될 거야.",
  "오늘 해야 할 일을 마친 뒤의 휴식은 더 달콤할 거야.",
  "스스로의 힘으로 한 걸음 더 나아간 오늘을 기억해.",
  "배움에는 끝이 없지만, 오늘 할 만큼 해낸 넌 충분히 멋져.",
  "차분히 정리하고 복습하는 습관이 최고의 비결이야.",
  "오늘도 한 뼘 더 자란 너의 성장을 응원해."
];

// Verified EBS 중학 공식 URL 및 2022 개정 교육과정 강좌
const EBS_CATALOG = {
  home: "https://mid.ebs.co.kr",
  list: "https://mid.ebs.co.kr/course/list",
  subjects: {
    "과학": [
      {
        title: "2022 개정 EBS 중학 뉴런 과학1 - 개념책",
        url: "https://mid.ebs.co.kr/course/view?courseId=100006176",
        keywords: ["과학", "오투", "생물", "세포", "다양성", "분류", "열", "열평형", "비열", "열팽창", "상태 변화", "물질", "입자", "힘", "기체", "태양계"]
      },
      {
        title: "2022 개정 EBS 중학 뉴런 과학1 - 실전책",
        url: "https://mid.ebs.co.kr/course/view?courseId=100006179",
        keywords: ["문제", "실전", "시험", "단원 정리"]
      },
      {
        title: "2022 개정 EBS 중학 뉴런 과학1 단기특강 (20일 완성)",
        url: "https://mid.ebs.co.kr/course/view?courseId=100006180",
        keywords: ["단기", "특강", "총정리"]
      }
    ],
    "국어": [
      {
        title: "2022 개정 EBS 중학 뉴런 국어1 - 개념책",
        url: "https://mid.ebs.co.kr/course/view?courseId=100006142",
        keywords: ["국어", "시", "해석", "운율", "음보", "음수율", "비유", "상징", "심상", "문학", "품사", "문법", "갈등", "읽기", "쓰기", "어휘"]
      },
      {
        title: "2022 개정 EBS 중학 뉴런 국어1 단기특강 (20일 완성)",
        url: "https://mid.ebs.co.kr/course/view?courseId=100006164&left=series",
        keywords: ["단기", "특강", "품사", "문법", "비유", "상징"]
      }
    ],
    "영어": [
      {
        title: "2022 개정 EBS 중학 뉴런 영어1 - Main Book",
        url: "https://mid.ebs.co.kr/course/view?clnk=main_best&courseId=100006120&left=series",
        keywords: ["영어", "시제", "현재완료", "진행형", "문장 구조", "문법", "어휘", "독해"]
      },
      {
        title: "2022 개정 EBS 중학 뉴런 영어2 - Main Book",
        url: "https://mid.ebs.co.kr/course/view?courseId=100006278&left=subject",
        keywords: ["중2", "현재완료", "비교"]
      }
    ],
    "사회": [
      {
        title: "2022 개정 EBS 중학 사회1 강좌 목록",
        url: "https://mid.ebs.co.kr/course/subject/list?clsfsSysId=22000015&menu=&menuClsfnId=&menuPClsfnId=&orderClsfsSysId=22000010&orderYear=&seriesId=&sortSequence=1&tab=soci&viewType=normal",
        keywords: ["사회", "한끝", "지리", "세계화", "문화", "민주주의", "정치", "법", "인권"]
      },
      {
        title: "2022 개정 EBS 중학 뉴런 사회① - 실전책",
        url: "https://mid.ebs.co.kr/course/view?courseId=100006172&left=grade",
        keywords: ["실전", "문제", "쪽지 시험", "마무리"]
      }
    ],
    "한국사": [
      {
        title: "2022 개정 EBS 중학 뉴런 역사① - 실전책",
        url: "https://mid.ebs.co.kr/course/view?courseId=100007181&left=subject",
        keywords: ["한국사", "역사", "문명", "고대", "세계", "혁명"]
      },
      {
        title: "2022 개정 EBS 중학 뉴런 역사① 교재 및 강좌",
        url: "https://mid.ebs.co.kr/book/main/view?fmySiteDsCd=MIDL&textbookId=TB1000013103",
        keywords: ["개념", "역사", "최태성"]
      }
    ],
    "수학": [
      {
        title: "2022 개정 EBS 중학 뉴런 수학1 교재 및 강좌",
        url: "https://mid.ebs.co.kr/book/main/view?textbookId=TB1000012110",
        keywords: ["수학", "연산", "방정식", "함수", "도형", "정수", "유리수", "소인수분해"]
      },
      {
        title: "EBS 중학 전체 강좌 목록",
        url: "https://mid.ebs.co.kr/course/list",
        keywords: []
      }
    ]
  }
};

const DEFAULT_ACADEMIES = [
  { id: "acad_math", name: "수학학원", days: [1, 3, 5], startTime: "16:00", endTime: "18:00", departTime: "15:40", returnTime: "18:20", repeat: true, supplies: "수학 교재, 필기구", memo: "월·수·금 수업 후 다음 수업 전까지 숙제 마무리", term: "semester", exceptions: {} },
  { id: "acad_eng", name: "영어학원", days: [2, 4], startTime: "16:00", endTime: "17:50", departTime: "15:40", returnTime: "18:10", repeat: true, supplies: "단어장, 영어 교재", memo: "화·목 단어 시험 / 온라인 앱 숙제는 일요일까지", term: "semester", exceptions: {} },
  { id: "acad_essay", name: "독서논술", days: [5], startTime: "18:20", endTime: "19:50", departTime: "18:05", returnTime: "20:05", repeat: true, supplies: "지정 도서, 논술 교재", memo: "매주 금요일 수업 (안내문에 따라 준비물 변동)", term: "semester", exceptions: {} },
  { id: "acad_vkor", name: "방문학습 국어", days: [4], startTime: "19:00", endTime: "19:30", departTime: "", returnTime: "", repeat: true, supplies: "주간 국어 학습지", memo: "매주 목요일 방문 수업 (금~다음 목 주기)", term: "semester", exceptions: {} },
  { id: "acad_vmath", name: "방문학습 수학 연산", days: [4], startTime: "19:30", endTime: "20:00", departTime: "", returnTime: "", repeat: true, supplies: "주간 연산 학습지", memo: "매주 목요일 방문 수업 (금~다음 목 주기)", term: "semester", exceptions: {} },
  { id: "acad_jump", name: "줄넘기", days: [1, 3], startTime: "18:20", endTime: "19:10", departTime: "18:05", returnTime: "19:25", repeat: true, supplies: "줄넘기, 운동화, 물통", memo: "", term: "semester", exceptions: {} },
  // 방학 시간표 기본 틀 (같은 6개 항목, 시간만 오전/여유 있게 조정 가능)
  { id: "vac_math", name: "수학학원", days: [1, 3, 5], startTime: "10:00", endTime: "12:00", departTime: "09:40", returnTime: "12:20", repeat: true, supplies: "수학 교재, 필기구", memo: "방학 시간표", term: "vacation", exceptions: {} },
  { id: "vac_eng", name: "영어학원", days: [2, 4], startTime: "10:00", endTime: "11:50", departTime: "09:40", returnTime: "12:10", repeat: true, supplies: "단어장, 영어 교재", memo: "방학 시간표", term: "vacation", exceptions: {} },
  { id: "vac_essay", name: "독서논술", days: [5], startTime: "14:00", endTime: "15:30", departTime: "13:45", returnTime: "15:45", repeat: true, supplies: "지정 도서, 논술 교재", memo: "방학 시간표", term: "vacation", exceptions: {} },
  { id: "vac_vkor", name: "방문학습 국어", days: [4], startTime: "16:00", endTime: "16:30", departTime: "", returnTime: "", repeat: true, supplies: "주간 국어 학습지", memo: "방학 시간표", term: "vacation", exceptions: {} },
  { id: "vac_vmath", name: "방문학습 수학 연산", days: [4], startTime: "16:30", endTime: "17:00", departTime: "", returnTime: "", repeat: true, supplies: "주간 연산 학습지", memo: "방학 시간표", term: "vacation", exceptions: {} },
  { id: "vac_jump", name: "줄넘기", days: [1, 3], startTime: "16:00", endTime: "16:50", departTime: "15:45", returnTime: "17:05", repeat: true, supplies: "줄넘기, 운동화, 물통", memo: "방학 시간표", term: "vacation", exceptions: {} }
];

const DEFAULT_WORKBOOKS = [
  {
    id: "wb_o2_sci",
    subject: "과학",
    title: "오투 중학과학 1-1",
    coverData: "",
    totalPages: 144,
    startPage: 1,
    currentPage: 0,
    targetDate: "",
    days: [1, 3, 5],
    dailyAmount: "6페이지",
    weeklyGoal: "18페이지",
    optional: false,
    note: "8주 계획 (1주차 1~18p ... 8주차 127~144p) · 별도 시험 대비 교재 80p는 방학 중 의무 학습에서 제외",
    roadmap: [
      "1주차: 1~18p", "2주차: 19~36p", "3주차: 37~54p", "4주차: 55~72p",
      "5주차: 73~90p", "6주차: 91~108p", "7주차: 109~126p", "8주차: 127~144p"
    ]
  },
  {
    id: "wb_hankkeut_soc",
    subject: "사회",
    title: "한끝 중학사회 ①",
    coverData: "",
    totalPages: 120,
    startPage: 1,
    currentPage: 0,
    targetDate: "",
    days: [2, 6],
    dailyAmount: "4~6페이지",
    weeklyGoal: "주 2회 진행",
    optional: false,
    note: "화·토 주 2회 진행 · 전체 페이지와 시작 페이지는 교재에 맞게 수정해 주세요."
  },
  {
    id: "wb_history",
    subject: "한국사",
    title: "최태성 한국사",
    coverData: "",
    totalPages: 200,
    startPage: 1,
    currentPage: 0,
    targetDate: "",
    days: [2, 6],
    dailyAmount: "자유 분량",
    weeklyGoal: "주 2회 권장 (선택)",
    optional: true,
    note: "선택 학습 · 이미 공부한 부분 다음 페이지부터 시작 가능, 바쁜 날엔 건너뛰어도 괜찮아요."
  }
];

// 기본 주간 추천 학습 계획 (수정 가능, 1=월 ... 0=일)
const DEFAULT_WEEKLY_PLAN = [
  // 월요일 (1)
  { id: "wp_1_1", day: 1, title: "수학학원 숙제", subject: "수학", bucket: "today", optional: false, linkedType: "math", memo: "수요일 수업 전까지" },
  { id: "wp_1_2", day: 1, title: "오투 중학과학 1-1 (6페이지)", subject: "과학", bucket: "today", optional: false, linkedType: "wb_o2_sci", memo: "월·수·금 하루 6p" },
  { id: "wp_1_3", day: 1, title: "영어 온라인 앱 숙제", subject: "영어", bucket: "week", optional: false, linkedType: "eng_online", memo: "일요일까지 주간 분량" },
  // 화요일 (2)
  { id: "wp_2_1", day: 2, title: "수학 숙제 마무리", subject: "수학", bucket: "today", optional: false, linkedType: "math", memo: "수요일 제출 전 마무리" },
  { id: "wp_2_2", day: 2, title: "한끝 중학사회 ① (4~6페이지)", subject: "사회", bucket: "today", optional: false, linkedType: "wb_hankkeut_soc", memo: "화·토 주 2회" },
  { id: "wp_2_3", day: 2, title: "방문학습 국어 및 연산", subject: "방문학습", bucket: "week", optional: false, linkedType: "visit", memo: "목요일 수업 전까지" },
  { id: "wp_2_4", day: 2, title: "최태성 한국사 (선택)", subject: "한국사", bucket: "optional", optional: true, linkedType: "wb_history", memo: "바쁜 날엔 건너뛰기 가능" },
  // 수요일 (3)
  { id: "wp_3_1", day: 3, title: "수학학원 숙제", subject: "수학", bucket: "today", optional: false, linkedType: "math", memo: "금요일 수업 전까지" },
  { id: "wp_3_2", day: 3, title: "오투 중학과학 1-1 (6페이지)", subject: "과학", bucket: "today", optional: false, linkedType: "wb_o2_sci", memo: "월·수·금 하루 6p" },
  { id: "wp_3_3", day: 3, title: "영어 온라인 앱 숙제", subject: "영어", bucket: "week", optional: false, linkedType: "eng_online", memo: "일요일까지 주간 분량" },
  { id: "wp_3_4", day: 3, title: "방문학습 국어 및 연산", subject: "방문학습", bucket: "week", optional: false, linkedType: "visit", memo: "목요일 수업 전까지" },
  // 목요일 (4)
  { id: "wp_4_1", day: 4, title: "수학 숙제 마무리", subject: "수학", bucket: "today", optional: false, linkedType: "math", memo: "금요일 제출 전 마무리" },
  { id: "wp_4_2", day: 4, title: "방문학습 국어 및 연산 마무리", subject: "방문학습", bucket: "today", optional: false, linkedType: "visit", memo: "오늘 방문 수업 전 완료" },
  { id: "wp_4_3", day: 4, title: "독서논술 과제 점검", subject: "독서논술", bucket: "today", optional: false, linkedType: "essay", memo: "내일 금요일 수업 준비" },
  // 금요일 (5)
  { id: "wp_5_1", day: 5, title: "수학학원 숙제", subject: "수학", bucket: "today", optional: false, linkedType: "math", memo: "다음 월요일 수업 전까지" },
  { id: "wp_5_2", day: 5, title: "오투 중학과학 1-1 (6페이지)", subject: "과학", bucket: "today", optional: false, linkedType: "wb_o2_sci", memo: "월·수·금 하루 6p" },
  // 토요일 (6)
  { id: "wp_6_1", day: 6, title: "수학학원 숙제", subject: "수학", bucket: "today", optional: false, linkedType: "math", memo: "월요일 수업 전까지" },
  { id: "wp_6_2", day: 6, title: "영어 온라인 앱 숙제", subject: "영어", bucket: "week", optional: false, linkedType: "eng_online", memo: "일요일까지 마무리" },
  { id: "wp_6_3", day: 6, title: "방문학습 국어 및 연산", subject: "방문학습", bucket: "week", optional: false, linkedType: "visit", memo: "새 주간 분량 시작" },
  { id: "wp_6_4", day: 6, title: "한끝 중학사회 ① (4~6페이지)", subject: "사회", bucket: "today", optional: false, linkedType: "wb_hankkeut_soc", memo: "화·토 주 2회" },
  { id: "wp_6_5", day: 6, title: "독서논술 지정 도서 및 과제", subject: "독서논술", bucket: "week", optional: false, linkedType: "essay", memo: "금요일 수업 대비" },
  { id: "wp_6_6", day: 6, title: "최태성 한국사 (선택)", subject: "한국사", bucket: "optional", optional: true, linkedType: "wb_history", memo: "여유 있을 때" },
  // 일요일 (0)
  { id: "wp_0_1", day: 0, title: "수학학원 잔여 숙제", subject: "수학", bucket: "today", optional: false, linkedType: "math", memo: "월요일 수업 전 마무리" },
  { id: "wp_0_2", day: 0, title: "영어 온라인 앱 숙제 마무리", subject: "영어", bucket: "today", optional: false, linkedType: "eng_online", memo: "오늘 일요일 마감" },
  { id: "wp_0_3", day: 0, title: "방문학습 국어 및 연산", subject: "방문학습", bucket: "week", optional: false, linkedType: "visit", memo: "목요일 수업 전까지" },
  { id: "wp_0_4", day: 0, title: "독서논술 지정 도서 및 과제", subject: "독서논술", bucket: "week", optional: false, linkedType: "essay", memo: "금요일 수업 대비" },
  { id: "wp_0_5", day: 0, title: "모르는 내용 및 오답 복습", subject: "복습", bucket: "optional", optional: true, linkedType: "review", memo: "복습 노트 확인" }
];
