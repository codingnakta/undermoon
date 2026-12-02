# 월하사주 (undermoon)

캐릭터 "월하"가 사주를 풀어 주는 모바일 웹 서비스. 사용자와는 한국어로 대화한다.

## 먼저 읽을 문서
- `docs/spec.md` — 기획서 원문. "확정"은 그대로 구현하고 "미정"은 임의로 정하지 않는다.
- `docs/decisions.md` — 미정 항목에 대해 사용자가 내린 결정. 기획서와 다르면 이쪽이 우선한다.
- `docs/saju-engine.md` — 사주 계산 모듈의 기준과 산식.
- `docs/design.md` — 디자인 기준(달밤과 백자). 색, 글꼴, 반복 요소.
- `docs/report-generation.md` — 풀이문 생성 구조, 표현 규칙 검사, 모델별 실측 비용.
- `docs/data-and-access.md` — 계정, 테이블, 접근 규칙과 검증 결과.
- `docs/portraits-and-lucky.md` — 인연의 초상(그림 생성), 행운의 색과 물건, 갈무리(요약). 기획서 밖에서 추가된 기능.
- 초대·궁합 맛보기·친구 연결의 흐름과 누가 무엇을 보는지는 `docs/data-and-access.md`의 6단계 절.
- `docs/share-cards.md` — 공유 카드(1080x1920) 합성, 글자를 칸에 맞추는 방법.
- `docs/payment.md` — PayApp 결제: 흐름, 통보 검증, 환경 변수, 원가 어림.
- `docs/legal.md` — 이용약관·개인정보 처리방침·환불 규정(초안), 동의 기록, 계정 삭제.

## 지켜야 할 것
- 사주 계산은 전부 `src/lib/saju/`의 코드로 한다. LLM에게 계산을 시키지 않는다.
- 계산 기준을 바꾸면 `ENGINE_VERSION`을 올리고, 희귀도 표를 다시 만들고(`npm run rarity:build`), 문서를 고친다.
- 개발은 기획서 13번의 단계 순서를 따른다. 앞 단계의 완료 기준을 통과한 뒤 다음으로 넘어간다.
- 생년월일시 원본은 본인만 읽는다. 궁합 계산은 서버에서만 한다.
- 월하 그림은 변형하거나 합성하지 않는다. `public/assets/`의 준비된 컷만 쓴다.
- API 키 같은 비밀값은 저장소에 넣지 않는다.
- 화면에서는 "리포트" 대신 "풀이"라고 쓴다. 요약 장은 "갈무리"다.
- 결제 전에는 모델을 부르지 않는다. 풀이 열 장은 모두 로그인과 결제 뒤에 쓴다(`chapterAccess`). 결제 전 화면에 모델이 쓴 글을 넣고 싶으면 먼저 사용자에게 묻는다.
- 초상의 그림 지시에는 사용자가 쓴 글을 넣지 않는다. 사주에서 뽑은 값만 쓴다.
- 누르면 화면이 넘어가거나 서버를 다녀오는 버튼은 `busy`를 준다(도는 표시 + 다시 못 누름). 넘어가는 동안의 대기 화면은 `src/app/loading.tsx`.
- 친구에게 내려 주는 것은 별명, 일간, 점수·가닥 수·한 줄 평뿐이다. 궁합 계산 결과 전체(글자와 지지 관계)를 당사자가 읽는 칸에 저장하지 않는다.
- 서비스의 궁합은 `calculateFriendCompatibility`(시주 제외)로 잰다.
- 궁합 풀이는 두 사람이 모두 결제하고 이어져 있을 때만 연다. 판정은 `compatAccess` 하나로 하고, `compat_reports`는 서버만 읽는다.
- 궁합 풀이의 자료(`src/lib/compat/facts.ts`)에는 생년월일시와 일간 말고 다른 글자를 넣지 않는다.
- 관계 유형은 네 가지다: 연인·썸(`lover`), 친구(`friend`), 가족(`family`), 동료(`coworker`).
- 결제됨으로 바꾸는 것은 PayApp의 결제 통보(`/api/payment/payapp/feedback`)뿐이다. 돌아온 주소나 화면에서 온 값으로 결제 기록을 바꾸지 않는다. 금액은 서버 설정값만 쓴다.
- 구매자 휴대폰 번호는 PayApp에 넘기기만 하고 저장하지 않는다. PayApp 가맹점 정보는 환경 변수에만 둔다.
- 개인정보를 처음 받는 곳에서는 동의(약관, 개인정보, 만 14세 이상)를 받고 서버가 다시 확인한다. 받는 항목이나 맡기는 곳, 모델에 넘기는 자료를 바꾸면 `/privacy`의 내용도 고치고 `LEGAL_VERSION`을 올린다.
- 공유 카드에는 별명, 일간, 점수, 한 줄 평만 넣는다. 글자는 `fitText`로 칸에 맞춰 넣는다(칸의 위치는 틀 그림에서 잰 값).

