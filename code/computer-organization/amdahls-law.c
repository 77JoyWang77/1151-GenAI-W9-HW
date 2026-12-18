/* Amdahl's Law（Amdahl 定律）：部分改良、多項改良、反推、平行化與 Gustafson 定律
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined amdahls-law.c -lm
 * 所有比例都是「原本執行時間」的比例，原本的總時間當成 1。
 */
#include <stdio.h>
#include <math.h>

/* 比例 f 的時間快了 s 倍，其他 1 - f 不變 */
double amdahl(double f, double s) {
  double unchanged = 1 - f;              /* 沒被改良的部分，時間不變 */
  double improved = f / s;               /* 被改良的部分，時間變成 1/s */
  double newTime = unchanged + improved; /* 原本時間當 1 */
  return 1 / newTime;                    /* speedup = 舊時間 ÷ 新時間 */
}

/* s 趨近無限大時的上限；f = 1 沒有上限，回傳 -1 */
double amdahlLimit(double f) {
  if (f >= 1) return -1;
  return 1 / (1 - f);                    /* 被改良的部分變成 0，只剩 1 - f */
}

/* 多項改良同時做：f[i] 互不重疊，都是原本總時間的比例 */
double amdahlMulti(const double f[], const double s[], int k) {
  double newTime = 1;
  for (int i = 0; i < k; i++) {
    newTime -= f[i];                     /* 拿掉這部分原本的時間 */
    newTime += f[i] / s[i];              /* 換成加速後的時間 */
  }
  return 1 / newTime;
}

/* 要讓整體快 target 倍，比例 f 的部分至少要快幾倍；做不到回傳 -1 */
double requiredS(double f, double target) {
  double budget = 1 / target - (1 - f);  /* 新時間扣掉不變的部分，留給被改良部分的時間 */
  if (budget <= 0) return -1;            /* 不變的部分就已經超過目標時間 */
  return f / budget;
}

/* 部分快 s 倍，要讓整體快 target 倍，f 至少要多大 */
double requiredF(double s, double target) {
  return (1 - 1 / target) / (1 - 1 / s);
}

/* 平行化：比例 p 可以平均分給 n 個核心，overhead 是額外的通訊時間（原本時間的比例） */
double parallelSpeedup(double p, int n, double overhead) {
  double newTime = (1 - p) + p / n + overhead;
  return 1 / newTime;
}

/* 每次核心數加倍，通訊成本多 c（原本時間的比例） */
double doublingOverhead(int n, double c) {
  int times = 0;
  while ((1 << times) < n) times++;      /* 加倍了幾次：log2(n)，不是 2 的冪次就進位 */
  return times * c;
}

/* Gustafson：在 n 核心上量到序列部分佔 s，同樣的工作給 1 個核心做要多久 */
double gustafson(double s, int n) {
  return s + (1 - s) * n;                /* 平行系統上的時間當 1 */
}

/* 指令比例換成時間比例：這類指令的 cycle ÷ 全部的 cycle */
double timeFraction(double cpiK, double fracK, double cpiAvg) {
  return cpiK * fracK / cpiAvg;
}

/* 改良後量到「加速模式」佔新時間的 g，加速 s 倍，換算原本的比例 f 與整體加速 */
double fractionFromAfter(double g, double s, double *speedup) {
  double oldTime = (1 - g) + g * s;      /* 新時間當 1，加速的部分原本要 g × s */
  *speedup = oldTime;
  return g * s / oldTime;
}

int main(void) {
  /* 基本公式 */
  printf("f=0.4 s=10: %.4f (limit %.4f)\n", amdahl(0.4, 10), amdahlLimit(0.4));
  printf("f=0.3 s=5 : %.4f (limit %.4f)\n", amdahl(0.3, 5), amdahlLimit(0.3));
  printf("f=0.3 s=2 : new time %.4f\n", 1 / amdahl(0.3, 2));
  printf("FP 1.5x: %.4f  sqrt 8x: %.4f\n", amdahl(0.6, 1.5), amdahl(0.6 * 0.25, 8));
  printf("f=1 limit: %.0f\n", amdahlLimit(1));

  /* 多項改良 */
  double f2[] = {0.2, 0.1}, s2[] = {4, 2};
  printf("load 4x store 2x: %.4f\n", amdahlMulti(f2, s2, 2));

  /* 反推 */
  printf("f=0.6 target 2: s >= %.4f\n", requiredS(0.6, 2));
  printf("f=0.6 target 2.5: %.0f\n", requiredS(0.6, 2.5));
  printf("s=100 target 90: f >= %.6f (serial %.6f)\n", requiredF(100, 90), 1 - requiredF(100, 90));
  printf("40%% parallel, 2x: %.0f\n", requiredS(0.4, 2));

  /* 平行化 */
  printf("60%% serial 2 cores: %.4f\n", parallelSpeedup(0.4, 2, 0));
  printf("80%% 8 cores: %.4f, with overhead %.4f\n", parallelSpeedup(0.8, 8, 0),
         parallelSpeedup(0.8, 8, doublingOverhead(8, 0.005)));
  printf("matrix 1000 cores: %.4f\n", parallelSpeedup(1e6 / 1000001.0, 1000, 0));
  for (int n = 1; n <= 1024; n *= 2)
    printf("  n=%4d  p=0.9: %.3f  p=0.99: %.3f\n", n, parallelSpeedup(0.9, n, 0), parallelSpeedup(0.99, n, 0));

  /* Gustafson 與 Amdahl 對照 */
  printf("gustafson s=0.1 n=16: %.4f  amdahl: %.4f\n", gustafson(0.1, 16), parallelSpeedup(0.9, 16, 0));

  /* 指令比例 → 時間比例 */
  double cpiAvg = 0.25 * 4 + 0.75 * 1.5;
  double ft = timeFraction(4, 0.25, cpiAvg);
  printf("FP time fraction %.4f, speedup %.4f\n", ft, amdahl(ft, 2));

  /* 改良後量的比例 */
  double sp;
  double f = fractionFromAfter(0.5, 10, &sp);
  printf("after 50%% enhanced 10x: f=%.4f speedup=%.4f check=%.4f\n", f, sp, amdahl(f, 10));
  return 0;
}
