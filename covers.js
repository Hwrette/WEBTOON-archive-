/* 표지 파일명 입력: 아래 빈 따옴표 안에 covers 폴더에 올린 파일명만 적으세요.
 * 예: "my-cover.jpg" (폴더 경로 없이 확장자까지 입력)
 * 빈칸이면 미등록 상태를 유지합니다. 이미지 크기·해시는 입력하지 않아도 됩니다.
 * 같은 파일을 교체할 때는 새 파일명으로 올려 주세요.
 */
window.SHELF_COVER_FILES = Object.freeze({
  "광란열차": "",
  "남주와 침대에서 뒹굴었다": "",
  "방 건너 방": "",
  "바할의 짐승은 먹잇감을 놓치지 않는다": "",
  "진비서 감금일지": "",
  "비누 줍지 마세요": "",
  "쌍방울뎐(청록연가)": "",
  "고추실종사건": "",
  "마왕님의 이중생활": "",
  "풀북": "",
  "소꿉친구와 감금당했다": "",
  "그래서 누가 깔린건데?": "",
  "스미르나 앤 카프리": "",
  "피보다 진한 가이드": "",
  "골든 콤플렉스": "",
  "스윗 슈가 캔디맨": "",
  "삼팔": "",
  "칠섹팔섹": ""
});