## 명령
- `npm run dev` — 개발 서버
- `npm run build` — 빌드
- `ENABLE_DEV_PAGES=1 npm run dev` 후 `/dev/report` — 견본 글로 전체 리포트 화면 보기 (`?upto=3`이면 쓰는 중 모습, `?pay=2900`이면 결제 전 화면)
- 같은 방식으로 `/dev/friends?view=friends|invite|result` — 친구 목록, 초대 링크, 궁합 맛보기 화면 보기 (`&state=needs-login|can-connect|connected`, `view=start`는 미리 채워진 정보 입력, `view=compat&access=open|needs-me|needs-other`는 궁합 풀이)
- `npm test` — 테스트
- `npm run typecheck` — 타입 검사
- `npm run rarity:build` — 희귀도 빈도표 다시 만들기
- `npx tsx scripts/compare-models.ts` — 모델별 풀이 결과와 비용 비교 (`ANTHROPIC_API_KEY` 필요, 실제 비용 발생)
- `npx tsx scripts/verify-rls.ts` — 실제 프로젝트에서 접근 규칙 검증
- `python3 -I scripts/assets/prepare_assets.py` — `assets-src/`의 원본에서 `public/assets/` 만들기 (`--only lucky`처럼 한 묶음만 가능)
- 같은 방식으로 `/dev/share?kind=solo|pair&case=long` — 견본 공유 카드 보기
- `npm run playground:build` — 계산 확인 페이지(`playground/dist/saju-check.html`) 만들기

## 연결된 도구
- `.mcp.json` — PayApp API 문서 검색 서버(`payapp-api`). PayApp 결제를 고칠 때 API 명세와 샘플 코드를 찾는 데 쓴다. 명령어 목록과 오류 코드는 꾸러미 안에 있고, 안내 문서와 샘플 코드는 `docs.payapp.kr`에서 가져온다(이 프로젝트의 클라우드 환경에 그 주소를 허용해 두었다). 버전을 고정해 두었으니(1.0.2) 올릴 때는 내용을 확인하고 올린다.

