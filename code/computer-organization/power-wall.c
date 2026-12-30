/* Power Wall and Multicore 功耗牆與多核心：功耗、能量與多核心的計算
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined power-wall.c -lm */
#include <stdio.h>
#include <math.h>

/* 動態功耗：alpha 切換比例、c 電容負載（F）、v 電壓（V）、f 時脈（Hz） */
double dynamicPower(double alpha, double c, double v, double f) {
  return alpha * c * v * v * f;          /* 和 V 的平方成正比 */
}

/* 一次 0 → 1 → 0 的切換消耗的能量（J），和頻率無關 */
double switchEnergy(double c, double v) {
  return c * v * v;                      /* 充電一半變熱、放電再把存的那一半變熱 */
}

/* 只看比例：電容、電壓、頻率各變成原本的 cr、vr、fr 倍，功耗變成幾倍 */
double powerRatio(double cr, double vr, double fr) {
  return cr * vr * vr * fr;
}

/* Dennard scaling：每一代尺寸變成 1/k，走 gen 代之後單位面積的功耗（功率密度）變成幾倍
   vScale = 1 表示電壓跟著縮小；fScale = 1 表示時脈跟著提高 k 倍 */
double powerDensity(double k, int gen, int vScale, int fScale) {
  double density = 1;
  for (int g = 0; g < gen; g++) {
    double vr = vScale ? 1 / k : 1;      /* 電壓跟著縮小，或卡住不動 */
    double fr = fScale ? k : 1;          /* 電晶體變小變快，時脈提高 k 倍 */
    double perTr = powerRatio(1 / k, vr, fr); /* 每顆電晶體：電容變成 1/k */
    density *= perTr * k * k;            /* 單位面積的電晶體數變成 k² 倍 */
  }
  return density;
}

typedef struct {
  double peak;    /* 所有核心同時工作時的功耗 */
  double time;    /* 執行時間 */
  double energy;  /* 能量 = 功耗 × 時間（分段相加） */
  double avg;     /* 平均功耗 */
  double edp;     /* energy-delay product */
} Result;

/* 原本是 1 顆核心：總功耗當 1（其中 s 是漏電功耗），時間當 1，可平行的時間比例是 p。
   調整後電壓變成 vr 倍、頻率變成 fr 倍、用 k 顆核心；沒在工作的核心 power gating */
Result scaleDesign(double vr, double fr, int k, double p, double s) {
  Result r;
  double dyn = (1 - s) * vr * vr * fr;   /* 每顆核心的動態功耗：∝ V² f */
  double stat = s * vr;                  /* 每顆核心的漏電功耗：簡化成 ∝ V */
  double core = dyn + stat;              /* 一顆核心工作時的功耗 */
  double tSerial = (1 - p) / fr;         /* 循序部分：只有 1 顆核心在跑 */
  double tPar = p / (k * fr);            /* 平行部分：k 顆核心分工 */
  r.time = tSerial + tPar;
  r.energy = core * tSerial + k * core * tPar;
  r.peak = k * core;
  r.avg = r.energy / r.time;             /* 平均功耗 = 能量 ÷ 時間 */
  r.edp = r.energy * r.time;
  return r;
}

/* 固定的時間窗 window 內：先全速工作 tActive，剩下的時間閒置（功耗 pIdle） */
double windowEnergy(double pActive, double tActive, double pIdle, double window) {
  double tIdle = window - tActive;       /* 做完之後閒置多久 */
  return pActive * tActive + pIdle * tIdle;
}

static int bad = 0;
static void expect(const char *name, double got, double want) {
  int ok = fabs(got - want) < 1e-3 * (fabs(want) > 1 ? fabs(want) : 1);
  printf("%-34s %10.4f  (expect %.4f) %s\n", name, got, want, ok ? "ok" : "FAIL");
  if (!ok) bad = 1;
}

