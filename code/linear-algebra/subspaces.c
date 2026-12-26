/* Vector Spaces and Subspaces（向量空間與子空間）
 * 用 W 的成員檢查子空間三條件：零向量、加法封閉、純量乘法封閉；
 * 以及一步檢查 c·u + v ∈ W。
 * 向量一律存成 long v[4]：ℝ² 用前 2 格、ℝ³ 用前 3 格、
 * 2×2 矩陣 [a b; c d] 存成 (a, b, c, d)、多項式 a + bx + cx² 存成 (a, b, c)。
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined subspaces.c
 */
#include <stdio.h>

#define N 4
typedef int (*InSet)(const long v[N]);

/* ---------- 向量運算（逐格做，t 可以和 u 或 v 是同一個陣列） ---------- */
void vadd(const long u[N], const long v[N], long t[N]) {
  for (int i = 0; i < N; i++) t[i] = u[i] + v[i];
}

void vscale(long c, const long u[N], long t[N]) {
  for (int i = 0; i < N; i++) t[i] = c * u[i];
}

/* ---------- 集合 W：回傳 1 表示 v 在 W 裡 ---------- */
/* ℝ² */
int lineThroughOrigin(const long v[N]) { return v[0] + v[1] == 0; }   /* x + y = 0 */
int lineMissOrigin(const long v[N])    { return v[0] + v[1] == 1; }   /* x + y = 1 */
int bothAxes(const long v[N])          { return v[0] * v[1] == 0; }   /* xy = 0：x 軸 ∪ y 軸 */
int rightHalfPlane(const long v[N])    { return v[0] >= 0; }          /* x ≥ 0 */
int firstQuadrant(const long v[N])     { return v[0] >= 0 && v[1] >= 0; }
int lineX2Y(const long v[N])           { return v[0] == 2 * v[1]; }   /* x = 2y */
int parabola(const long v[N])          { return v[1] == v[0] * v[0]; }  /* y = x² */
int zeroOnly(const long v[N])          { return v[0] == 0 && v[1] == 0; }
/* ℝ³ */
int lineInR3(const long v[N])  { return v[0] == 2 * v[1] && v[2] == 0; }  /* x = 2y 且 z = 0 */
int planeInR3(const long v[N]) { return v[0] + v[1] + v[2] == 0; }        /* x + y + z = 0 */
int planeZ1(const long v[N])   { return v[2] == 1; }                      /* z = 1 */
int cone(const long v[N])      { return v[0] * v[0] + v[1] * v[1] == v[2] * v[2]; }  /* x² + y² = z² */
/* 2×2 矩陣 [a b; c d] = (v[0], v[1], v[2], v[3]) */
int symmetric(const long v[N])     { return v[1] == v[2]; }                         /* Aᵀ = A */
int skewSymmetric(const long v[N]) { return v[0] == 0 && v[3] == 0 && v[1] == -v[2]; } /* Aᵀ = −A */
int traceZero(const long v[N])     { return v[0] + v[3] == 0; }
int traceOne(const long v[N])      { return v[0] + v[3] == 1; }
int singular(const long v[N])      { return v[0] * v[3] - v[1] * v[2] == 0; }       /* det A = 0 */
int invertible(const long v[N])    { return v[0] * v[3] - v[1] * v[2] != 0; }
int squareZero(const long v[N]) {                                                   /* A² = 0 */
  long a = v[0], b = v[1], c = v[2], d = v[3];
  return a * a + b * c == 0 && a * b + b * d == 0 && c * a + d * c == 0 && c * b + d * d == 0;
}
/* 多項式 p(x) = a + bx + cx² = (v[0], v[1], v[2]) */
int rootAtOne(const long v[N])   { return v[0] + v[1] + v[2] == 0; }   /* p(1) = 0 */
int constantOne(const long v[N]) { return v[0] == 1; }                 /* p(0) = 1 */

/* ---------- 子空間檢查 ---------- */
/* 用 W 的兩個成員 u、v 和純量 c 檢查三條件；回傳 0 表示找到反例，*fail 記下是第幾條 */
int checkSubspace(InSet inW, const long u[N], const long v[N], long c, int *fail) {
  long zero[N] = {0}, t[N];
  *fail = 0;
  if (!inW(zero)) { *fail = 1; return 0; }     /* 條件 1：零向量不在 W 裡 */
  vadd(u, v, t);                               /* t = u + v */
  if (!inW(t)) { *fail = 2; return 0; }        /* 條件 2：u + v 跑出 W */
  vscale(c, u, t);                             /* t = c·u */
  if (!inW(t)) { *fail = 3; return 0; }        /* 條件 3：c·u 跑出 W */
  return 1;                                    /* 這組樣本都通過（不是證明，只是沒找到反例） */
}

