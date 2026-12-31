/* Threaded Binary Tree（引線二元樹）：中序引線、head 節點、insucc、不用 stack 的中序走訪、插入 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define TRUE  1
#define FALSE 0

typedef struct threadedTree *threadedPointer;
typedef struct threadedTree {
  short int leftThread;      /* TRUE：leftChild 是引線（指向中序前驅） */
  threadedPointer leftChild;
  char data;
  threadedPointer rightChild;
  short int rightThread;     /* TRUE：rightChild 是引線（指向中序後繼） */
} threadedTree;

threadedPointer newNode(char data) {
  threadedPointer p = malloc(sizeof(threadedTree));
  if (p == NULL) { fprintf(stderr, "記憶體不足\n"); exit(1); }
  p->data = data;
  p->leftChild = p->rightChild = NULL;
  p->leftThread = p->rightThread = FALSE;
  return p;
}

/* ---------- 把一般二元樹（NULL 表示沒有子節點）加上中序引線 ---------- */
void inThreading(threadedPointer p, threadedPointer *pre) {
  if (p == NULL) return;
  inThreading(p->leftChild, pre);              /* 先處理左子樹 */
  if (p->leftChild == NULL) {                  /* 左邊是空的：改成左引線 */
    p->leftThread = TRUE;
    p->leftChild = *pre;                       /* 指向中序前驅 */
  }
  if ((*pre)->rightChild == NULL) {            /* 前驅的右邊是空的：改成右引線 */
    (*pre)->rightThread = TRUE;
    (*pre)->rightChild = p;                    /* 指向中序後繼，也就是 p */
  }
  *pre = p;                                    /* p 成為下一個節點的前驅 */
  inThreading(p->rightChild, pre);             /* 再處理右子樹 */
}

threadedPointer createThreaded(threadedPointer root) {
  threadedPointer head = newNode('-');         /* head（dummy）節點 */
  threadedPointer pre = head;
  head->rightThread = FALSE;
  head->rightChild = head;                     /* head 的右指標指向自己 */
  if (root == NULL) {                          /* 空樹：左引線也指向自己 */
    head->leftThread = TRUE;
    head->leftChild = head;
    return head;
  }
  head->leftThread = FALSE;
  head->leftChild = root;                      /* 原本的根是 head 的左子 */
  inThreading(root, &pre);
  pre->rightThread = TRUE;                     /* 中序最後一個節點：右引線指回 head */
  pre->rightChild = head;
  return head;
}

/* ---------- 中序後繼與前驅 ---------- */
threadedPointer insucc(threadedPointer tree) {
  threadedPointer temp = tree->rightChild;
  if (!tree->rightThread)                      /* 有右子樹：往右一步，再一路往左 */
    while (!temp->leftThread)
      temp = temp->leftChild;
  return temp;                                 /* 右邊是引線：直接就是後繼 */
}

threadedPointer inpred(threadedPointer tree) {
  threadedPointer temp = tree->leftChild;
  if (!tree->leftThread)                       /* 有左子樹：往左一步，再一路往右 */
    while (!temp->rightThread)
      temp = temp->rightChild;
  return temp;
}

/* ---------- 不用 stack、不用遞迴的中序走訪 ---------- */
void tinorder(threadedPointer tree) {
  threadedPointer temp = tree;                 /* 從 head 出發 */
  for (;;) {
    temp = insucc(temp);
    if (temp == tree) break;                   /* 繞回 head：走完了 */
    printf("%c ", temp->data);
  }
}

/* ---------- 用中序引線做前序走訪 ---------- */
void tpreorder(threadedPointer tree) {
  threadedPointer p = tree->leftChild;         /* 從根開始（空樹時 p 就是 head） */
  while (p != tree) {
    printf("%c ", p->data);
    if (!p->leftThread) p = p->leftChild;      /* 有左子：下一個就是左子 */
    else {
      while (p->rightThread) p = p->rightChild; /* 沿右引線往上，找第一個有右子的節點 */
      p = p->rightChild;                       /* 它的右子就是前序的下一個 */
    }
  }
}

/* ---------- 插入：r 成為 s 的右子 ---------- */
void insertRight(threadedPointer s, threadedPointer r) {
  threadedPointer temp;
  r->rightChild = s->rightChild;               /* r 接手 s 原本的右指標（子樹或引線） */
  r->rightThread = s->rightThread;
  r->leftChild = s;                            /* r 的中序前驅就是 s */
  r->leftThread = TRUE;
  s->rightChild = r;
  s->rightThread = FALSE;
  if (!r->rightThread) {                       /* s 原本有右子樹： */
    temp = insucc(r);                          /* 子樹最左的節點，原本左引線指向 s */
    temp->leftChild = r;                       /* 改成指向 r */
  }
}

