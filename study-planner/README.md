# 나만의 플래너 (Cloudflare Pages)

## 1. GitHub에 올리기
1. github.com → New repository → 이름 `study-planner`, **Private** → Create
2. "uploading an existing file" 링크 → 이 폴더 안의 `public`, `functions` 폴더와 `README.md`를 끌어다 놓기 → Commit
   (zip 파일 자체가 아니라 압축을 푼 안의 내용을 올린다. `public`과 `functions`가 저장소 맨 위에 보여야 한다.)

## 2. Cloudflare Pages 만들기
1. dash.cloudflare.com → Workers & Pages → Create application → 화면 맨 아래 "Continue to Pages"(또는 Pages 탭) → Git 저장소 가져오기 → `study-planner`
   (위쪽의 큰 "Continue with GitHub" 버튼은 Workers를 만들 수 있으니 누르지 않는다. Artifacts도 선택하지 않는다.)
2. Framework preset: None / Build command: 비움 / Build output directory: `public` → Deploy

## 3. 데이터베이스 연결
1. Storage & Databases → D1 → Create database → 이름 `planner`
2. Pages 프로젝트 → Settings → Bindings → Add → D1 database
   - Variable name: `DB` (대문자 그대로) / Database: `planner`
   (표는 처음 동기화할 때 자동으로 만들어진다.)

## 4. 비밀 값 등록
Pages 프로젝트 → Settings → Variables and Secrets → Add (Type: Secret)
- `SYNC_KEY`: 직접 정한 긴 동기화 암호 (다른 곳에서 쓰는 비밀번호는 쓰지 않는다)
- `NEIS_KEY`: open.neis.go.kr 에서 발급받은 인증키 (급식·학사일정을 쓸 때)

## 5. 다시 배포
Deployments → 최근 배포의 ··· → Retry deployment (3·4번 설정은 다시 배포해야 적용된다.)

## 6. 아이폰·아이패드
1. Safari에서 `https://<프로젝트이름>.pages.dev` 열기 → 공유 → 홈 화면에 추가
2. **홈 화면 아이콘으로 연 다음**, 홈의 설정에서 동기화 암호와 학교 이름 입력

## 7. 열품타 캡처 읽기 (선택)
1. Pages 프로젝트 → Settings → Bindings → Add → **Workers AI** → Variable name: `AI` (대문자 그대로)
2. Deployments → 최근 배포의 ··· → Retry deployment
3. 앱의 기록 탭 → 캡처 올리기

## 8. 위젯 (선택)
앱의 홈 → **위젯**에 나오는 순서대로 한다. 코드는 `public/widget.js`(오늘)와 `public/calendar.js`(캘린더), 위젯이 읽는 주소는 `/api/device`와 `/api/month`이다.
동기화 암호는 코드에 적지 않고, Scriptable에서 처음 실행할 때 입력한다(아이폰 키체인에 저장).

## 9. 영어 단어 시험
교재와 단어, 인정하는 뜻은 `public/words.js`에 있다. 새 교재는 "@ 저장이름 교재명" 줄로 시작하고, 그 아래에 과와 단어를 적는다.
목록에 없는 답은 `/api/word`가 Workers AI로 판정한다(7번의 `AI` 바인딩을 함께 쓴다). 바인딩이 없으면 목록만으로 채점한다.

## 10. 백업
앱의 설정 → **백업과 되살리기**에서 모든 기록을 JSON 파일로 저장하고 되살린다. 동기화 암호는 파일에 들어가지 않는다.