/* 로컬 웹툰 이미지. shared=true는 사용자 지정 공통 표지로 개인 선택보다 우선합니다. */
window.SHELF_COVERS = Object.freeze({
  // 파일명으로 등록한 표지는 원본 이미지의 실제 비율을 사용합니다.
  ...Object.fromEntries(Object.entries(window.SHELF_COVER_FILES)
    .filter(([, filename]) => typeof filename === 'string' && /^[^/\\\u0000-\u001f\u007f]+\.(?:jpe?g|png|webp|gif|avif)$/i.test(filename.trim()))
    .map(([title, filename]) => [title, {
      url: './covers/' + encodeURIComponent(filename.trim()),
      source: '사용자 지정 · 모든 기기 공통 표지',
      type: 'webtoon',
      shared: true,
      filenameOnly: true,
    }])),
  "마이크 없이도 들려": {
    "url": "./covers/book-001.jpg",
    "source": "레진 · 웹툰 표지 · 일반판",
    "type": "webtoon",
    "width": 720,
    "height": 960,
    "revision": "22750db3ff41"
  },
  "죽이는 관계": {
    "url": "./covers/book-002.jpg",
    "source": "웹툰가이드 · 웹툰 표지",
    "type": "webtoon",
    "width": 152,
    "height": 211,
    "revision": "94eda2b7bbe8"
  },
  "물가의 밤": {
    "url": "./covers/book-003.jpg",
    "source": "레진 글로벌 · 물가의 밤 공식 소개판 세로 표지",
    "type": "webtoon",
    "width": 840,
    "height": 1120,
    "revision": "4b56329b20d0"
  },
  "야화첩": {
    "url": "./covers/book-004.jpg",
    "source": "사용자 제공 · 모든 기기 공통 표지",
    "type": "webtoon",
    "width": 720,
    "height": 960,
    "revision": "cfdaa86cc20f",
    "shared": true
  },
  "헌터는 조용히 살고 싶다": {
    "url": "./covers/book-005.jpg",
    "source": "리디 · 웹툰 표지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "c96fb72267b8"
  },
  "유언 때문에 죽는 건 잠깐 미뤘습니다": {
    "url": "./covers/book-006.jpg",
    "source": "리디 · 웹툰 표지 · 일반판",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "9998365ea51a"
  },
  "꿈자리가 이상한데요?!": {
    "url": "./covers/book-007.jpg",
    "source": "교보ebook · 웹툰 표지",
    "type": "webtoon",
    "width": 458,
    "height": 664,
    "revision": "9ec3955ec3b9"
  },
  "해의 흔적": {
    "url": "./covers/book-008.jpg",
    "source": "리디 · 웹툰 표지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "8dd5f3632e53"
  },
  "연애 지상주의 구역": {
    "url": "./covers/book-009.jpg",
    "source": "리디 · 웹툰 표지",
    "type": "webtoon",
    "width": 480,
    "height": 679,
    "revision": "5b2e0d379eb2"
  },
  "원룸 조교님": {
    "url": "./covers/book-010.jpg",
    "source": "교보문고 · 원룸 조교님 웹툰 단행본1권 세로 표지",
    "type": "webtoon",
    "width": 900,
    "height": 1260,
    "revision": "7f33527216fd"
  },
  "시금치 꽃다발": {
    "url": "./covers/book-011.jpg",
    "source": "사용자 제공 · 모든 기기 공통 표지",
    "type": "webtoon",
    "width": 736,
    "height": 530,
    "revision": "bb41f39ab930",
    "shared": true
  },
  "2020": {
    "url": "./covers/book-013.jpg",
    "source": "레진 공식 · 2020 공개 Introduction판 웹툰 세로 표지",
    "type": "webtoon",
    "width": 720,
    "height": 960,
    "revision": "3f928c5110da"
  },
  "해피투게더": {
    "url": "./covers/book-014.jpg",
    "source": "예스24 · 해피투게더 웹툰 단행본 1권 표지",
    "type": "webtoon",
    "width": 845,
    "height": 1200,
    "revision": "d369f8ba630e"
  },
  "식후경": {
    "url": "./covers/book-015.jpg",
    "source": "사용자 제공 · 모든 기기 공통 표지",
    "type": "webtoon",
    "width": 1280,
    "height": 1092,
    "revision": "39f5b97d2bef",
    "shared": true
  },
  "심연에서는 양을 따라가세요": {
    "url": "./covers/book-016.jpg",
    "source": "리디 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 660,
    "revision": "4f69d3ab6351"
  },
  "강아지는 건드리지 마라": {
    "url": "./covers/book-017.jpg",
    "source": "투유드림 · 강아지는 건드리지 마라 공식 제작사 소개 표지",
    "type": "webtoon",
    "width": 860,
    "height": 1161,
    "revision": "ef5a82ddd830"
  },
  "좋아하는 강아지 있어?": {
    "url": "./covers/book-019.jpg",
    "source": "웹툰가이드 · 웹툰 표지",
    "type": "webtoon",
    "width": 720,
    "height": 1030,
    "revision": "c9ee14983d9b"
  },
  "알파 트라우마": {
    "url": "./covers/book-020.jpg",
    "source": "리디 · 웹툰 표지 · 일반판",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "920e0c25ca30"
  },
  "수화": {
    "url": "./covers/book-021.jpg",
    "source": "사용자 제공 · 모든 기기 공통 표지",
    "type": "webtoon",
    "width": 720,
    "height": 972,
    "revision": "d630ee9c2e6e",
    "shared": true
  },
  "아기 삵을 낳아줘, 나 미치는 꼴 보기 싫으면!": {
    "url": "./covers/book-023.webp",
    "source": "봄툰 CDN · 웹툰 대표 이미지 (공개 작가 서지에서 발견)",
    "type": "webtoon",
    "width": 315,
    "height": 415,
    "revision": "afa00cfea6b5"
  },
  "범을 길들이는 요령": {
    "url": "./covers/book-024.jpg",
    "source": "왓챠피디아 · 범을 길들이는 요령 원본 정사각 대표 이미지",
    "type": "webtoon",
    "width": 490,
    "height": 490,
    "revision": "be413c9a9102"
  },
  "플레이어로 살아남는 방법": {
    "url": "./covers/book-025.jpg",
    "source": "리디 · 웹툰 표지 · 일반판",
    "type": "webtoon",
    "width": 480,
    "height": 679,
    "revision": "7ccb183d06c2"
  },
  "내 쥐는 S급 각성자": {
    "url": "./covers/book-026.jpg",
    "source": "리디 · 웹툰 표지 · 일반판",
    "type": "webtoon",
    "width": 480,
    "height": 679,
    "revision": "8fa27bfdbba3"
  },
  "스테이지 비하인드": {
    "url": "./covers/book-027.jpg",
    "source": "웹툰가이드 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 720,
    "height": 720,
    "revision": "5d4c3defa77b"
  },
  "홍실퀘스트": {
    "url": "./covers/book-028.jpg",
    "source": "사용자 제공 · 모든 기기 공통 표지",
    "type": "webtoon",
    "width": 1024,
    "height": 1280,
    "revision": "9b401230329a",
    "shared": true
  },
  "하이펄스": {
    "url": "./covers/book-029.jpg",
    "source": "리디 · 웹툰 공식 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "1b1768b3f710"
  },
  "망령이 부르는 저택": {
    "url": "./covers/book-031.jpg",
    "source": "미스터블루 · 웹툰 세로 표지",
    "type": "webtoon",
    "width": 720,
    "height": 1024,
    "revision": "e8dd3acbd7df"
  },
  "드라이버스 하이": {
    "url": "./covers/book-032.jpg",
    "source": "레진코믹스 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 840,
    "height": 1120,
    "revision": "cec58aea7cae"
  },
  "그 귀족가 형제들의 사정": {
    "url": "./covers/book-033.jpg",
    "source": "리디 · 웹툰 공식 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "fd24121055aa"
  },
  "안티피티": {
    "url": "./covers/book-036.jpg",
    "source": "레진코믹스 · 웹툰 개정판 표지",
    "type": "webtoon",
    "width": 600,
    "height": 800,
    "revision": "88bcba55acff"
  },
  "도깨비도 수풀이 있어야 모인다": {
    "url": "./covers/book-037.jpg",
    "source": "레진코믹스 · 웹툰 개정판 표지",
    "type": "webtoon",
    "width": 600,
    "height": 800,
    "revision": "7beec11c9f7f"
  },
  "곽하준 관찰일지": {
    "url": "./covers/book-038.jpg",
    "source": "리디 · 웹툰 공식 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "40616c11ca4e"
  },
  "DIE LOVE(다이 러브)": {
    "url": "./covers/book-039.jpg",
    "source": "리디 · 웹툰 공식 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "e0a8229da70b"
  },
  "서버 1위 힐러지만 힐은 못합니다": {
    "url": "./covers/book-040.jpg",
    "source": "리디 · 웹툰 공식 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "79464b115cc1"
  },
  "징크스": {
    "url": "./covers/book-041.jpg",
    "source": "레진코믹스 · 웹툰 개정판 표지",
    "type": "webtoon",
    "width": 600,
    "height": 800,
    "revision": "ce510bae46b2"
  },
  "채귀": {
    "url": "./covers/book-042.jpg",
    "source": "리디 · 웹툰 공식 세로 표지",
    "type": "webtoon",
    "width": 480,
    "height": 651,
    "revision": "ab4f989e7018"
  },
  "해빙곡선": {
    "url": "./covers/book-043.jpg",
    "source": "공개 작품 소개 · 웹툰 세로 표지",
    "type": "webtoon",
    "width": 600,
    "height": 1021,
    "revision": "c8574b43cdf5"
  },
  "옆집 동생이 뱀파이어면 어떡하죠?!": {
    "url": "./covers/book-044.jpg",
    "source": "웹툰가이드 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 144,
    "height": 216,
    "revision": "31dfa5d1bdf3"
  },
  "그놈이 그놈이다": {
    "url": "./covers/book-045.jpg",
    "source": "리디 · 웹툰 공식 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 679,
    "revision": "618ca879a209"
  },
  "창 너머 창": {
    "url": "./covers/book-046.jpg",
    "source": "네이버 시리즈 · 웹툰 개정판 세로 표지",
    "type": "webtoon",
    "width": 1440,
    "height": 1944,
    "revision": "4f2a5972ec82"
  },
  "오류탐구영역": {
    "url": "./covers/book-047.jpg",
    "source": "웹툰가이드 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 600,
    "height": 800,
    "revision": "5ea87528928c"
  },
  "피옌피옌": {
    "url": "./covers/book-048.jpg",
    "source": "레진코믹스 · 웹툰 해외 소개판 세로 표지",
    "type": "webtoon",
    "width": 600,
    "height": 800,
    "revision": "9f2ca15a0b92"
  },
  "멍멍냥냥": {
    "url": "./covers/book-049.jpg",
    "source": "웹툰가이드 · 웹툰 세로 표지",
    "type": "webtoon",
    "width": 600,
    "height": 800,
    "revision": "3cc8b870d93d"
  },
  "우렁강도": {
    "url": "./covers/book-050.jpg",
    "source": "리디 · 웹툰 공식 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 694,
    "revision": "19b85baacef5"
  },
  "조개소년": {
    "url": "./covers/book-051.jpg",
    "source": "웹툰가이드 · 웹툰 개정판 표지",
    "type": "webtoon",
    "width": 600,
    "height": 800,
    "revision": "aa559f575d58"
  },
  "4주애인": {
    "url": "./covers/book-052.jpg",
    "source": "웹툰가이드 · 웹툰 시즌1·2 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 703,
    "revision": "c98d0e051438"
  },
  "남의 BL 만화": {
    "url": "./covers/book-053.jpg",
    "source": "리디 · 웹툰 공식 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 678,
    "revision": "7814689ba0fc"
  },
  "허상의 관계": {
    "url": "./covers/book-054.jpg",
    "source": "네이버 시리즈 · 웹툰 세로 표지",
    "type": "webtoon",
    "width": 1440,
    "height": 2000,
    "revision": "d1c7b7b6ff8c"
  },
  "소꿉친구의 가이드가 되었다": {
    "url": "./covers/book-055.png",
    "source": "bilibili 만화 · 중국 원판 공식 세로 표지",
    "type": "webtoon",
    "width": 1455,
    "height": 1941,
    "revision": "46098e84519c"
  },
  "위아영": {
    "url": "./covers/book-056.jpg",
    "source": "카카오웹툰 · 정사각형 대표 이미지",
    "type": "webtoon",
    "width": 600,
    "height": 600,
    "revision": "8f10e98481c8"
  },
  "비엘로 빌런 탈출": {
    "url": "./covers/book-057.jpg",
    "source": "위습 · 웹툰 세로 포스터",
    "type": "webtoon",
    "width": 384,
    "height": 768,
    "revision": "baeffddb9cc5"
  },
  "피그말리온": {
    "url": "./covers/book-058.jpg",
    "source": "네이버 시리즈 · 웹툰 개정판 표지",
    "type": "webtoon",
    "width": 1440,
    "height": 2000,
    "revision": "35931917af99"
  },
  "빙의한 소설의 분위기가 위기": {
    "url": "./covers/book-059.jpg",
    "source": "리디 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 694,
    "revision": "0b6288bb4f86"
  },
  "오컬트 로맨틱 코미디!": {
    "url": "./covers/book-060.jpg",
    "source": "Tapas · 공식 영문 웹툰 표지",
    "type": "webtoon",
    "width": 400,
    "height": 600,
    "revision": "8f3ba7fe4f32"
  },
  "피자배달부와 골드팰리스": {
    "url": "./covers/book-061.jpg",
    "source": "웹툰가이드 · 웹툰 시즌1 표지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "515efb43e363"
  },
  "여름 하늘 소낙비": {
    "url": "./covers/book-062.jpg",
    "source": "웹툰가이드 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 600,
    "height": 800,
    "revision": "e3cb210d0788"
  },
  "녹색전상": {
    "url": "./covers/book-063.jpg",
    "source": "Goodreads · 녹색전상 웹툰 단행본 1권 표지",
    "type": "webtoon",
    "width": 500,
    "height": 702,
    "revision": "5b1c312e685d"
  },
  "패션(PASSION)": {
    "url": "./covers/book-064.jpg",
    "source": "웹툰가이드 · 웹툰 대표 표지 (시즌1)",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "de27c41f8656"
  },
  "뿌리 없는 나무": {
    "url": "./covers/book-065.jpg",
    "source": "웹툰가이드 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 600,
    "height": 800,
    "revision": "d112a4c9075f"
  },
  "엔네아드(ENNEAD)": {
    "url": "./covers/book-066.jpg",
    "source": "미스터블루 · 엔네아드 웹툰 개정판 표지",
    "type": "webtoon",
    "width": 720,
    "height": 1040,
    "revision": "28f8d3872dab"
  },
  "플라시보": {
    "url": "./covers/book-067.jpg",
    "source": "레진코믹스 · 웹툰 개정판 표지",
    "type": "webtoon",
    "width": 840,
    "height": 1120,
    "revision": "ee6f551879ab"
  },
  "개나리가 떨어진 길": {
    "url": "./covers/book-068.jpg",
    "source": "웹툰가이드 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 600,
    "height": 800,
    "revision": "cf2fe91035f4"
  },
  "일간알바": {
    "url": "./covers/book-069.jpg",
    "source": "리디 · 웹툰 개정판 표지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "5bd3daccf7af"
  },
  "우애 깊은 형제": {
    "url": "./covers/book-070.webp",
    "source": "꼬냥 작가 · 웹툰 우애 깊은 형제 공개 런칭 표지",
    "type": "webtoon",
    "width": 485,
    "height": 680,
    "revision": "cb3c8a060b24"
  },
  "탑알바입니다": {
    "url": "./covers/book-071.png",
    "source": "CRACKENT · 웹툰 공식 세로 표지",
    "type": "webtoon",
    "width": 890,
    "height": 1334,
    "revision": "76069ec12894"
  },
  "자두사탕러브": {
    "url": "./covers/book-073.jpg",
    "source": "미스터블루 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 580,
    "height": 838,
    "revision": "7e61c9672752"
  },
  "시맨틱 에러": {
    "url": "./covers/book-074.jpg",
    "source": "리디 · 웹툰 개정판 표지",
    "type": "webtoon",
    "width": 480,
    "height": 685,
    "revision": "c81e9635e17d"
  },
  "시나브로": {
    "url": "./covers/book-075.jpg",
    "source": "리디 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "85b18ebc8373"
  },
  "데드맨 스위치": {
    "url": "./covers/book-076.jpg",
    "source": "웹툰가이드 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 149,
    "height": 216,
    "revision": "37c4123da543"
  },
  "주의 평화": {
    "url": "./covers/book-079.jpg",
    "source": "웹툰가이드 · 정사각형 대표 이미지",
    "type": "webtoon",
    "width": 720,
    "height": 720,
    "revision": "a510b37c0503"
  },
  "체험! XX의 현장": {
    "url": "./covers/book-080.jpg",
    "source": "웹툰가이드 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 720,
    "height": 1030,
    "revision": "451c3c505c69"
  },
  "악역, 나 못 하겠어": {
    "url": "./covers/book-081.jpg",
    "source": "리디 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "abedd4aca6a2"
  },
  "등쳐먹는 연애": {
    "url": "./covers/book-082.jpg",
    "source": "레진 글로벌 · 웹툰 소개판 세로 표지",
    "type": "webtoon",
    "width": 840,
    "height": 1120,
    "revision": "0a9cbc56fbbe"
  },
  "집사랑": {
    "url": "./covers/book-086.jpg",
    "source": "레진코믹스 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 840,
    "height": 1120,
    "revision": "a850e49d6bb1"
  },
  "오싹한 베이비": {
    "url": "./covers/book-090.jpg",
    "source": "웹툰가이드 · 웹툰 대표 이미지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "775dcb4ef5d1"
  },
  "위험한 편의점": {
    "url": "./covers/book-091.jpg",
    "source": "웹툰가이드 · 웹툰 대표 이미지",
    "type": "webtoon",
    "width": 151,
    "height": 216,
    "revision": "0bfa15efacec"
  },
  "킬링 스토킹": {
    "url": "./covers/book-092.jpg",
    "source": "레진 글로벌 · 웹툰 소개판 세로 표지",
    "type": "webtoon",
    "width": 840,
    "height": 1120,
    "revision": "f0a2acdf8e9b"
  },
  "귀태": {
    "url": "./covers/book-093.jpg",
    "source": "레진코믹스 · 웹툰 개정판 표지",
    "type": "webtoon",
    "width": 840,
    "height": 1120,
    "revision": "1124c3dc1a84"
  },
  "부서진 소년": {
    "url": "./covers/book-094.jpg",
    "source": "사용자 제공 · 모든 기기 공통 표지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "e2abbd1b71fc",
    "shared": true
  },
  "러브레미디": {
    "url": "./covers/book-096.jpg",
    "source": "레진 글로벌 · 웹툰 소개판 세로 표지",
    "type": "webtoon",
    "width": 840,
    "height": 1120,
    "revision": "69738316a685"
  },
  "너무 가까운 이웃": {
    "url": "./covers/book-098.jpg",
    "source": "레진 공식 · Nice to See You 공개 Introduction판 웹툰 세로 표지",
    "type": "webtoon",
    "width": 840,
    "height": 1120,
    "revision": "6aae0f907b73"
  },
  "Mr.A's Farm": {
    "url": "./covers/book-099.jpg",
    "source": "사용자 제공 · 모든 기기 공통 표지",
    "type": "webtoon",
    "width": 312,
    "height": 312,
    "revision": "794dbe6e4f45",
    "shared": true
  },
  "최애가 소꿉친구라 덕질 난이도 최악": {
    "url": "./covers/book-101.jpg",
    "source": "미스터블루 · 웹툰 세로 대표 표지",
    "type": "webtoon",
    "width": 720,
    "height": 1024,
    "revision": "133c71cc18e9"
  },
  "호랑이 생일 떡": {
    "url": "./covers/book-102.jpg",
    "source": "웹툰가이드 · 웹툰 대표 이미지",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "52b98824dfd2"
  },
  "엔젤 버디": {
    "url": "./covers/book-103.jpg",
    "source": "카카오페이지 · 웹툰 대표 이미지",
    "type": "webtoon",
    "width": 720,
    "height": 972,
    "revision": "efe2ea60c6b4"
  },
  "하사님, 비누 주워주시겠습니까?": {
    "url": "./covers/book-104.jpg",
    "source": "웹툰가이드 · 웹툰 대표 이미지",
    "type": "webtoon",
    "width": 720,
    "height": 720,
    "revision": "e60b26f60278"
  },
  "농담이 진담된다": {
    "url": "./covers/book-105.jpg",
    "source": "미스터블루 · 웹툰 세로 대표 표지",
    "type": "webtoon",
    "width": 580,
    "height": 838,
    "revision": "bbe64bf8aab4"
  },
  "문제적 선도활동": {
    "url": "./covers/book-106.jpg",
    "source": "레진 글로벌 · 웹툰 세로 대표 표지",
    "type": "webtoon",
    "width": 840,
    "height": 1120,
    "revision": "ff443907cc2b"
  },
  "설공찬전": {
    "url": "./covers/book-107.jpg",
    "source": "리디 · 웹툰 대표 표지",
    "type": "webtoon",
    "width": 480,
    "height": 655,
    "revision": "46f5bcea462f"
  },
  "히기에이아": {
    "url": "./covers/book-108.jpg",
    "source": "웹툰가이드 · 히기에이아 웹툰 대표 이미지",
    "type": "webtoon",
    "width": 720,
    "height": 720,
    "revision": "df5e31103d01"
  },
  "그놈은 공이었다": {
    "url": "./covers/book-109.jpg",
    "source": "레진 글로벌 · 그놈은 공이었다(Topsy-Turvy) 웹툰 공식 세로 표지",
    "type": "webtoon",
    "width": 840,
    "height": 1120,
    "revision": "c59313dd82d7"
  },
  "나만의 계약천사": {
    "url": "./covers/book-110.jpg",
    "source": "미스터블루 공식 모바일 웹툰 표지",
    "type": "webtoon",
    "width": 720,
    "height": 1073,
    "revision": "4e28f7a747f7"
  },
  "비상! 청춘기록부": {
    "url": "./covers/book-111.jpg",
    "source": "리디 공식 본편 시리즈 표지",
    "type": "webtoon",
    "width": 960,
    "height": 1392,
    "revision": "f0d4cf95e69e"
  },
  "더티 하이": {
    "url": "./covers/book-112.jpg",
    "source": "웹툰가이드 · 더티 하이 웹툰/만화 작품 표지, 리디 공식 웹툰 메타데이터 대조",
    "type": "webtoon",
    "width": 480,
    "height": 696,
    "revision": "37ae9d9a502f"
  },
  "열여덟의 침대": {
    "url": "./covers/book-113.jpg",
    "source": "미스터블루 · 열여덟의 침대 [개정판] 공식 웹툰 표지",
    "type": "webtoon",
    "width": 720,
    "height": 1073,
    "revision": "3249cb140904"
  }
});