/* ---------- 插入：l 成為 s 的左子 ---------- */
void insertLeft(threadedPointer s, threadedPointer l) {
  threadedPointer temp;
  l->leftChild = s->leftChild;                 /* l 接手 s 原本的左指標（子樹或引線） */
  l->leftThread = s->leftThread;
  l->rightChild = s;                           /* l 的中序後繼就是 s */
  l->rightThread = TRUE;
  s->leftChild = l;
  s->leftThread = FALSE;
  if (!l->leftThread) {                        /* s 原本有左子樹： */
    temp = inpred(l);                          /* 子樹最右的節點，原本右引線指向 s */
    temp->rightChild = l;                      /* 改成指向 l */
  }
}

/* ================= 以下是測試 ================= */

/* 依層序字串建一般二元樹，'#' 表示空；第 i 格的子節點在 2i+1、2i+2 */
threadedPointer buildLevel(const char *s, threadedPointer nodes[]) {
  int n = (int)strlen(s), i;
  for (i = 0; i < n; i++) nodes[i] = (s[i] == '#') ? NULL : newNode(s[i]);
  for (i = 0; i < n; i++) {
    if (nodes[i] == NULL) continue;
    if (2 * i + 1 < n) nodes[i]->leftChild = nodes[2 * i + 1];
    if (2 * i + 2 < n) nodes[i]->rightChild = nodes[2 * i + 2];
  }
  return n > 0 ? nodes[0] : NULL;
}

int countNull(threadedPointer t) {
  if (t == NULL) return 1;
  return countNull(t->leftChild) + countNull(t->rightChild);
}

threadedPointer find(threadedPointer head, char c) {
  threadedPointer t = head;
  for (;;) {
    t = insucc(t);
    if (t == head) return NULL;
    if (t->data == c) return t;
  }
}

void showThreads(threadedPointer head) {
  threadedPointer t = head;
  for (;;) {
    t = insucc(t);
    if (t == head) break;
    if (t->leftThread)
      printf("  %c.left  -> %s (引線)\n", t->data, t->leftChild == head ? "head" : (char[]){t->leftChild->data, '\0'});
    if (t->rightThread)
      printf("  %c.right -> %s (引線)\n", t->data, t->rightChild == head ? "head" : (char[]){t->rightChild->data, '\0'});
  }
}

void freeAll(threadedPointer head) {
  threadedPointer t = insucc(head), next;
  while (t != head) { next = insucc(t); free(t); t = next; }
  free(head);
}

void reverseInorder(threadedPointer head) {
  threadedPointer t = head;
  for (;;) {
    t = inpred(t);
    if (t == head) break;
    printf("%c ", t->data);
  }
}

void demo(const char *level) {
  threadedPointer nodes[64], head;
  threadedPointer root = buildLevel(level, nodes);
  printf("層序 %s：NULL 指標 %d 個\n", level, countNull(root));
  head = createThreaded(root);
  printf("  中序（insucc）："); tinorder(head); printf("\n");
  printf("  反向（inpred）："); reverseInorder(head); printf("\n");
  printf("  前序（引線）  ："); tpreorder(head); printf("\n");
  showThreads(head);
  freeAll(head);
}

int main(void) {
  threadedPointer nodes[64], head, s;

  demo("ABCDEFG#H");
  demo("A#B###C");
  demo("A");
  demo("");
  demo("ABCD#EF#G");                         /* 練習題用的樹 */

  buildLevel("ABCD#EF#G", nodes);
  head = createThreaded(nodes[0]);
  insertRight(find(head, 'A'), newNode('X')); /* A 原本有右子 C */
  printf("A 插入右子 X 後中序："); tinorder(head); printf("\n");
  showThreads(head);
  freeAll(head);


  /* 插入示範 */
  buildLevel("ABCDE", nodes);
  head = createThreaded(nodes[0]);
  s = find(head, 'B');
  insertRight(s, newNode('X'));              /* B 原本有右子 E */
  printf("B 插入右子 X 後中序："); tinorder(head); printf("\n");
  s = find(head, 'C');
  insertRight(s, newNode('Y'));              /* C 的右邊原本是引線 */
  printf("C 插入右子 Y 後中序："); tinorder(head); printf("\n");
  s = find(head, 'B');
  insertLeft(s, newNode('Z'));               /* B 原本有左子 D */
  printf("B 插入左子 Z 後中序："); tinorder(head); printf("\n");
  printf("  反向（inpred）："); reverseInorder(head); printf("\n");
  printf("  前序（引線）  ："); tpreorder(head); printf("\n");
  showThreads(head);
  freeAll(head);
  return 0;
}
