#!/bin/sh
# Все проверки сразу, частями в параллель: tests/all.sh [сколько задач на уровень]
cd "$(dirname "$0")" || exit 1
n=${1:-300}; code=0; pids=""
for part in neg,frac,rowop,addr,mul,isinv,det2,inv2,minor,det3,inv3 gauss,jordan,fits,aug,elim,back,count,invgj \
  lp1,lp2 canon,wrow,zrow,choose,pivot,readplan,point tr1,tr2 pot,delta,cycle,trread,texts; do
  node run.js "$n" "$part" & pids="$pids $!"
done
for p in $pids; do wait "$p" || code=1; done
exit $code
