/*
 * Supplied reading notes, preserved as a text-only catalogue.
 * These labels reflect the original notes, not a verified reading history.
 * No cover images or external work links are included.
 */
(() => {
  const groups = [
    {
      id: "caught-up",
      label: "당시 나온 분량까지",
      description: "당시 공개된 분량까지 읽은 것으로 적어둔 작품. 일부 기억이 불확실할 수 있어요.",
    },
    {
      id: "paused",
      label: "보다 멈춘 작품",
      description: "읽다가 멈췄거나 처음 부분만 본 작품도 섞여 있는 목록이에요.",
    },
    {
      id: "sampled",
      label: "처음만 본 작품",
      description: "처음 부분만 읽어본 것으로 적어둔 작품이에요.",
    },
  ];

  const source = [
    ["caught-up", [
      "마이크 없이도 들려",
      "죽이는 관계",
      "물가의 밤",
      "야화첩",
      "헌터는 조용히 살고 싶다",
      "유언 때문에 죽는 건 잠깐 미뤘습니다",
      "꿈자리가 이상한데요",
      "해의 흔적",
      "연애지상주의구역",
      "원룸조교님",
      "시금치꽃다발",
      "광란열차",
      "2020",
      "해피투게더",
      "식후경",
      "심연에서는 양을 따라가세요",
      "강아지는 건드리지마세요",
      "남주와 침대에서 뒹굴었다",
      "좋아하는 강아지 있어?",
      "알파트라우마(보다말앗나?)",
      "수화",
      "방 건너 방",
      "아기 삵을 낳아줘",
      "범을 길들이는 요령",
      "플레이어로 살아남는 방법",
      "내 쥐는 s급 각성자",
      "스테이지비하인드",
      "홍실퀘스트",
      "하이펄스",
      "바할의 짐승은 멋익감을 놓치지 않는다",
      "망령이부르는저택",
      "드라이버스 하이",
      "해피투게더",
      "그 귀족가 형제들의 사정",
      "진비서감금일지",
      "비누줍지마세요",
      "안티피티",
      "도깨비도 수풀이 있어야 모인다",
      "곽하준 관찰일지",
      "다이러브",
      "서버1위 힐러지만 힐은 못합니다",
      "징크스",
      "채귀",
      "해빙곡선",
      "옆집 동생이 뱀파이어면 어떡하죠?",
      "그놈이 그놈이다",
      "창건너창",
      "오류탐구영역",
    ]],
    ["paused", [
      "피옌피옌",
      "멍멍냥냥",
      "우렁강도",
      "조개소년",
      "4주애인",
      "남의BL 만화",
      "허상의 관계",
      "소꿉친구의 가이드가되었다",
      "위아영",
      "비엘로 빌런탈출",
      "피그말리온",
      "빙의한소설의분위기가위기",
      "오컬트로맨틱코미디!",
      "피자배달부와 골드팰리스",
      "여름하늘소낙비",
      "녹색전상",
      "패션",
      "뿌리없는나무",
      "엔네아드",
      "플라시보",
      "개나리가 떨어진 길",
      "일간알바",
      "우애깊은형제들",
      "탑 알바입니다",
      "쌍방울뎐? 히기에이아?",
      "자두사탕러브",
      "시멘틱에러",
      "시나브로",
      "데드맨스위치",
      "고추실종사건",
      "마왕님의이중생활",
      "주의 평화",
      "체험xx의현장",
      "악역 나 못하겠어",
      "등처먹는 연애",
      "풀북?",
      "소꿉친구와 감금당했다",
      "채귀",
      "그래서 누가 깔린건데",
      "집사랑",
      "스미르나앤카프리",
      "피보다 진한 가이드",
      "골드콤플렉스",
      "오싹한베이비",
      "위험한 편의점",
      "킬링스토킹?",
      "귀태",
      "부서진 소년",
      "스윗슈가캔디맨?",
      "러브레미디",
      "삼팔",
      "너무 가까운 이웃",
      "Mr.A’s Farm",
      "칠섹팔섹",
      "최애가 소꿉친구라 덕질 난이도 최악",
      "호랑이생일떡",
      "엔젤버디",
    ]],
    ["sampled", [
      "스윗슈가캔디맨",
      "하사님 비누좀주워주시겠습니까",
      "농담이진담된다",
      "문제적 선도활동",
      "설공찬전",
    ]],
  ];

  const notes = {
    "알파트라우마(보다말앗나?)": "읽다가 멈췄는지 기억이 불확실해요. 원문: 보다말앗나?",
    "쌍방울뎐? 히기에이아?": "원문에 두 제목이 함께 적혀 있어 작품명 확인이 필요해요.",
    "풀북?": "원문에 물음표가 있어 작품명 확인이 필요해요.",
    "킬링스토킹?": "원문에 물음표가 있어 작품명 또는 읽은 정도가 불확실해요.",
    "스윗슈가캔디맨?": "원문에서는 보다 멈춘 작품에 물음표와 함께, 처음만 본 작품에도 적혀 있어요.",
  };

  // Questions that are part of a supplied title remain intact; only the
  // explicitly uncertain entries above have their trailing question removed.
  const displayTitle = (raw) => {
    if (raw === "알파트라우마(보다말앗나?)") return "알파트라우마";
    if (Object.hasOwn(notes, raw)) return raw.replace(/\?$/, "");
    return raw;
  };
  const normalize = (title) => title.toLocaleLowerCase().replace(/[\s?]/g, "");
  const items = [];
  const byTitle = new Map();
  let sourceEntryCount = 0;

  for (const [groupId, titles] of source) {
    for (const originalTitle of titles) {
      sourceEntryCount += 1;
      const title = displayTitle(originalTitle);
      const key = normalize(title);
      let item = byTitle.get(key);
      if (!item) {
        item = {
          id: `book-${String(items.length + 1).padStart(3, "0")}`,
          title,
          groups: [],
          sourceTitles: [],
        };
        byTitle.set(key, item);
        items.push(item);
      }
      if (!item.groups.includes(groupId)) item.groups.push(groupId);
      if (!item.sourceTitles.includes(originalTitle)) item.sourceTitles.push(originalTitle);
      if (originalTitle !== title && !item.originalTitle) item.originalTitle = originalTitle;
      if (notes[originalTitle]) item.note = notes[originalTitle];
    }
  }

  window.SHELF_DATA = {
    groups,
    items,
    sourceEntryCount,
    uniqueTitleCount: items.length,
    duplicateEntryCount: sourceEntryCount - items.length,
    sourceGroupCounts: Object.fromEntries(source.map(([id, titles]) => [id, titles.length])),
    groupCounts: Object.fromEntries(groups.map(({ id }) => [id, items.filter((item) => item.groups.includes(id)).length])),
  };
})();
