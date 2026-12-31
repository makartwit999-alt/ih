#!/bin/sh
# Все решения сразу, частями в параллель: tests/all.sh math|micro [сколько задач на уровень]
cd "$(dirname "$0")" || exit 1
n=${2:-300}; code=0; pids=""
for part in 1 2 3 4 5 6; do
  node run.js "$1" "$n" "$part/6" & pids="$pids $!"
done
for p in $pids; do wait "$p" || code=1; done
exit $code
