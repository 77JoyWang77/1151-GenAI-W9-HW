/* GCD and Euclidean Algorithm（最大公因數與輾轉相除法）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined gcd-euclid.c -o gcd-euclid
 */
#include <stdio.h>
#include <stdlib.h>
#include <assert.h>

/* 輾轉相除法（迴圈版）：a、b ≥ 0，不全為 0 */
long long gcd(long long a, long long b) {
  while (b != 0) {
    long long r = a % b;                 /* a = q b + r */
    a = b;                               /* gcd(a, b) = gcd(b, r) */
    b = r;
  }
  return a;                              /* b = 0 時 gcd(a, 0) = a */
}

/* 輾轉相除法（遞迴版） */
long long gcdRec(long long a, long long b) {
  if (b == 0) return a;                  /* 終止：gcd(a, 0) = a */
  return gcdRec(b, a % b);               /* 尾遞迴，深度 = 除法次數 + 1 */
}

/* 最小公倍數：先除再乘，避免 a * b 溢位 */
long long lcm(long long a, long long b) {
  return a / gcd(a, b) * b;
}

/* 計算輾轉相除要做幾次除法（餘數變成 0 的那一次也算） */
int gcdSteps(long long a, long long b) {
  int steps = 0;
  while (b != 0) {
    long long r = a % b;
    a = b; b = r;
    steps++;
  }
  return steps;
}

/* 擴展歐幾里得（表格法）：回傳 g = gcd(a, b)，並求出 x、y 使 a x + b y = g */
long long extgcd(long long a, long long b, long long *x, long long *y) {
  long long r0 = a, r1 = b;              /* 每一列都滿足 r = s a + t b */
  long long s0 = 1, s1 = 0;              /* a = 1·a + 0·b */
  long long t0 = 0, t1 = 1;              /* b = 0·a + 1·b */
  while (r1 != 0) {
    long long q = r0 / r1, tmp;
    tmp = r0 - q * r1; r0 = r1; r1 = tmp; /* r(i+1) = r(i-1) − q r(i) */
    tmp = s0 - q * s1; s0 = s1; s1 = tmp; /* s、t 用同一條式子更新 */
    tmp = t0 - q * t1; t0 = t1; t1 = tmp;
  }
  *x = s0; *y = t0;                      /* r1 = 0 時，r0 那一列就是 gcd */
  return r0;
}

/* 擴展歐幾里得（遞迴版）：由 gcd(b, a mod b) 的係數推回 gcd(a, b) 的係數 */
long long extgcdRec(long long a, long long b, long long *x, long long *y) {
  if (b == 0) { *x = 1; *y = 0; return a; }   /* a·1 + 0·0 = a */
  long long x1, y1;
  long long g = extgcdRec(b, a % b, &x1, &y1); /* b x1 + (a mod b) y1 = g */
  *x = y1;                               /* a mod b = a − (a/b) b 代進去整理 */
  *y = x1 - (a / b) * y1;
  return g;
}

/* 解 a x + b y = c（a、b > 0）：無解回傳 0；有解回傳 1，
 * 通解 x = *x0 + k (b/g)、y = *y0 − k (a/g) */
int solveDiophantine(long long a, long long b, long long c,
                     long long *x0, long long *y0, long long *g) {
  long long s, t;
  *g = extgcd(a, b, &s, &t);             /* a s + b t = g */
  if (c % *g != 0) return 0;             /* g 不整除 c：無解 */
  *x0 = s * (c / *g);                    /* 兩邊乘 c/g */
  *y0 = t * (c / *g);
  return 1;
}

/* 向下取整除法（d > 0），C 的 / 對負數向 0 截斷，要調整 */
long long floorDiv(long long n, long long d) {
  long long q = n / d;
  if (n % d != 0 && n < 0) q--;
  return q;
}

/* a x + b y = c 的非負整數解個數（a、b、c > 0） */
long long countNonneg(long long a, long long b, long long c) {
  long long x0, y0, g;
  if (!solveDiophantine(a, b, c, &x0, &y0, &g)) return 0;
  long long db = b / g, da = a / g;      /* x 每次加 b/g、y 每次減 a/g */
  long long kmin = -floorDiv(x0, db);    /* x0 + k db ≥ 0 ⇔ k ≥ ⌈−x0/db⌉ */
  long long kmax = floorDiv(y0, da);     /* y0 − k da ≥ 0 ⇔ k ≤ ⌊y0/da⌋ */
  return kmax >= kmin ? kmax - kmin + 1 : 0;
}

int main(void) {
  /* 基本 gcd / lcm */
  assert(gcd(1066601, 343033) == 1103);
  assert(gcdRec(1066601, 343033) == 1103);
  assert(gcd(252, 198) == 18 && lcm(252, 198) == 2772);
  assert(gcd(252, 198) * lcm(252, 198) == 252LL * 198);
  assert(gcd(12, 21) == 3 && gcd(0, 7) == 7 && gcd(7, 0) == 7);
  printf("gcd(1066601, 343033) = %lld, steps = %d\n", gcd(1066601, 343033), gcdSteps(1066601, 343033));

  /* Lamé：相鄰 Fibonacci 數是最壞情況 */
  long long f[50] = {0, 1};
  for (int i = 2; i < 50; i++) f[i] = f[i - 1] + f[i - 2];
  for (int n = 2; n < 40; n++) assert(gcdSteps(f[n + 1], f[n]) == n - 1);
  printf("gcdSteps(F14 = %lld, F13 = %lld) = %d\n", f[14], f[13], gcdSteps(f[14], f[13]));

  /* 擴展歐幾里得：兩種寫法結果一致且滿足 Bézout 等式 */
  long long x, y, x2, y2;
  for (long long a = 1; a <= 60; a++)
    for (long long b = 1; b <= 60; b++) {
      long long g1 = extgcd(a, b, &x, &y), g2 = extgcdRec(a, b, &x2, &y2);
      assert(g1 == gcd(a, b) && g2 == g1);
      assert(a * x + b * y == g1 && a * x2 + b * y2 == g2);
    }
  extgcd(252, 198, &x, &y);
  printf("252 * %lld + 198 * %lld = %lld\n", x, y, 252 * x + 198 * y);
  extgcd(233, 72, &x, &y);
  printf("233 * %lld + 72 * %lld = 1\n", x, y);

  /* 丟番圖方程 */
  long long x0, y0, g;
  assert(solveDiophantine(3, 5, 47, &x0, &y0, &g) && 3 * x0 + 5 * y0 == 47);
  assert(!solveDiophantine(6, 15, 7, &x0, &y0, &g));
  assert(countNonneg(3, 5, 47) == 3);
  /* 暴力驗算非負解個數 */
  for (long long a = 1; a <= 12; a++)
    for (long long b = 1; b <= 12; b++)
      for (long long c = 1; c <= 80; c++) {
        long long cnt = 0;
        for (long long xx = 0; a * xx <= c; xx++)
          if ((c - a * xx) % b == 0) cnt++;
        assert(countNonneg(a, b, c) == cnt);
      }
  /* Frobenius：3、5 湊不出的最大數是 3·5 − 3 − 5 = 7 */
  assert(countNonneg(3, 5, 7) == 0);
  for (long long c = 8; c <= 100; c++) assert(countNonneg(3, 5, c) > 0);
  printf("all tests passed\n");
  return 0;
}
