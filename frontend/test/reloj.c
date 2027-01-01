/*
 * Adelanta o atrasa el reloj de un programa y de los que abre (node, SQLite y Chromium), sin tocar el del ordenador.
 * Las pruebas de navegador suponen que estamos en el 4T: fuera de octubre-diciembre se pasan con esto.
 *   gcc -shared -fPIC -O2 -o <carpeta>/reloj.so frontend/test/reloj.c -ldl
 *   RELOJ=$(( $(date -d '2026-12-30 11:00' +%s) - $(date +%s) )) LD_PRELOAD=<carpeta>/reloj.so node test/<suite>.e2e.cjs
 */
#define _GNU_SOURCE
#include <dlfcn.h>
#include <stdlib.h>
#include <sys/time.h>
#include <time.h>

static long shift(void) { static long s; static int read_; if (!read_) { const char *v = getenv("RELOJ"); s = v ? atol(v) : 0; read_ = 1; } return s; }

int clock_gettime(clockid_t id, struct timespec *t) {
  static int (*real)(clockid_t, struct timespec *);
  if (!real) real = dlsym(RTLD_NEXT, "clock_gettime");
  int r = real(id, t);
  if (!r && (id == CLOCK_REALTIME || id == CLOCK_REALTIME_COARSE)) t->tv_sec += shift();
  return r;
}
int gettimeofday(struct timeval *restrict t, void *restrict z) {
  struct timespec n; (void)z; clock_gettime(CLOCK_REALTIME, &n);
  t->tv_sec = n.tv_sec; t->tv_usec = n.tv_nsec / 1000;
  return 0;
}
time_t time(time_t *out) { struct timespec n; clock_gettime(CLOCK_REALTIME, &n); if (out) *out = n.tv_sec; return n.tv_sec; }
