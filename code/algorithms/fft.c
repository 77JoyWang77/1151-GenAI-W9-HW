/* Fast Fourier Transform（快速傅立葉轉換）
 * 編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined fft.c -o fft -lm
 * 內容：直接 DFT、遞迴 FFT、逆 FFT、多項式乘法、大整數乘法、迭代版（bit-reversal），
 *       以及單位根三個引理的數值檢查；main() 用直接乘法對照每個結果。
 */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <complex.h>

typedef double complex cplx;
#define PI 3.14159265358979323846

/* 直接 DFT：y_k = Σ a_j ω_n^(kj)，n 個點、每點 n 項，Θ(n²) */
void dftNaive(const cplx *a, cplx *y, int n) {
  for (int k = 0; k < n; k++) {
    y[k] = 0;
    for (int j = 0; j < n; j++)
      y[k] += a[j] * cexp(I * 2 * PI * k * j / n);   /* ω_n^(kj) */
  }
}

/* 遞迴 FFT：a[0..n-1] 換成它的 DFT（n 是 2 的冪）；invert = 1 時用 ω⁻¹，還沒除以 n */
void fft(cplx *a, int n, int invert) {
  if (n == 1) return;                       /* 長度 1：DFT 就是自己 */
  cplx *even = malloc(n / 2 * sizeof(cplx));
  cplx *odd = malloc(n / 2 * sizeof(cplx));
  for (int i = 0; i < n / 2; i++) {
    even[i] = a[2 * i];                     /* 偶數項 a0, a2, a4, ... */
    odd[i] = a[2 * i + 1];                  /* 奇數項 a1, a3, a5, ... */
  }
  fft(even, n / 2, invert);                 /* y^even = A_even 在 n/2 個 n/2 次單位根的值 */
  fft(odd, n / 2, invert);                  /* y^odd  = A_odd  在 n/2 個 n/2 次單位根的值 */
  double ang = (invert ? -2 : 2) * PI / n;  /* ω_n = e^(2πi/n)；逆轉換用 ω_n⁻¹ */
  for (int k = 0; k < n / 2; k++) {
    cplx w = cexp(I * ang * k);             /* 旋轉因子 ω_n^k */
    cplx t = w * odd[k];                    /* ω^k · y_k^odd */
    a[k] = even[k] + t;                     /* y_k       = y_k^even + ω^k y_k^odd */
    a[k + n / 2] = even[k] - t;             /* y_(k+n/2) = y_k^even − ω^k y_k^odd */
  }
  free(even);
  free(odd);
}

/* 逆 DFT：用 ω⁻¹ 做一次 FFT，再每項除以 n */
void inverseFFT(cplx *y, int n) {
  fft(y, n, 1);
  for (int i = 0; i < n; i++) y[i] /= n;
}

/* 多項式乘法：c[0..na+nb-2] = A × B，係數由低次到高次 */
void polyMultiply(const int *A, int na, const int *B, int nb, long long *c) {
  int n = 1;
  while (n < na + nb - 1) n *= 2;           /* n ≥ 乘積的項數，取 2 的冪 */
  cplx *fa = calloc(n, sizeof(cplx));
  cplx *fb = calloc(n, sizeof(cplx));
  for (int i = 0; i < na; i++) fa[i] = A[i];    /* 其餘補 0 */
  for (int i = 0; i < nb; i++) fb[i] = B[i];
  fft(fa, n, 0);                            /* 求值：A(ω^k)，k = 0..n-1 */
  fft(fb, n, 0);                            /* 求值：B(ω^k) */
  for (int k = 0; k < n; k++)
    fa[k] *= fb[k];                         /* 點值相乘：C(ω^k) = A(ω^k)·B(ω^k) */
  fft(fa, n, 1);                            /* 插值：用 ω⁻¹ 再做一次 FFT */
  for (int i = 0; i < na + nb - 1; i++)
    c[i] = llround(creal(fa[i]) / n);       /* 除以 n，四捨五入去掉浮點誤差 */
  free(fa);
  free(fb);
}

/* 直接相乘（對照用）：每一對係數乘一次，Θ(na·nb) */
void polyMultiplyNaive(const int *A, int na, const int *B, int nb, long long *c) {
  for (int i = 0; i < na + nb - 1; i++) c[i] = 0;
  for (int i = 0; i < na; i++)
    for (int j = 0; j < nb; j++)
      c[i + j] += (long long)A[i] * B[j];
}

/* 大整數乘法：x、y 是十進位字串，數字當成 x = 10 的多項式係數，乘完再進位 */
void bigMultiply(const char *x, const char *y, char *out) {
  int nx = 0, ny = 0;
  while (x[nx]) nx++;
  while (y[ny]) ny++;
  int *A = malloc(nx * sizeof(int)), *B = malloc(ny * sizeof(int));
  for (int i = 0; i < nx; i++) A[i] = x[nx - 1 - i] - '0';   /* 個位數是 a0 */
  for (int i = 0; i < ny; i++) B[i] = y[ny - 1 - i] - '0';
  int len = nx + ny;                        /* 乘積最多 nx + ny 位 */
  long long *c = calloc(len, sizeof(long long));
  polyMultiply(A, nx, B, ny, c);            /* c[i] 可能大於 9 */
  for (int i = 0; i + 1 < len; i++) {       /* 進位：c[i] 留個位，其餘往上加 */
    c[i + 1] += c[i] / 10;
    c[i] %= 10;
  }
  int top = len - 1;
  while (top > 0 && c[top] == 0) top--;     /* 去掉前導 0 */
  for (int i = top; i >= 0; i--) *out++ = (char)('0' + c[i]);
  *out = '\0';
  free(A); free(B); free(c);
}

