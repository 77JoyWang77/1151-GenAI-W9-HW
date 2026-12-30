/* Doubly and Circular Linked Lists（雙向與環狀鏈結串列）
   編譯：gcc -std=c99 -Wall -Wextra -fsanitize=address,undefined doubly-linked-list.c */
#include <stdio.h>
#include <stdlib.h>

/* ===================== 環狀單向串列（用 last 指標） ===================== */
typedef struct node *listPointer;
typedef struct node {
  int data;
  listPointer link;
} node;

listPointer avail = NULL;                      /* available space list：回收的節點 */

listPointer getNode(void) {
  listPointer p;
  if (avail != NULL) {                         /* avail 有節點就先拿來用 */
    p = avail;
    avail = avail->link;
  } else {
    p = malloc(sizeof(node));
    if (p == NULL) { printf("Memory Full\n"); exit(1); }
  }
  return p;
}

void retNode(listPointer p) {
  p->link = avail;                             /* 還回來的節點插在 avail 最前面 */
  avail = p;
}

int length(listPointer last) {
  if (last == NULL) return 0;
  int count = 0;
  listPointer p = last->link;
  do {
    count++;
    p = p->link;
  } while (p != last->link);                   /* 繞回第一個就停 */
  return count;
}

void insertFront(listPointer *last, int x) {
  listPointer p = getNode();
  p->data = x;
  if (*last == NULL) {
    p->link = p;                               /* 只有一個節點：自己接自己 */
    *last = p;
  } else {
    p->link = (*last)->link;                   /* 先接上原本的第一個 */
    (*last)->link = p;                         /* 再讓最後一個指向新節點 */
  }
}

void insertRear(listPointer *last, int x) {
  insertFront(last, x);                        /* 先插在最前面 */
  *last = (*last)->link;                       /* last 往前一格，新節點就變成最後一個 */
}

void insertAfter(listPointer *last, listPointer prev, int x) {
  listPointer p = getNode();
  p->data = x;
  p->link = prev->link;                        /* 先接後面 */
  prev->link = p;                              /* 再接前面 */
  if (prev == *last) *last = p;                /* 接在最後一個後面：新節點變成 last */
}

listPointer csearch(listPointer last, int x) {
  if (last == NULL) return NULL;
  listPointer p = last->link;
  do {
    if (p->data == x) return p;
    p = p->link;
  } while (p != last->link);
  return NULL;
}

int cdelete(listPointer *last, int x) {
  if (*last == NULL) return 0;
  listPointer prev = *last, cur = (*last)->link; /* prev 從 last 出發，第一個也有前一個 */
  while (cur->data != x) {
    if (cur == *last) return 0;                /* 繞完一圈還沒找到 */
    prev = cur;
    cur = cur->link;
  }
  if (cur == prev) *last = NULL;               /* 刪掉唯一的節點 */
  else {
    prev->link = cur->link;                    /* 前一個跳過 cur */
    if (cur == *last) *last = prev;            /* 刪的是最後一個：last 往前移 */
  }
  retNode(cur);
  return 1;
}

listPointer cconcat(listPointer last1, listPointer last2) {
  if (last1 == NULL) return last2;
  if (last2 == NULL) return last1;
  listPointer first1 = last1->link;            /* 先記住第一串的頭 */
  last1->link = last2->link;                   /* 第一串的尾接第二串的頭 */
  last2->link = first1;                        /* 第二串的尾接回第一串的頭 */
  return last2;                                /* 新的 last 是第二串的最後一個 */
}

listPointer creverse(listPointer last) {
  if (last == NULL) return NULL;
  listPointer first = last->link, prev = last, cur = first, next;
  do {
    next = cur->link;                          /* 先記住下一個 */
    cur->link = prev;                          /* 箭頭反過來 */
    prev = cur;
    cur = next;
  } while (cur != first);                      /* 繞回原本的第一個就停 */
  return first;                                /* 原本的第一個變成新的 last */
}

void cerase(listPointer *last) {
  if (*last == NULL) return;
  listPointer first = (*last)->link;
  (*last)->link = avail;                       /* 最後一個接到 avail 前面 */
  avail = first;                               /* 整串變成 avail 的開頭 */
  *last = NULL;
}

int dequeue(listPointer *last) {               /* 呼叫前要確定 *last != NULL */
  listPointer first = (*last)->link;
  int x = first->data;
  if (first == *last) *last = NULL;            /* 拿走最後一個元素 */
  else (*last)->link = first->link;
  retNode(first);
  return x;
}

