#!/bin/bash
# GitHub Actions 배포 키의 forced command. 이미지를 받아 교체하고, 정상이 아니면 직전 이미지로 되돌린다.
# 사용법: echo <GHCR 토큰> | ssh <host> "deploy <커밋 SHA> <GitHub actor> <docker-compose.yml 의 sha256>"
set -euo pipefail

DIR=/opt/peakda-front
IMAGE_KEY=FRONT_IMAGE
IMAGE_REPO=ghcr.io/peakda/peakda-front

die() {
  echo "[deploy-front] ERROR: $*" >&2
  exit 1
}

read -r cmd sha actor compose_sum extra <<< "${SSH_ORIGINAL_COMMAND:-}" || true
if [[ "${cmd:-}" != deploy || ! "${sha:-}" =~ ^[0-9a-f]{40}$ || ! "${actor:-}" =~ ^[A-Za-z0-9][A-Za-z0-9-]*(\[bot\])?$ \
  || ! "${compose_sum:-}" =~ ^[0-9a-f]{64}$ || -n "${extra:-}" ]]; then
  die "허용되지 않은 명령이다: deploy <sha> <actor> <compose sha256> 만 받는다"
fi

cd "$DIR"
exec 9> .lock
flock -n 9 || die "배포가 이미 진행 중이다"

# compose 를 배포 키로 바꿀 수 있으면 서버 전체 권한과 같아진다. 다르면 멈추고 사람이 올린다.
[[ "$(sha256sum < docker-compose.yml | cut -d' ' -f1)" == "$compose_sum" ]] \
  || die "서버의 docker-compose.yml 이 이 커밋과 다르다. 서버 관리자가 infra/oci/docker-compose.yml 을 $DIR 에 올린 뒤 다시 실행한다"

IFS= read -r -t 30 token || true
[[ -n "${token:-}" ]] || die "stdin 으로 받은 GHCR 토큰이 없다"

DOCKER_CONFIG="$(mktemp -d)"
export DOCKER_CONFIG
trap 'rm -rf "$DOCKER_CONFIG"' EXIT
image="$IMAGE_REPO:$sha"
docker login ghcr.io -u "$actor" --password-stdin <<< "$token" > /dev/null 2>&1 || die "GHCR 로그인 실패"
docker pull --quiet "$image" > /dev/null

previous="$(cat .env 2> /dev/null || true)"
{ grep -v -e "^$IMAGE_KEY=" -e '^$' <<< "$previous" || true; echo "$IMAGE_KEY=$image"; } > .env
if ! docker compose up -d --pull never --wait --wait-timeout 90; then
  docker compose logs --tail 40 || true
  if [[ -n "$previous" ]]; then
    echo "$previous" > .env
    docker compose up -d --pull never --wait --wait-timeout 90 || die "새 이미지도 직전 이미지도 뜨지 않았다"
    die "새 컨테이너가 정상이 아니어서 직전 이미지로 되돌렸다"
  fi
  die "새 컨테이너가 정상이 아니다"
fi

# 되돌릴 수 있게 직전 이미지까지만 남긴다.
previous_image="$(sed -n "s/^$IMAGE_KEY=//p" <<< "$previous")"
if [[ "$previous_image" != "$image" ]]; then
  docker images "$IMAGE_REPO" --format '{{.Repository}}:{{.Tag}}' \
    | grep -vxF -e "$image" -e "${previous_image:-$image}" \
    | xargs -r docker rmi > /dev/null || true
fi
echo "배포 완료: $image"
