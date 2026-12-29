# U-CARE 중계 서버

홈페이지가 EXE 없이도 규정 MCP를 찾을 수 있게 대신 물어 주는 Cloudflare Worker입니다.
MCP 주소는 Cloudflare의 비밀 값으로만 둡니다. 지금 주소는 https://u-care-relay.hackerton6.workers.dev 입니다.

## 다시 배포할 때

Cloudflare 계정(무료)과 Node.js가 필요합니다. 이 폴더에서 한 줄씩 실행합니다.

1. `npx.cmd wrangler@4 login` (브라우저에서 로그인)
2. `npx.cmd wrangler@4 deploy` (끝에 나오는 `https://u-care-relay.….workers.dev` 주소를 적어 둠)
3. `npx.cmd wrangler@4 secret put MCP_URL` (물으면 `EXE/src/secret.txt` 둘째 줄의 주소를 붙여 넣음)
4. 홈페이지 `app.js`의 `RELAY`에 2번 주소를 넣고 `u-care` 저장소에 올림 (끝에 `/`는 빼기)

## 알아 두기

- 홈페이지 주소(`HOMEPAGE`)에서 온 요청만 받고, 규정 찾기(`search_rule`) 외에는 부를 수 없습니다. 브라우저 밖에서는 출처를 꾸밀 수 있어 IP마다 1분 60회로도 제한합니다.
- 학교 AI는 Cloudflare에서 닿지 않습니다(522). AI 답변은 U-CARE.exe를 거쳐야 합니다.
