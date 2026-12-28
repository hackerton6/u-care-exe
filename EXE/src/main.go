// U-CARE EXE 버전. 홈페이지 파일을 품고 이 PC 안에서만(127.0.0.1) 열어 보여 줍니다.
// 내부 테스트용: 키와 규정 MCP 주소가 들어 있으니 공개하지 마세요.
package main

import (
	"bytes"
	"context"
	"embed"
	"encoding/json"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

//go:embed all:site
var files embed.FS

const (
	addr   = "127.0.0.1:38217" // 주소가 바뀌면 저장된 체크 기록이 안 보이므로 고정합니다.
	origin = "http://" + addr
)

var aiURL = "https://hackathon.aipub.ulsan.ac.kr/v1/chat/completions"

//go:embed secret.txt
var secret string // 첫 줄은 API 키, 둘째 줄은 규정 MCP 주소

func secretLine(n int) string {
	if l := strings.Split(strings.ReplaceAll(secret, "\r", ""), "\n"); n < len(l) {
		return strings.TrimSpace(l[n])
	}
	return ""
}

func askAI(w http.ResponseWriter, r *http.Request) {
	// 다른 웹사이트가 이 프로그램을 통해 묻지 못하게 합니다.
	if r.Method != http.MethodPost || r.Header.Get("Origin") != origin {
		http.Error(w, "forbidden", http.StatusBadRequest)
		return
	}
	forward(w, r, aiURL, http.MaxBytesReader(w, r.Body, 1<<20), "Bearer "+secretLine(0))
}

func findRules(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost || r.Header.Get("Origin") != origin {
		http.Error(w, "forbidden", http.StatusBadRequest)
		return
	}
	var in struct{ Q string }
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&in) != nil || in.Q == "" {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	body, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": 1, "method": "tools/call",
		"params": map[string]any{"name": "search_rule", "arguments": map[string]any{"query": in.Q, "top_k": 8}}})
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()
	forward(w, r.WithContext(ctx), secretLine(1), bytes.NewReader(body), "")
}

func forward(w http.ResponseWriter, r *http.Request, to string, body io.Reader, auth string) {
	req, err := http.NewRequestWithContext(r.Context(), http.MethodPost, to, body)
	if err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json, text/event-stream")
	if auth != "" {
		req.Header.Set("Authorization", auth)
	}
	res, err := (&http.Client{Timeout: 3 * time.Minute}).Do(req)
	if err != nil {
		http.Error(w, "unreachable", http.StatusBadGateway) // 교내망·VPN이 아닐 때
		return
	}
	defer res.Body.Close()
	w.Header().Set("Content-Type", res.Header.Get("Content-Type"))
	w.WriteHeader(res.StatusCode)
	buf := make([]byte, 4096)
	for {
		n, err := res.Body.Read(buf)
		if n > 0 {
			w.Write(buf[:n])
			if f, ok := w.(http.Flusher); ok {
				f.Flush()
			}
		}
		if err == io.EOF || err != nil {
			return
		}
	}
}

// Edge를 주소창 없는 창으로 엽니다. Edge가 없으면 기본 브라우저로 엽니다.
func openWindow() *exec.Cmd {
	data := filepath.Join(os.Getenv("LOCALAPPDATA"), "U-CARE")
	for _, base := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LOCALAPPDATA")} {
		edge := filepath.Join(base, "Microsoft", "Edge", "Application", "msedge.exe")
		if _, err := os.Stat(edge); base == "" || err != nil {
			continue
		}
		c := exec.Command(edge, "--app="+origin+"/", "--user-data-dir="+data, "--window-size=1280,900", "--no-first-run", "--no-default-browser-check", "--disable-background-mode")
		if c.Start() == nil {
			return c
		}
	}
	exec.Command("rundll32", "url.dll,FileProtocolHandler", origin+"/").Start()
	return nil
}

func main() {
	site, err := fs.Sub(files, "site")
	if err != nil {
		panic(err)
	}
	ln, err := net.Listen("tcp", addr)
	if err != nil { // 이미 켜져 있으면 창만 하나 더 엽니다.
		openWindow()
		return
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/api/ai", askAI)
	mux.HandleFunc("/api/rules", findRules)
	static := http.FileServer(http.FS(site))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		static.ServeHTTP(w, r)
	})
	go http.Serve(ln, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != addr {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		mux.ServeHTTP(w, r)
	}))
	began := time.Now()
	if len(os.Args) < 2 || os.Args[1] != "--no-window" {
		if c := openWindow(); c != nil {
			c.Wait()
			if time.Since(began) > 10*time.Second { // 창을 닫으면 프로그램도 끝납니다.
				return
			}
		}
	}
	time.Sleep(12 * time.Hour)
}