/* 把 i 的低 bits 個位元反轉：bits = 3 時 1 (001) → 4 (100) */
int bitReverse(int i, int bits) {
  int r = 0;
  for (int b = 0; b < bits; b++) {
    r = (r << 1) | (i & 1);
    i >>= 1;
  }
  return r;
}

/* 迭代 FFT：先依 bit-reversal 重排，再由長度 2、4、8… 往上做 butterfly（原地、不用遞迴） */
void fftIter(cplx *a, int n, int invert) {
  int bits = 0;
  while ((1 << bits) < n) bits++;
  for (int i = 0; i < n; i++) {             /* 重排成遞迴樹葉子的順序 */
    int j = bitReverse(i, bits);
    if (i < j) { cplx t = a[i]; a[i] = a[j]; a[j] = t; }
  }
  for (int len = 2; len <= n; len *= 2) {   /* 每一層：長度 len 的子問題 */
    double ang = (invert ? -2 : 2) * PI / len;
    for (int s = 0; s < n; s += len)        /* 每個子問題的起點 s */
      for (int k = 0; k < len / 2; k++) {
        cplx w = cexp(I * ang * k);
        cplx u = a[s + k], t = w * a[s + k + len / 2];
        a[s + k] = u + t;                   /* 同一組 butterfly */
        a[s + k + len / 2] = u - t;
      }
  }
}

/* ---------------- 測試 ---------------- */
static int fails = 0;
static void expect(int ok, const char *msg) {
  if (!ok) { printf("FAIL: %s\n", msg); fails++; }
}
static int near(cplx a, cplx b) { return cabs(a - b) < 1e-6; }

static void printC(cplx z) {
  double re = creal(z), im = cimag(z);
  if (fabs(re) < 5e-4) re = 0;
  if (fabs(im) < 5e-4) im = 0;
  printf("%.3f%+.3fi", re, im);
}

int main(void) {
  /* 1. DFT of (1,2,3,4)：直接算與 FFT 相同 */
  cplx a4[4] = {1, 2, 3, 4}, y4[4], f4[4] = {1, 2, 3, 4};
  dftNaive(a4, y4, 4);
  fft(f4, 4, 0);
  printf("DFT(1,2,3,4) =");
  for (int k = 0; k < 4; k++) { printf(" "); printC(f4[k]); expect(near(y4[k], f4[k]), "dft vs fft n=4"); }
  printf("\n");

  /* 2. 逆 FFT 還原 */
  inverseFFT(f4, 4);
  for (int k = 0; k < 4; k++) expect(near(f4[k], a4[k]), "inverse n=4");

  /* 3. 亂數多項式：FFT 乘法 = 直接乘法；迭代版 = 遞迴版 */
  srand(7);
  for (int trial = 0; trial < 200; trial++) {
    int na = 1 + rand() % 9, nb = 1 + rand() % 9;
    int A[9], B[9];
    for (int i = 0; i < na; i++) A[i] = rand() % 19 - 9;
    for (int i = 0; i < nb; i++) B[i] = rand() % 19 - 9;
    long long c1[17], c2[17];
    polyMultiply(A, na, B, nb, c1);
    polyMultiplyNaive(A, na, B, nb, c2);
    for (int i = 0; i < na + nb - 1; i++) expect(c1[i] == c2[i], "polyMultiply");
    cplx r[16], it[16];
    for (int i = 0; i < 16; i++) r[i] = it[i] = (i < na) ? A[i] : 0;
    fft(r, 16, 0);
    fftIter(it, 16, 0);
    for (int i = 0; i < 16; i++) expect(near(r[i], it[i]), "fftIter");
  }

  /* 4. (1 + 2x + 3x²)(4 + 5x + 6x²) */
  int P[3] = {1, 2, 3}, Q[3] = {4, 5, 6};
  long long c[5];
  polyMultiply(P, 3, Q, 3, c);
  printf("(1+2x+3x^2)(4+5x+6x^2) =");
  for (int i = 0; i < 5; i++) printf(" %lld", c[i]);
  printf("\n");

  /* 5. 大整數乘法 */
  char out[64];
  bigMultiply("123", "456", out);
  printf("123 * 456 = %s\n", out);
  expect(atoll(out) == 123LL * 456, "bigMultiply 123*456");
  bigMultiply("98765", "43210", out);
  expect(atoll(out) == 98765LL * 43210, "bigMultiply 98765*43210");
  bigMultiply("0", "999", out);
  expect(atoll(out) == 0, "bigMultiply 0");

  /* 6. bit-reversal 順序 */
  printf("bit-reversal n=8:");
  for (int i = 0; i < 8; i++) printf(" %d", bitReverse(i, 3));
  printf("\n");

  /* 7. 單位根的三個引理 */
  int n = 8;
  cplx w8 = cexp(I * 2 * PI / n);
  expect(near(cpow(cexp(I * 2 * PI / 16), 6), cpow(w8, 3)), "cancellation w16^6 = w8^3");
  expect(near(cpow(w8, 4), -1), "w8^4 = -1");
  for (int k = 0; k < n / 2; k++) expect(near(cpow(w8, k + 4), -cpow(w8, k)), "halving: w^(k+n/2) = -w^k");
  for (int k = 0; k < n; k++)
    expect(near(cpow(cpow(w8, k), 2), cpow(cexp(I * 2 * PI / 4), k % 4)), "squares are 4th roots");
  for (int k = 1; k < n; k++) {
    cplx s = 0;
    for (int j = 0; j < n; j++) s += cpow(w8, (double)k * j);
    expect(near(s, 0), "summation lemma");
  }

  printf(fails ? "%d FAILED\n" : "all tests passed\n", fails);
  return fails != 0;
}