/* 錯誤示範：兩行順序顛倒 */
void insertFrontWrong(listPointer *last, int x) {
  listPointer p = getNode();
  p->data = x;
  (*last)->link = p;                           /* 錯：先改掉 last->link */
  p->link = (*last)->link;                     /* 讀到的是 p 自己 */
}

/* ===================== 雙向環狀串列（有 header 節點） ===================== */
typedef struct dnode *nodePointer;
typedef struct dnode {
  nodePointer llink;                           /* 指向左邊（前一個）節點 */
  int data;
  nodePointer rlink;                           /* 指向右邊（下一個）節點 */
} dnode;

nodePointer newDNode(int x) {
  nodePointer p = malloc(sizeof(dnode));
  if (p == NULL) { printf("Memory Full\n"); exit(1); }
  p->data = x;
  p->llink = p->rlink = NULL;
  return p;
}

nodePointer makeHeader(void) {
  nodePointer header = newDNode(0);            /* header 不存資料 */
  header->llink = header->rlink = header;      /* 空串列：左右都指向自己 */
  return header;
}

void dinsert(nodePointer node, nodePointer newnode) {
  newnode->llink = node;                       /* 1. 新節點的左邊是 node */
  newnode->rlink = node->rlink;                /* 2. 新節點的右邊是 node 原本的右邊 */
  node->rlink->llink = newnode;                /* 3. 原本右邊的節點往左指向新節點 */
  node->rlink = newnode;                       /* 4. 最後才改 node->rlink */
}

void insertFrontD(nodePointer header, int x) {
  dinsert(header, newDNode(x));                /* 插在 header 右邊 = 最前面 */
}

void insertRearD(nodePointer header, int x) {
  dinsert(header->llink, newDNode(x));         /* 插在最後一個右邊 = 最後面 */
}

nodePointer dsearch(nodePointer header, int x) {
  for (nodePointer p = header->rlink; p != header; p = p->rlink)
    if (p->data == x) return p;
  return NULL;                                 /* 繞回 header：找不到 */
}

void ddelete(nodePointer header, nodePointer deleted) {
  if (deleted == header) {
    printf("Deletion of header node not permitted.\n");
    return;
  }
  deleted->llink->rlink = deleted->rlink;      /* 左邊的節點跳過 deleted */
  deleted->rlink->llink = deleted->llink;      /* 右邊的節點跳過 deleted */
  free(deleted);                               /* 指標都改完才 free */
}

void dreverse(nodePointer header) {
  nodePointer p = header, temp;
  do {
    temp = p->llink;                           /* 交換 llink 與 rlink */
    p->llink = p->rlink;
    p->rlink = temp;
    p = p->llink;                              /* 交換後 llink 是原本的右邊 */
  } while (p != header);
}

void dconcat(nodePointer h1, nodePointer h2) {
  if (h2->rlink == h2) return;                 /* 第二串是空的 */
  h1->llink->rlink = h2->rlink;                /* 第一串的尾 → 第二串的頭 */
  h2->rlink->llink = h1->llink;                /* 第二串的頭 ← 第一串的尾 */
  h2->llink->rlink = h1;                       /* 第二串的尾 → h1 */
  h1->llink = h2->llink;                       /* h1 ← 第二串的尾 */
  h2->llink = h2->rlink = h2;                  /* h2 變回空串列 */
}

int checkInvariant(nodePointer header) {
  nodePointer p = header;
  do {
    if (p->llink->rlink != p || p->rlink->llink != p) return 0;
    p = p->rlink;
  } while (p != header);
  return 1;                                    /* 每個 p 都滿足 p->llink->rlink == p == p->rlink->llink */
}

/* 錯誤示範：先改 node->rlink */
void dinsertWrong(nodePointer node, nodePointer newnode) {
  node->rlink = newnode;                       /* 錯：太早改，原本的右邊沒人記得 */
  newnode->llink = node;
  newnode->rlink = node->rlink;                /* 讀到的是 newnode 自己 */
  node->rlink->llink = newnode;                /* newnode->llink 也變成自己 */
}

/* 沒有 header、以 NULL 結尾的雙向串列：刪除要特判頭和尾 */
void deleteNodeNull(nodePointer *head, nodePointer p) {
  if (p->llink == NULL) *head = p->rlink;      /* 刪第一個：head 要改 */
  else p->llink->rlink = p->rlink;
  if (p->rlink != NULL) p->rlink->llink = p->llink; /* 不是最後一個才有右邊 */
  free(p);
}

