// 브라우저 단계에서 타 사이트의 화면 삽입을 제한합니다.
if (window.self === window.top) {
  document.documentElement.removeAttribute("data-top-only");
}
