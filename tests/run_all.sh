#!/bin/bash
# V1.1.0 全量自测。依赖：在 /workspace/meiye-app 下运行 python3 -m http.server 8765 --bind 127.0.0.1
# 测试别的文件：MEIYE_HTML=/workspace/meiye-app/staging/meiye_test.html bash run_all.sh
cd "$(dirname "$0")"
rm -f result_*.json
for o in file http; do for s in "390 844" "375 667" "360 640" "1440 900"; do
  extra=""; [ "$o $s" = "file 390 844" ] && extra=full
  node e2e.js $o $s $extra 2>&1 | grep -v "^\[.*start$" &
done; wait; done
for o in file http; do for s in "390 844" "375 667" "360 640" "1440 900"; do node v110_checks.js $s $o & done; wait; done
node upgrade.js file & node upgrade.js http & wait
node noidb.js
node sweep.js 390 844 & node sweep.js 375 667 & node sweep.js 360 640 & node sweep.js 1440 900 & wait
node sizecheck.js 360 640; node sizecheck.js 375 667; node sizecheck.js 390 844; node sizecheck.js 1440 900
node demo.js 390 844 file & node demo.js 375 667 file & node demo.js 360 640 http & node demo.js 1440 900 http & wait
node overflow_scan.js 360 640 & node overflow_scan.js 375 667 & node overflow_scan.js 390 844 & node overflow_scan.js 1440 900 & wait
node v102_fixes.js; node v103_checks.js
node clock_demo.js 390 844 & node clock_demo.js 360 640 & wait