/* ===================== 測試 ===================== */
void printC(listPointer last) {
  if (last == NULL) { printf("(empty)\n"); return; }
  listPointer p = last->link;
  do { printf("%d ", p->data); p = p->link; } while (p != last->link);
  printf("| last = %d\n", last->data);
}

void printD(nodePointer header) {
  for (nodePointer p = header->rlink; p != header; p = p->rlink) printf("%d ", p->data);
  printf("| back:");
  for (nodePointer p = header->llink; p != header; p = p->llink) printf(" %d", p->data);
  printf(" | ok = %d\n", checkInvariant(header));
}

void freeC(listPointer *last) {
  cerase(last);
  while (avail != NULL) { listPointer p = avail; avail = avail->link; free(p); }
}

void freeD(nodePointer header) {
  nodePointer p = header->rlink;
  while (p != header) { nodePointer n = p->rlink; free(p); p = n; }
  free(header);
}

int main(void) {
  /* 環狀單向 */
  listPointer a = NULL, b = NULL;
  insertRear(&a, 20); insertRear(&a, 30); insertFront(&a, 10);
  printC(a);                                   /* 10 20 30 | last = 30 */
  insertAfter(&a, csearch(a, 30), 40);         /* 接在 last 後面 */
  insertAfter(&a, csearch(a, 10), 15);
  printC(a);                                   /* 10 15 20 30 40 | last = 40 */
  printf("length = %d\n", length(a));          /* 5 */
  cdelete(&a, 40); cdelete(&a, 10); printf("del 99 -> %d\n", cdelete(&a, 99));
  printC(a);                                   /* 15 20 30 | last = 30 */
  insertRear(&b, 70); insertRear(&b, 80);
  a = cconcat(a, b); b = NULL;
  printC(a);                                   /* 15 20 30 70 80 | last = 80 */
  a = creverse(a);
  printC(a);                                   /* 80 70 30 20 15 | last = 15 */
  printf("dequeue = %d\n", dequeue(&a));       /* 80 */
  printC(a);
  cerase(&a);                                  /* 整串 O(1) 還給 avail */
  int cnt = 0;
  for (listPointer p = avail; p != NULL; p = p->link) cnt++;
  printf("avail has %d nodes\n", cnt);         /* 之前刪的 + 整串 */
  insertRear(&a, 1);                           /* 會從 avail 拿節點 */
  printC(a);
  listPointer one = NULL;
  insertRear(&one, 5); cdelete(&one, 5); printC(one);
  /* 錯誤順序：只剩 last 和新節點，其他節點遺失 */
  insertRear(&a, 2); insertRear(&a, 3);       /* a: 1 2 3 */
  listPointer lost = a->link;                  /* 測試用：記住會遺失的節點 */
  insertFrontWrong(&a, 0);
  printf("wrong: last->link->data = %d, self loop = %d\n", a->link->data, a->link->link == a->link);
  a->link->link = lost;                        /* 修回來才能釋放 */
  freeC(&a);

  /* 雙向環狀 */
  nodePointer h = makeHeader(), h2 = makeHeader();
  printD(h);                                   /* 空串列 */
  insertRearD(h, 20); insertRearD(h, 30); insertFrontD(h, 10);
  printD(h);                                   /* 10 20 30 */
  dinsert(dsearch(h, 20), newDNode(25));
  printD(h);                                   /* 10 20 25 30 */
  ddelete(h, dsearch(h, 10)); ddelete(h, dsearch(h, 30)); ddelete(h, h);
  printD(h);                                   /* 20 25 */
  insertRearD(h2, 70); insertRearD(h2, 80);
  dconcat(h, h2);
  printD(h); printD(h2);                       /* 20 25 70 80；h2 空 */
  dreverse(h);
  printD(h);                                   /* 80 70 25 20 */
  nodePointer q = h->rlink, w = newDNode(99);
  dinsertWrong(h, w);
  printf("wrong: w->rlink == w: %d, w->llink == w: %d, ok = %d\n", w->rlink == w, w->llink == w, checkInvariant(h) );
  h->rlink = q; free(w);                       /* 修回來 */
  printD(h);
  freeD(h); freeD(h2);

  /* 沒有 header 的版本 */
  nodePointer head = newDNode(1), n2 = newDNode(2);
  head->rlink = n2; n2->llink = head;
  deleteNodeNull(&head, n2);
  deleteNodeNull(&head, head);
  printf("null version: head == NULL: %d\n", head == NULL);
  return 0;
}
