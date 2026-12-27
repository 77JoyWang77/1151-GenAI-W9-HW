/* linear-transformations.c — 線性變換：標準矩陣、由基底的像求 T、ℝ² 幾何變換、合成、kernel 與 range
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined linear-transformations.c -lm */
#include <stdio.h>
#include <math.h>

#define EPS 1e-9
#define PI 3.14159265358979323846

typedef struct { double x, y; } Vec2;
typedef struct { double a, b, c, d; } Mat2;     /* [a b; c d]：第 1 行 (a, c)、第 2 行 (b, d) */

const Vec2 E1 = { 1, 0 }, E2 = { 0, 1 };

Vec2 add(Vec2 u, Vec2 v) { Vec2 w = { u.x + v.x, u.y + v.y }; return w; }
Vec2 scale(double k, Vec2 v) { Vec2 w = { k * v.x, k * v.y }; return w; }

Vec2 apply(Mat2 A, Vec2 v) {                    /* T(v) = Av */
  Vec2 w = { A.a * v.x + A.b * v.y, A.c * v.x + A.d * v.y };
  return w;
}

double det2(Mat2 A) { return A.a * A.d - A.b * A.c; }   /* 面積縮放倍率 = |det A| */

/* ---------- 標準矩陣：第 j 行 = T(e_j) ---------- */
Mat2 standardMatrix(Vec2 (*T)(Vec2)) {
  Vec2 c1 = T(E1);                              /* 第 1 行 = T(e1) */
  Vec2 c2 = T(E2);                              /* 第 2 行 = T(e2) */
  Mat2 A = { c1.x, c2.x, c1.y, c2.y };
  return A;
}

Vec2 sampleT(Vec2 v) {                          /* 範例：T(x, y) = (2x − y, x + 3y) */
  Vec2 w = { 2 * v.x - v.y, v.x + 3 * v.y };
  return w;
}

/* ---------- ℝ² 的幾何變換（角度用弧度） ---------- */
Mat2 rotation(double t) {                       /* 逆時針旋轉 t */
  Mat2 A = { cos(t), -sin(t), sin(t), cos(t) };
  return A;
}
Mat2 reflection(double t) {                     /* 對「與 x 軸夾 t 的直線」鏡射：用 2t */
  Mat2 A = { cos(2 * t), sin(2 * t), sin(2 * t), -cos(2 * t) };
  return A;
}
Mat2 projection(double t) {                     /* 正交投影到「與 x 軸夾 t 的直線」 */
  double c = cos(t), s = sin(t);
  Mat2 A = { c * c, c * s, c * s, s * s };
  return A;
}
Mat2 shearX(double k) {                         /* 水平剪切：(x, y) → (x + ky, y) */
  Mat2 A = { 1, k, 0, 1 };
  return A;
}
Mat2 scaling(double sx, double sy) {            /* x 方向乘 sx、y 方向乘 sy */
  Mat2 A = { sx, 0, 0, sy };
  return A;
}

/* ---------- 合成：S∘T 是「先做 T 再做 S」，矩陣是 S·T ---------- */
Mat2 compose(Mat2 S, Mat2 T) {
  Mat2 C = { S.a * T.a + S.b * T.c, S.a * T.b + S.b * T.d,
             S.c * T.a + S.d * T.c, S.c * T.b + S.d * T.d };
  return C;
}

/* ---------- kernel 與 range（2×2）：回傳 rank ---------- */
int classify(Mat2 A, Vec2 *kerDir, Vec2 *rangeDir) {
  if (fabs(det2(A)) > EPS) return 2;            /* 可逆：ker = {0}、range = ℝ² */
  if (fabs(A.a) < EPS && fabs(A.b) < EPS && fabs(A.c) < EPS && fabs(A.d) < EPS)
    return 0;                                   /* 零變換：ker = ℝ²、range = {0} */
  Vec2 col1 = { A.a, A.c }, col2 = { A.b, A.d };
  *rangeDir = (fabs(A.a) + fabs(A.c) > EPS) ? col1 : col2;    /* range = 非零那一行的 span */
  if (fabs(A.a) + fabs(A.b) > EPS) { kerDir->x = -A.b; kerDir->y = A.a; }   /* 和第 1 列垂直 */
  else { kerDir->x = -A.d; kerDir->y = A.c; }                               /* 第 1 列是 0：改用第 2 列 */
  return 1;
}

/* ---------- 動畫用：把單位方格與圖形變換過去 ---------- */
#define NPTS 4
Vec2 pts[NPTS] = { { -1.5, 0 }, { -1.5, 1.5 }, { -0.7, 1.2 }, { -1.5, 0.9 } };   /* 一面小旗子 */
Vec2 img[NPTS];

