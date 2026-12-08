#!/bin/bash
# V1.1.2 缩减自测（分批，结果写日志）
cd /workspace/meiye-app/tests
export MEIYE_HTML=${MEIYE_HTML:-/workspace/meiye-app/staging/meiye_test.html}
L=v112_logs
node home_fab.js file > $L/home_fab_file.log 2>&1; echo "home_fab file exit $?"
node sep_check.js > $L/sep.log 2>&1; echo "sep exit $?"
for t in 2026-12-08T10:30 2026-12-08T15:30 2026-12-08T20:30 2026-12-12T15:30 2026-12-19T20:30 2026-12-26T10:30 2027-01-15T15:30 2027-03-06T20:30; do
  node demo_extra.js ${t}:00+07:00 > $L/demo_extra_${t/:/}.log 2>&1; echo "demo_extra $t exit $?"
done
node e2e.js file 390 844 > $L/e2e_file_390.log 2>&1; echo "e2e file 390 exit $?"
echo ALLDONE