## 진행 상황
- 1단계 사주 계산 모듈: 완료
- 2단계 프로젝트 뼈대, 디자인 기준, 에셋 연결: 완료 (랜딩 `/`, 정보 입력 `/start`, 여덟 글자 `/report/preview`)
- 3단계 무료 맛보기: 처음에는 0~1챕터를 무료로 썼지만 **지금은 무료로 쓰는 장이 없다**(사용자 결정, 2026-12-02). 결제 전 화면(`/report/preview`)은 계산된 여덟 글자·일간·희귀도만 보여 주고 모델을 부르지 않는다. 풀이가 어떤 글인지는 견본(`/sample`)으로 보여 준다
- 4단계 가입, DB, 접근 통제: 완료. 테이블과 접근 규칙을 적용하고 검증함. 구글 로그인은 배포 환경에서 확인됨
- 5단계 결제와 전체 풀이: 코드 완료. 가격은 2,900원(정가 5,900원)이고 PayApp 결제를 거쳐 연다(`POST /api/payment/request` → PayApp → `POST /api/payment/payapp/feedback`). 배포 환경에 PayApp 가맹점 정보 네 개가 들어가 있다. **2026-12-02에 실제 결제로 확인함**: 결제 → 결제완료 통보 → 풀이 열림, PayApp에서 취소 → 승인취소 통보 → 다시 잠김
- 추가 기능(기획서 밖): 인연의 초상 두 장, 행운의 색과 물건, 갈무리, 분량 늘린 지시문. 코드 완료
- **실제 모델로 확인하지 못한 것**: 2~9장 글 생성, 초상 그림 생성. 이 작업 환경에 쓸 수 있는 키가 없었다. 배포 환경에서 처음 돌아간다
- 6단계 초대, 친구, 궁합 맛보기: 코드 완료. 테이블과 접근 규칙을 적용하고 검증함 (`/friends`, `/invite/[token]`, `/invite/[token]/result`). 받은 사람은 점수를 본 뒤 로그인만 하면 이어지고, 맛보기 때 적은 별명과 생년월일은 `/start`에 미리 채워진다. 링크 만들기부터 잇기까지의 실제 흐름은 배포 환경에서 돌아간다
- 7단계 궁합 풀이: 코드 완료 (`/friends/[id]`, `POST /api/compat/report`). 테이블과 접근 규칙을 적용하고 검증함. 열람 조건은 테스트로 확인함. 실제 모델로 글을 쓰는 것은 배포 환경에서 처음 돌아간다
- 8단계 공유 카드: 코드 완료 (`GET /api/share/solo`, `GET /api/share/pair`). 견본 값으로 그린 카드에서 글자가 칸 밖으로 나가지 않는 것을 확인함. 로그인한 사용자의 실제 기록으로 만드는 것은 배포 환경에서 처음 돌아간다
- 약관·개인정보 처리방침·환불 규정(`/terms`, `/privacy`, `/refund`), 동의 기록, 계정 삭제(`/account`): 코드 완료. 문서는 법률 검토를 받지 않은 초안이다. 계정 삭제는 배포 환경에서 확인해야 한다
- 기획서의 8단계가 모두 코드로 들어갔다. 남은 것: 약관의 법률 검토, 사업자등록 여부 확인, 초대·궁합·공유 카드의 실사용 확인

## 구조
- `vercel.json` — 서버가 도는 곳(서울 리전). DB와 결제 대행사가 한국에 있다
- `src/config/app.ts` — 서비스 설정값(이름, 가격과 정가, 운영자 정보, 기간)
- `src/lib/saju/` — 사주 계산 모듈
- `src/lib/llm/` — 모델 호출부 (교체 가능)
- `src/lib/report/` — 챕터 정의, 프롬프트, 모델에 넘길 자료, 표현 규칙 검사
- `src/lib/image/` — 그림 생성 호출부 (교체 가능)
- `src/lib/portrait/` — 초상에 누구를 그릴지 사주에서 정하는 규칙
- `src/lib/lucky.ts` — 행운의 색과 물건
- `src/lib/payment/` — PayApp 결제요청과 통보 검증 (DB를 건드리지 않는 부분)
- `src/lib/share/` — 공유 카드 합성과 글자 맞추기. 글꼴은 `src/assets/fonts/`
- `src/lib/compat/` — 궁합: 한 줄 평(정해진 문장), 열람 조건, 모델에 넘길 자료, 프롬프트, 표현 규칙 검사
- `src/lib/supabase/` — 브라우저용, 사용자 권한 서버용, 서버 전용(비밀 키) 클라이언트
- `src/lib/data/` — 사주와 리포트, 초대와 친구 관계, 궁합 풀이를 읽고 쓰는 곳
- `supabase/migrations/` — 테이블과 접근 규칙 (프로젝트에 적용된 상태와 같게 유지)
- `src/lib/assets.ts` — 그림 경로
- `src/app/` — 화면. `actions.ts`는 서버에서 입력을 검증하고 사주를 계산한다
- `src/components/` — 반복해서 쓰는 화면 요소