int showTransform(Mat2 A, Vec2 *kerDir, Vec2 *rangeDir) {
  Vec2 c1 = apply(A, E1);                       /* T(e1) = A 的第 1 行 */
  Vec2 c2 = apply(A, E2);                       /* T(e2) = A 的第 2 行 */
  for (int i = 0; i < NPTS; i++)                /* 其他點：x = x1·e1 + x2·e2 */
    img[i] = add(scale(pts[i].x, c1), scale(pts[i].y, c2));   /* T(x) = x1·T(e1) + x2·T(e2) */
  double area = fabs(det2(A));                  /* 單位正方形 → 平行四邊形，面積 |det A| */
  printf("  T(e1) = (%g, %g), T(e2) = (%g, %g), area = %g\n", c1.x, c1.y, c2.x, c2.y, area);
  return classify(A, kerDir, rangeDir);         /* rank 2：可逆；rank 1：壓成直線；rank 0：壓成原點 */
}

/* ---------- 由基底上的像決定 T：AV = W ⇒ A = W V⁻¹ ---------- */
int fromBasisImages(Vec2 v1, Vec2 v2, Vec2 w1, Vec2 w2, Mat2 *A) {
  Mat2 V = { v1.x, v2.x, v1.y, v2.y };          /* V = [v1 v2] */
  Mat2 W = { w1.x, w2.x, w1.y, w2.y };          /* W = [T(v1) T(v2)]，AV = W */
  double dv = det2(V);
  if (fabs(dv) < EPS) return 0;                 /* v1, v2 相依：不是基底，T 不能唯一決定 */
  Mat2 Vinv = { V.d / dv, -V.b / dv, -V.c / dv, V.a / dv };   /* V⁻¹ 的第 j 行 = e_j 在 {v1, v2} 的座標 */
  *A = compose(W, Vinv);                        /* A = W V⁻¹ */
  return 1;
}

/* 另一種寫法：先把 x 寫成 c1·v1 + c2·v2，再用線性 T(x) = c1·T(v1) + c2·T(v2) */
int imageByCoords(Vec2 v1, Vec2 v2, Vec2 w1, Vec2 w2, Vec2 x, Vec2 *out) {
  double dv = v1.x * v2.y - v2.x * v1.y;
  if (fabs(dv) < EPS) return 0;
  double c1 = (x.x * v2.y - v2.x * x.y) / dv;   /* Cramer 法則解 c1 v1 + c2 v2 = x */
  double c2 = (v1.x * x.y - x.x * v1.y) / dv;
  *out = add(scale(c1, w1), scale(c2, w2));
  return 1;
}

static void printMat(const char *name, Mat2 A) {
  printf("%s = [%7.4f %7.4f; %7.4f %7.4f]\n", name, A.a + 0.0, A.b + 0.0, A.c + 0.0, A.d + 0.0);
}

int main(void) {
  Mat2 S = standardMatrix(sampleT);
  printMat("standard matrix of (2x - y, x + 3y)", S);

  /* 由 T(1,1) = (1,-2)、T(1,0) = (-4,1) 求 A 與 T(5,-3) */
  Vec2 v1 = { 1, 1 }, v2 = { 1, 0 }, w1 = { 1, -2 }, w2 = { -4, 1 }, x = { 5, -3 }, tx;
  Mat2 A;
  if (fromBasisImages(v1, v2, w1, w2, &A)) printMat("A = W V^-1", A);
  if (imageByCoords(v1, v2, w1, w2, x, &tx)) printf("T(5,-3) = (%g, %g)\n", tx.x, tx.y);
  Vec2 d1 = { 1, 2 }, d2 = { 2, 4 };
  printf("dependent basis -> %d\n", fromBasisImages(d1, d2, w1, w2, &A));

  /* 合成順序：先轉 90° 再對 y = x 鏡射，和反過來不同 */
  Mat2 R = rotation(PI / 2), M = reflection(PI / 4);
  printMat("reflect(y=x) * rot90", compose(M, R));
  printMat("rot90 * reflect(y=x)", compose(R, M));
  printMat("reflect(60) * reflect(0) = rot120", compose(reflection(PI / 3), reflection(0)));
  printMat("projection onto y = x", projection(PI / 4));
  printMat("shear k = 1", shearX(1));
  printMat("scaling (2, 0.5)", scaling(2, 0.5));

  Mat2 tests[3] = { { 2, 1, 1, 1 }, { 1, 2, 2, 4 }, { 0, 0, 0, 0 } };
  for (int i = 0; i < 3; i++) {
    Vec2 k = { 0, 0 }, r = { 0, 0 };
    printMat("A", tests[i]);
    int rank = showTransform(tests[i], &k, &r);
    printf("  rank = %d", rank);
    if (rank == 1) printf(", ker dir = (%g, %g), range dir = (%g, %g)", k.x, k.y, r.x, r.y);
    printf("\n");
  }
  return 0;
}
