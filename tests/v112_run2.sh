#!/bin/bash
cd /workspace/meiye-app/tests
export MEIYE_HTML=${MEIYE_HTML:-/workspace/meiye-app/staging/meiye_test.html}
L=v112_logs
node home_fab.js http > $L/home_fab_http.log 2>&1; echo "home_fab http exit $?"
node e2e.js file 360 640 > $L/e2e_file_360.log 2>&1; echo "e2e file 360 exit $?"
node back_nav.js file > $L/back_nav_file.log 2>&1; echo "back_nav file exit $?"
echo ALLDONE
