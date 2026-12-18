# 이음 통합 AI 인텔리전스 UI 목업 (내부 회의용)

파트별 화면 목업 8개(통합 홈 · 마케팅 AI · 마케팅 AI 대화 · 콘텐츠 AI 대화 · 콘텐츠 검수함 · 영업정산 · 시공정산 · 제작정산)를
한 사이트에서 눌러보면서, 각 화면 아래 **화면 구성 메모를 편집**하고 **회의 기록을 쌓을 수 있는** 내부용 웹앱입니다.
메모와 기록은 서버 DB(SQLite)에 저장되어 접속하는 전원이 같은 내용을 봅니다.

- 비밀번호 게이트: 환경변수 `SITE_PASSWORD`로 내부용 보호
- 외부 패키지 없음: Node.js(22.5 이상)만 있으면 실행됩니다

---

## 방법 1. Railway에 배포하기 (추천, 가장 쉬움)

Railway는 파일 저장 공간(볼륨)을 붙일 수 있어서 회의 기록이 재배포 후에도 유지됩니다.

1. [railway.app](https://railway.app) 가입 후 **New Project** 클릭
2. 이 폴더를 GitHub 저장소에 올린 뒤 **Deploy from GitHub repo** 선택
   - GitHub이 어렵다면: Railway CLI 설치 후 이 폴더에서 `railway up` 실행
3. 프로젝트 화면에서 서비스 선택 → **Variables** 탭 → 아래 환경변수 추가
   - `SITE_PASSWORD` = 팀에서 쓸 비밀번호 (예: 내부 공유용으로 정한 값)
   - `DATA_DIR` = `/app/data`
4. **Volumes** 탭 → **Add Volume** → Mount Path에 `/app/data` 입력
   - 이걸 안 하면 재배포할 때 회의 기록이 초기화됩니다. 꼭 붙이세요.
5. **Settings → Networking → Generate Domain** 클릭하면 접속 주소가 생깁니다.
6. 그 주소를 팀에 공유하고, 비밀번호는 따로 전달하세요.

## 방법 2. Render에 배포하기

1. [render.com](https://render.com) 가입 → **New → Web Service**
2. GitHub 저장소 연결 (이 폴더를 올린 저장소)
3. 설정값
   - Runtime: **Docker** (폴더 안 Dockerfile을 자동으로 읽습니다)
   - Instance Type: 무료 플랜은 일정 시간 미사용 시 잠들고 디스크가 초기화될 수 있어, 기록 유지가 필요하면 유료 플랜 + Persistent Disk 권장
4. **Environment**에서 `SITE_PASSWORD`, `DATA_DIR=/app/data` 추가
5. 유료 플랜이면 **Disks**에서 `/app/data` 경로로 디스크 추가
6. 배포 완료 후 나오는 `*.onrender.com` 주소를 공유하세요.

## 방법 3. 회사 서버 / 개인 PC에서 직접 실행

Node.js 22.5 이상이 설치돼 있으면 됩니다.

```bash
cd ieum-intelligence-app
SITE_PASSWORD=원하는비밀번호 node server.js
```

브라우저에서 `http://localhost:3000` 접속. 같은 네트워크 팀원이 보려면
`http://내PC의IP:3000` 으로 접속하게 하면 됩니다. (방화벽에서 3000 포트 허용 필요)

Docker가 있으면:

```bash
docker build -t ieum-app .
docker run -d -p 3000:3000 -e SITE_PASSWORD=원하는비밀번호 -v ieum-data:/app/data ieum-app
```

## Vercel은 왜 추천하지 않나요?

Vercel은 서버리스 방식이라 파일 DB(SQLite)가 재배포·재시작 때 초기화됩니다.
회의 기록이 사라지면 안 되므로 Railway/Render처럼 디스크를 붙일 수 있는 곳을 쓰세요.
(나중에 실제 운영 시스템으로 갈 때는 DB를 별도 서비스로 분리하면 됩니다.)

---

## 환경변수

| 이름 | 설명 | 기본값 |
|---|---|---|
| `SITE_PASSWORD` | 접속 비밀번호. 설정하지 않으면 비밀번호 없이 열립니다 | (없음) |
| `PORT` | 서버 포트 | 3000 |
| `DATA_DIR` | DB 파일이 저장될 폴더 | `./data` |

## 데이터 백업

회의 기록은 `DATA_DIR/app.db` 파일 하나에 들어 있습니다.
이 파일만 복사해 두면 백업 완료입니다. 복원할 때는 같은 위치에 덮어쓰면 됩니다.

## 폴더 구성

```
ieum-intelligence-app/
├─ server.js        서버 (API + 정적 파일 + 비밀번호 게이트)
├─ public/
│  ├─ index.html    화면 틀·스타일
│  ├─ app.js        8개 화면 목업 + 메모/회의기록 기능
│  └─ logo.svg      창호마스터 이음 공식 로고
├─ Dockerfile
├─ package.json
└─ README.md        이 파일
```

## 주의

- 이건 기획 회의용 목업입니다. 화면 속 수치는 예시이고 실제 광고·정산 데이터와 연결돼 있지 않습니다.
- 비밀번호는 팀 내부에서만 공유하세요. 링크를 아는 사람도 비밀번호 없이는 들어올 수 없습니다.
