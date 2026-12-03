#!/bin/bash
# Responsive overflow test at all required viewport widths.
set -e
URL="${1:-http://localhost:3000/}"
WIDTHS=(320 360 375 390 393 414 430 768 1024 1280 1536)

for W in "${WIDTHS[@]}"; do
  agent-browser set viewport "$W" 900 >/dev/null
  agent-browser open "$URL" >/dev/null
  agent-browser wait --load networkidle >/dev/null 2>&1 || true
  sleep 1.5
  RES=$(agent-browser eval "(() => {
    const vw = window.innerWidth;
    const sw = document.documentElement.scrollWidth;
    const bw = document.body.scrollWidth;
    let overflowCount = 0;
    const offenders = [];
    document.querySelectorAll('body *').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.left < -1 || r.right > vw + 1)) {
        overflowCount++;
        if (offenders.length < 3) {
          offenders.push(el.tagName + '.' + String(el.className).split(' ').slice(0,2).join('.'));
        }
      }
    });
    return JSON.stringify({vw, sw, bw, overflowCount, offenders});
  })()")
  echo "${W}px => ${RES}"
done
