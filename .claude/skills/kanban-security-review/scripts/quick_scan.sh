#!/usr/bin/env bash
# kanban-security-review 1차 기계적 스캔.
# 문맥 판단 없이 grep으로 잡을 수 있는 패턴만 찾는다 (RLS 정책 논리, IDOR 등은 사람/모델이 직접 읽고 판단해야 함).
# 결과는 "확인이 필요한 후보"일 뿐, 오탐이 섞여 있을 수 있다.

set -uo pipefail
cd "$(git rev-parse --show-toplevel 2>/dev/null || pwd)"

hit=0
section() { echo; echo "== $1 =="; }
report() { if [ -n "$2" ]; then echo "$2"; hit=1; fi; }

section "1) .env 파일이 git에 커밋된 적 있는지"
report "" "$(git log --all --full-history --diff-filter=A --name-only -- '.env' '.env.local' '.env.*.local' 2>/dev/null | grep -v '^$')"

section "2) NEXT_PUBLIC_ 접두사가 붙은 SERVICE_ROLE/SECRET 계열 변수명"
report "" "$(grep -rnE 'NEXT_PUBLIC_[A-Z_]*(SERVICE_ROLE|SECRET|PRIVATE)' --include='*.ts' --include='*.tsx' --include='.env*' . 2>/dev/null | grep -v node_modules)"

section "3) service_role 키를 참조하는 코드 (서버 전용 파일인지 직접 확인 필요)"
report "" "$(grep -rniE 'service_role' --include='*.ts' --include='*.tsx' . 2>/dev/null | grep -v node_modules)"

section "4) dangerouslySetInnerHTML 사용처 (sanitize 여부 직접 확인)"
report "" "$(grep -rn 'dangerouslySetInnerHTML' --include='*.tsx' --include='*.ts' . 2>/dev/null | grep -v node_modules)"

section "5) 코드에 하드코딩된 것으로 보이는 JWT/시크릿 리터럴"
report "" "$(grep -rnE "eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}" --include='*.ts' --include='*.tsx' . 2>/dev/null | grep -v node_modules)"

section "6) GET 핸들러에서 상태 변경(delete/update/insert)을 하는지 (CSRF 후보)"
report "" "$(grep -rlE 'export (async )?function GET' --include='route.ts' . 2>/dev/null | grep -v node_modules | xargs -r grep -lE '\.(delete|update|insert|upsert)\(' 2>/dev/null)"

section "7) .rpc() 호출 목록 (동적 SQL 조립 여부는 해당 Postgres 함수 정의를 직접 확인)"
report "" "$(grep -rnE '\.rpc\(' --include='*.ts' --include='*.tsx' . 2>/dev/null | grep -v node_modules)"

section "8) RLS 미적용 가능성 — 마이그레이션에 create table은 있는데 같은 테이블명의 enable row level security가 없는 경우"
tables=$(grep -rhoE 'create table (public\.)?[a-zA-Z_]+' supabase/migrations 2>/dev/null | awk '{print $NF}' | sed 's/public\.//' | sort -u)
for t in $tables; do
  if ! grep -rqE "alter table (public\.)?$t enable row level security" supabase/migrations 2>/dev/null; then
    echo "테이블 '$t' 에 대한 'enable row level security' 구문을 찾지 못함 — 직접 확인 필요"
    hit=1
  fi
done

echo
if [ "$hit" = "0" ]; then
  echo "1차 스캔에서 기계적으로 잡히는 후보 없음. (checklist.md 기준 수동 리뷰는 별도로 필요)"
fi