/* 一步檢查：W 非空（看 0 在不在）且 c·u + v ∈ W；c = 1 就是加法、v = 0 就是純量乘法 */
int checkOneStep(InSet inW, const long u[N], const long v[N], long c, int *fail) {
  long zero[N] = {0}, t[N];
  *fail = 0;
  if (!inW(zero)) { *fail = 1; return 0; }     /* 子空間一定含 0；不含就不用再檢查 */
  vscale(c, u, t);                             /* t = c·u */
  vadd(t, v, t);                               /* t = c·u + v */
  if (!inW(t)) { *fail = 4; return 0; }        /* c·u + v 跑出 W */
  return 1;
}

/* ---------- 測試：在小範圍的整數成員裡窮舉，確認每個集合的結論 ---------- */
typedef struct { const char *name; InSet f; int dim; int isSub; } Case;

static int members(const Case *cs, long M[][N]) {
  int cnt = 0;
  long v[N];
  for (long a = -2; a <= 2; a++)
    for (long b = -2; b <= 2; b++)
      for (long c = -2; c <= 2; c++)
        for (long d = -2; d <= 2; d++) {
          v[0] = a; v[1] = b;
          v[2] = cs->dim >= 3 ? c : 0;
          v[3] = cs->dim >= 4 ? d : 0;
          if ((cs->dim < 3 && c != 0) || (cs->dim < 4 && d != 0)) continue;
          if (!cs->f(v)) continue;
          for (int i = 0; i < N; i++) M[cnt][i] = v[i];
          cnt++;
        }
  return cnt;
}

int main(void) {
  static long M[700][N];
  const long C[] = {-2, -1, 0, 1, 2, 3};
  const Case cases[] = {
    {"x + y = 0", lineThroughOrigin, 2, 1}, {"x + y = 1", lineMissOrigin, 2, 0},
    {"xy = 0", bothAxes, 2, 0}, {"x >= 0", rightHalfPlane, 2, 0},
    {"x >= 0, y >= 0", firstQuadrant, 2, 0}, {"x = 2y", lineX2Y, 2, 1},
    {"y = x^2", parabola, 2, 0}, {"{0}", zeroOnly, 2, 1},
    {"x = 2y, z = 0", lineInR3, 3, 1}, {"x + y + z = 0", planeInR3, 3, 1},
    {"z = 1", planeZ1, 3, 0}, {"x^2 + y^2 = z^2", cone, 3, 0},
    {"A^T = A", symmetric, 4, 1}, {"A^T = -A", skewSymmetric, 4, 1},
    {"tr A = 0", traceZero, 4, 1}, {"tr A = 1", traceOne, 4, 0},
    {"det A = 0", singular, 4, 0}, {"invertible", invertible, 4, 0},
    {"A^2 = 0", squareZero, 4, 0}, {"p(1) = 0", rootAtOne, 3, 1},
    {"p(0) = 1", constantOne, 3, 0},
  };
  int bad = 0;
  for (size_t k = 0; k < sizeof cases / sizeof cases[0]; k++) {
    int m = members(&cases[k], M), ok = 1, okOne = 1, fail = 0, first = 0;
    long zero[N] = {0};
    if (m == 0) { if (!cases[k].f(zero)) ok = okOne = 0, first = 1; }
    for (int i = 0; i < m && ok; i++)
      for (int j = 0; j < m && ok; j++)
        for (int q = 0; q < 6 && ok; q++)
          if (!checkSubspace(cases[k].f, M[i], M[j], C[q], &fail)) { ok = 0; first = fail; }
    for (int i = 0; i < m && okOne; i++)
      for (int j = 0; j < m && okOne; j++)
        for (int q = 0; q < 6 && okOne; q++)
          if (!checkOneStep(cases[k].f, M[i], M[j], C[q], &fail)) okOne = 0;
    printf("%-18s members=%3d  三條件:%s%s  一步:%s\n", cases[k].name, m, ok ? "通過" : "反例，條件 ",
           ok ? "" : (first == 1 ? "1" : first == 2 ? "2" : "3"), okOne ? "通過" : "反例");
    if (ok != cases[k].isSub || okOne != cases[k].isSub) { printf("  ** 與預期不符\n"); bad++; }
  }
  /* 頁面例子：u = (1, 0)、v = (0, 1) 都在 xy = 0 裡，u + v = (1, 1) 不在 */
  long u[N] = {1, 0, 0, 0}, v[N] = {0, 1, 0, 0};
  int fail = 0;
  checkSubspace(bothAxes, u, v, 2, &fail);
  printf("xy = 0, u = (1,0), v = (0,1): fail = %d\n", fail);
  /* x ≥ 0：u = (2, 1)，c = −1 → (−2, −1) 跑出半平面 */
  long u2[N] = {2, 1, 0, 0}, v2[N] = {0, 3, 0, 0};
  checkSubspace(rightHalfPlane, u2, v2, -1, &fail);
  printf("x >= 0, u = (2,1), c = -1: fail = %d\n", fail);
  printf(bad ? "FAILED\n" : "all cases match\n");
  return bad != 0;
}
