#!/bin/sh
# U-CARE.exe 다시 만들기 (Go 1.21 이상). src/site는 홈페이지 파일, src/secret.txt는 키와 규정 MCP 주소입니다.
set -e
cd "$(dirname "$0")/src"
go run github.com/tc-hib/go-winres@v0.3.3 simply --arch amd64 --icon site/assets/anim8.png --manifest gui --product-name U-CARE --file-description "U-CARE" --original-filename U-CARE.exe
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H windowsgui" -o ../U-CARE.exe .