int main(void) {
  /* 電壓、頻率各降 15%：0.85 的三次方 */
  expect("V,f -15% power", powerRatio(1, 0.85, 0.85), 0.614125);
  /* 1.3 V → 1.1 V，頻率不變：10 W 變多少 */
  expect("10W x (1.1/1.3)^2", 10 * powerRatio(1, 1.1 / 1.3, 1), 7.1598);
  /* 原創題：C -20%、V -10%、f +10% */
  expect("C-20% V-10% f+10%", powerRatio(0.8, 0.9, 1.1), 0.7128);
  expect("  energy (time / 1.1)", powerRatio(0.8, 0.9, 1.1) / 1.1, 0.648);
  /* 動態功耗的絕對值：alpha 0.1、1 nF、1 V、2 GHz */
  expect("dynamicPower 0.1*1n*1*2G", dynamicPower(0.1, 1e-9, 1.0, 2e9), 0.2);
  expect("switchEnergy 1fF 1V (fJ)", switchEnergy(1e-15, 1.0) * 1e15, 1.0);

  /* 動畫的預設示範：V、f 各降 15%，1 核心 */
  Result a = scaleDesign(0.85, 0.85, 1, 0, 0);
  expect("demo power", a.peak, 0.614125);
  expect("demo time", a.time, 1 / 0.85);
  expect("demo energy", a.energy, 0.7225);
  /* 只降頻 30%、漏電 30%：能量反而變多 */
  Result b = scaleDesign(1, 0.7, 1, 0, 0.3);
  expect("f-30% leak30% energy", b.energy, 0.7 + 0.3 / 0.7);
  /* 雙核心、V f 各降 20%、p = 0.9 */
  Result c = scaleDesign(0.8, 0.8, 2, 0.9, 0);
  expect("2 cores peak", c.peak, 2 * 0.512);
  expect("2 cores time", c.time, 0.1 / 0.8 + 0.45 / 0.8);
  expect("2 cores energy", c.energy, 0.64);

  /* 台大 115：A、B 兩顆雙核心（每核心電容解讀） */
  double pa = dynamicPower(1, 1.2e-9, 1.1, 3e9), pb = dynamicPower(1, 1.0e-9, 0.9, 2e9);
  double tsA = 0.25e9 * 1.2 / 3e9, tpA = 0.375e9 * 1.2 / 3e9;
  double tsB = 0.25e9 * 1.0 / 2e9, tpB = 0.375e9 * 1.0 / 2e9;
  double eA = (pa + 0.25) * tsA + 2 * (pa + 0.25) * tpA;
  double eB = (pb + 0.2) * tsB + 2 * (pb + 0.2) * tpB;
  expect("NTU115 E(A)", eA, 1.8424);
  expect("NTU115 E(B)", eB, 0.91);
  expect("NTU115 E(A)/E(B)", eA / eB, 2.0246);
  expect("NTU115 EDP A", eA * (tsA + tpA), 0.4606);
  expect("NTU115 EDP B", eB * (tsB + tpB), 0.2844);
  expect("NTU115 serial time share", tsA / (tsA + tpA), 0.4);

  /* 中正 115：big.LITTLE 平均功率 */
  double eBL = 8 * (10 * 0.3 / 4) + 2 * (10 * 0.7);
  expect("CCU115 avg power", eBL / (10 * 0.3 / 4 + 10 * 0.7), 2.5806);

  /* 原創題：race-to-idle，時間窗 2 s、閒置 0.1 W */
  expect("race fast (leak 1W)", windowEnergy(4 + 1, 1, 0.1, 2), 5.1);
  expect("race slow (leak 0.8W)", windowEnergy(1.28 + 0.8, 2, 0.1, 2), 4.16);
  expect("race fast (leak 3W)", windowEnergy(4 + 3, 1, 0.1, 2), 7.1);
  expect("race slow (leak 2.4W)", windowEnergy(1.28 + 2.4, 2, 0.1, 2), 7.36);

  /* 原創題：同樣功耗預算下 k 顆核心，V ∝ f，每核心功耗 ∝ r³，k r³ = 1 */
  for (int k = 1; k <= 16; k *= 2) {
    double rr = cbrt(1.0 / k);
    Result m = scaleDesign(rr, rr, k, 0.8, 0);
    printf("  budget k=%d r=%.4f peak=%.4f time=%.4f speedup=%.4f energy=%.4f\n",
           k, rr, m.peak, m.time, 1 / m.time, m.energy);
  }
  Result m2 = scaleDesign(cbrt(0.5), cbrt(0.5), 2, 0.8, 0);
  expect("budget k=2 speedup", 1 / m2.time, 1.3229);
  Result m4 = scaleDesign(cbrt(0.25), cbrt(0.25), 4, 0.8, 0);
  expect("budget k=4 speedup", 1 / m4.time, 1.5749);

  /* 原創題：Dennard scaling，尺寸變成 1/k，k = √2，單位面積電晶體數 ×k² = 2 */
  double kk = sqrt(2.0);
  expect("Dennard power density", powerRatio(1 / kk, 1 / kk, kk) * kk * kk, 1.0);
  expect("post-Dennard (V fixed)", powerRatio(1 / kk, 1, kk) * kk * kk, 2.0);
  expect("post-Dennard, f fixed", powerRatio(1 / kk, 1, 1) * kk * kk, 1.4142);

  expect("powerDensity Dennard 3 gen", powerDensity(1.4, 3, 1, 1), 1.0);
  expect("powerDensity V fixed 3 gen", powerDensity(1.4, 3, 0, 1), pow(1.96, 3));
  expect("powerDensity V,f fixed 3 gen", powerDensity(1.4, 3, 0, 0), pow(1.4, 3));

  /* 原創題：X 20 W 10 s、Y 12 W 15 s */
  expect("X energy", 20 * 10, 200);
  expect("Y energy", 12 * 15, 180);
  expect("X EDP", 200 * 10, 2000);
  expect("Y EDP", 180 * 15, 2700);

  printf(bad ? "SOME FAILED\n" : "all ok\n");
  return bad;
}
