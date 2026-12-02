<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## 개발 완료 보고서 작성 규칙

앞으로 모든 개발 완료 보고서는 ChatGPT에 그대로 전달하여 검토할 수 있도록 다음 규칙을 적용한다.

- 개발 완료 보고서 전체를 하나의 Markdown 코드 블록으로 감싼다.
- 코드 블록 내부에 보고서 전문을 포함한다.
- 여러 코드 블록으로 분리하지 않는다.
- 복사 후 별도의 편집 없이 ChatGPT에 전달할 수 있어야 한다.
- Preview 및 Production URL은 생략하지 않고 실제 전체 URL을 제공한다.
- Git SHA, Deployment ID, 주요 데이터 SHA-256은 축약하지 않는다.
- 검증하지 못한 사항은 통과로 처리하지 않는다.
- 실행하지 않은 작업은 미실행으로 명시한다.
- 불필요한 인사말이나 반복 설명은 생략한다.
- 승인 및 배포 여부를 명확하게 구분한다.
- 기존 상세 보고서 파일은 계속 저장한다.

### 기본 보고서 구성

1. 작업명
2. 최종 판정
3. 주요 변경 사항
4. 변경 파일
5. 데이터 검증 결과
6. 자동화 테스트
7. TypeScript 및 Build
8. 브라우저 E2E
9. Git SHA
10. Preview URL 및 Deployment ID
11. 실제 검수 URL
12. 기존 데이터 보존 여부
13. 주요 SHA-256
14. 승인·게시·Production 배포 여부
15. 발견된 문제 및 미확인 사항
16. 롤백 지점
17. 권장 다음 작업

해당하지 않는 항목은 생략하거나 `해당 없음`으로 표시한다.
