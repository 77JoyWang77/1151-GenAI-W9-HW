# 資工考研互動學習站（CS Grad Exam Review）

資工所考研複習網站，目前在做 **Data Structures（資料結構）**、**Discrete Mathematics（離散數學）** 和 **Linear Algebra（線性代數）**。每個主題頁有完整的文字講解、靜態圖解、可以自己輸入資料逐步播放的動畫（旁邊的程式碼會亮起正在執行的那一行），以及考研重點、易錯點和分級練習題。

🔗 網站：https://77joywang77.github.io/1151-GenAI-W9-HW/

## 科目

| 科目 | 狀態 | 參考書（僅供 AI 查閱） |
|---|---|---|
| Data Structures（資料結構） | 進行中：11 章、42 個主題（高頻 26 個），已完成 42 個 | Horowitz《Fundamentals of Data Structures in C》 |
| Algorithms（演算法） | 進行中：14 章、32 個主題（高頻 20 個），已完成 32 個 | Cormen 等《Introduction to Algorithms》 |
| Computer Organization（計算機組織） | 進行中：6 章、26 個主題（高頻 15 個），已完成 26 個 | Patterson & Hennessy《Computer Organization and Design》 |
| Operating Systems（作業系統） | 進行中：12 章、27 個主題（高頻 22 個），已完成 27 個 | Silberschatz《Operating System Concepts》 |
| Discrete Mathematics（離散數學） | 進行中：12 章、29 個主題（高頻 16 個），已完成 29 個 | Rosen《Discrete Mathematics and Its Applications》 |
| Linear Algebra（線性代數） | 進行中：8 章、26 個主題（高頻 18 個），已完成 26 個 | Leon《Linear Algebra with Applications》 |

### 資料結構已完成的主題

| 主題 | 互動動畫 |
|---|---|
| Complexity Analysis（複雜度分析） | 演算法五特性、空間複雜度、step count、逐行數迴圈、最好最差平均、成長等級與執行時間；動畫統計每行執行次數 |
| Recursion（遞迴） | 內建 Fibonacci、河內塔、印前印後、Ackermann、兩次遞迴等範例，逐步長出遞迴樹並同步 push／pop 呼叫堆疊（顯示參數與目前進度），累計輸出、呼叫次數、目前與最大深度，Fibonacci 重算子問題時特別標出 |
| Array Address & Special Matrices（陣列位址與特殊矩陣） | 一維到 n 維位址公式、反推 α 與 w、C 指標寫法、三角/對稱/三對角壓縮；動畫畫出邏輯格子與記憶體排列 |
| Sparse Matrices and Polynomials（稀疏矩陣與多項式） | 多項式兩種表示與加乘、Horner 與點值、三元組、空間門檻、簡單/快速轉置、稀疏矩陣乘法、十字鏈結、CSR；動畫快速轉置與多項式加法 |
| String Pattern Matching (KMP)（字串比對） | 暴力比對最壞情況、π/f/next 三種定義對照、O(m) 計算與 O(n+m) 比對、nextval、週期與應用；動畫 failure function 與比對過程 |
| Stack（堆疊） | push / pop / peek；中序轉後序（isp / icp 寫法） |
| Circular Queue（環狀佇列） | 佇列畫成一個環：enqueue / dequeue / 放到滿，可切換「犧牲一格／多記 count」 |
| Singly Linked List（單向鏈結串列） | insertSorted / insertFront / delete / search，看得到 prev、cur 怎麼移動、每條 link 怎麼改；reverse 用三個指標把箭頭逐一反過來 |
| Doubly and Circular Linked Lists（雙向與環狀鏈結串列） | 環狀串列與 last 指標、available space list、雙向串列與 header、指標修改順序、成本比較；動畫可示範錯誤順序斷鏈 |
| Binary Tree Properties & Representation（二元樹性質與表示法） | 自己輸入陣列表示法，逐格放回樹上，數出 n0、n1、n2 與高度，判斷是不是完全二元樹 |
| Binary Tree Traversal（二元樹走訪與重建） | 自己輸入樹，播放前序 / 中序 / 後序 / 層序與 stack 版中序，看得到 stack、queue 內容 |
| Threaded Binary Tree（引線二元樹） | 把 n+1 個 NULL 改成引線，不用 stack 的中序走訪與插入 |
| Heap（堆積） | insert / delete-max / build heap（由下往上），樹和陣列同步移動 |
| Binary Search Tree（二元搜尋樹） | insert / search / delete（三種情況，可切換左子樹最大 / 右子樹最小）、中序走訪 |
| Set Representation (Union-Find)（集合表示法） | 輸入 n 與一串 U(a,b)／F(x)，切換 union 規則（by size／by height／simple）、collapsing 開關與平手時誰當根，森林與 parent 陣列同步顯示，find 路徑、collapsing 改接與 union 改動分色高亮，記錄每步後的陣列 |
| Graph Representation（圖的表示法） | 相鄰矩陣、相鄰串列、多重串列、十字串列、sequential 與成本比較；動畫三種表示同步高亮 |
| BFS & DFS（廣度與深度優先搜尋） | 自己輸入邊與起點，切換 BFS／DFS（遞迴、stack），看 queue／stack、visited、走訪順序與生成樹 |
| Articulation Points & Biconnected Components（關節點與雙連通元件） | 輸入無向圖與起點，逐步 DFS 填 dfn、回溯更新 low，畫出 tree edge 與 back edge，判定出關節點標紅、bridge 加標籤，同時顯示 dfn/low 表與邊 stack，每 pop 出一個雙連通元件就換色 |
| Minimum Cost Spanning Tree（最小成本生成樹） | 輸入帶權邊，切換 Kruskal／Prim，看邊被考慮、收下或因成環略過，顯示 union-find 集合或 cut 與 key |
| Shortest Path（最短路徑） | 輸入加權圖（有向或無向邊），切換 Dijkstra（相鄰矩陣版，dist[] 每回合一列、S 與 pred[]，有負邊時用 Bellman-Ford 驗算）與 Floyd（逐 k 標出第 k 列行並高亮變小的格子），最後點選終點沿 pred[] 還原路徑 |
| Activity Networks (AOV / AOE)（活動網路） | 輸入有向圖：AOV 逐步做 Kahn（in-degree 陣列與 queue／stack 可切換，有環時找出實際的環）；AOE 先求拓撲順序，前向算 ee、後向算 le，列出每個活動的 e／l／slack 並高亮所有關鍵路徑 |
| Binary Search（二分搜尋） | 兩個動畫：輸入排序好的陣列與 x，切換找任一個／第一個／最後一個／lower_bound／upper_bound 與 [l,r]／[l,r) 兩種區間，逐步顯示 l、mid、r 與每次比較；輸入 n 與 x，在比較樹上走出路徑（成功停在圓圈、失敗掉進方框）並算出成功與失敗的平均比較次數 |
| Insertion / Selection / Bubble / Shell Sort（基本排序與謝爾排序） | 輸入陣列，切換 insertion／selection／bubble（提早結束可開關）／shell（gap n/2 或 Knuth），用長條逐步顯示比較、交換或搬移，記錄每回合結束的陣列與累計比較、交換次數及逆序數，最後對照四種演算法在同一輸入上的次數與穩定性 |
| Quick Sort（快速排序） | 輸入陣列，切換雙指標版／Hoare 原版／Lomuto 三種 partition 與 pivot 選法（第一個／最後一個／三數中位數），用長條逐步顯示 i、j 指標、交換、pivot 歸位與遞迴區間，列出每回合結束的陣列與累計比較次數 |
| Merge Sort（合併排序） | 輸入陣列，切換 top-down／bottom-up／natural，畫出分割樹，用 a[ ] 與 tmp[ ] 的 i、j、k 指標逐步比較與寫入，記錄每次合併或每一輪後的陣列與累計比較次數，並列出這次切法的比較次數上下界 |
| Heap Sort（堆積排序） | 陣列與完全二元樹同步畫出，先建 heap（由下往上或逐一插入），再逐回合把根換到尾端並往下沉，已排好的尾端變淡；相同數字標 a、b、c 看穩定性，記錄每回合結束的陣列與累計比較次數 |
| Radix & Counting Sort（基數與計數排序） | 切換 counting sort 與 LSD radix sort（基數 10／2／4／8／16），逐步畫出 count 陣列的計數、累加與由後往前放入輸出陣列，或每一位一趟的 bucket 分配與收集；可切成不穩定的放法，出錯的元素標紅說明原因 |
| Sorting Summary and Lower Bound（排序總整理與下界） | 兩個動畫：輸入 3～4 個數，畫出 insertion sort 或 merge sort 的完整決策樹並高亮實際路徑，對照樹高與 ⌈log₂ n!⌉；勾選情境（需要穩定、記憶體有限、幾乎排好…），每種排序標出推薦、可用或排除及原因 |
| External Sorting and Selection Trees（外部排序與選擇樹） | k 路合併、勝者樹與敗者樹、替換選擇、最佳合併樹 |
| Hash Functions（雜湊函數） | 三個動畫：用 7 種雜湊函數（除法、乘法、平方取中、兩種折疊、兩種字串雜湊）逐步算位址；同一批 key 在兩種設定下的分布直方圖比較；Bloom filter 的插入、查詢與 false positive、為什麼不能刪除 |
| Collision Resolution（碰撞處理） | 輸入 key 逐步 insert / search / delete，切換 linear／quadratic（+i²、±i²）／double hashing／separate chaining，刪除可選 tombstone 或搬移補位，看探測序列與群聚 |
| Dynamic Hashing（動態雜湊） | rehash 成本、extendible hashing 的 directory/global/local depth、分裂與加倍、合併與減半、linear hashing、比較；動畫 extendible 與 linear hashing |
| Advanced Heaps Overview（進階堆積總覽） | DEPQ、min-max heap、deap、SMMH、skew heap、binomial 與 Fibonacci heap 總覽、操作複雜度總表；動畫 min-max heap insert/delete |
| Leftist Tree（左傾樹） | s 值、HBLT/WBLT、右路徑 ≤ log₂(n+1)、meld/insert/delete-min；動畫逐步 meld，可切 min/max/WBLT |
| Binomial Heap（二項式堆積） | B_k 性質與證明、對應 n 的二進位、union 如二進位加法、insert/extract-min、decrease-key/delete、延後合併版與均攤；動畫兩種版本 |
| AVL Tree（AVL 樹） | insert 與 delete（可切換左子樹最大／右子樹最小取代），節點下方顯示平衡因子，失衡節點標色，LL／RR／LR／RL 旋轉時節點平滑移動，刪除時可看到一路往上的連續旋轉 |
| Red-Black Tree（紅黑樹） | insert（叔叔紅變色、折線先旋轉、直線換色旋轉）與 delete（double black 四種 case，可切換用左子樹最大／右子樹最小取代），方形 = 黑、圓形 = 紅，NIL 以虛線框畫出 |
| m-way Search Trees and B-Trees（m 路搜尋樹與 B 樹） | 選 order 3～6，輸入 key 做 insert／delete／search，逐步畫出 B 樹：溢位時分裂並上推中間 key，不足時向兄弟借或合併（可連鎖到根）；可切換刪內部 key 用前驅或後繼、先看左或右兄弟、偶數 m 上推哪個中位 |
| B+ Tree（B+ 樹） | 資料只在葉子、葉子串鏈、copy up vs push up、借與合併、fan-out 與 I/O 計算；動畫 insert/delete/range query |
| Trie（字典樹） | 陣列/鏈結子節點、insert/search/delete、節點數計算、compressed trie、DST、Patricia；動畫字串與二進位 key 兩種 |
| Splay Tree（伸展樹） | zig/zig-zig/zig-zag、為何 zig-zig 先轉祖父、search/insert/delete、top-down 簡述、位能與 access lemma 均攤 O(log n)、和 AVL/紅黑樹比較；動畫可切 rotate-to-root 對照 |
| C Programming for Data Structures（C 語言與資料結構程式基礎） | 兩個動畫：從 6 段內建 C 程式（指標走訪陣列、swap 傳值與傳址、malloc 建串列後正確 free 或只 free 頭造成 leak、字串反轉、const 指標）逐行執行，畫出 stack frame 的變數格、陣列、指標箭頭與 heap 區塊（free 後變灰、dangling 標紅）；位元運算小工具逐位顯示 8／16 位元的 & | ^ ~ << >> 與 x&-x、x&(x−1)，附 %d／%o／%X |

### 演算法已完成的主題

| 主題 | 互動動畫 |
|---|---|
| Loop Invariants and Correctness（迴圈不變量與正確性） | partial correctness 與 termination、三步驟、insertion sort/二分搜尋/Lomuto/gcd/Horner 的不變量、倒推不變量、variant function；動畫檢查不變量與錯誤版本 |
| Asymptotic Notation（漸近符號） | 兩個動畫：從 28 個內建函數挑 f、g，在對數座標畫出兩條曲線與比值，逐步找出 c、n₀ 並判斷 O／Ω／Θ／o／ω（含不可比較的例子）；把一組函數用插入排序依成長速度排好，每次比較都列出 lg 式子的主項 |
| Substitution and Recursion-Tree Methods（代入法與遞迴樹） | 輸入兩個分割比例與每個節點的成本 n^k，逐層畫出不平衡的遞迴樹與每層成本，標出最短與最長路徑，依比例和判斷答案是 Θ(n^k)、Θ(n^k lg n) 還是 Θ(n^p) |
| Master Theorem（主定理） | 輸入 a、b、f(n) = n^k lg^p n，逐層畫遞迴樹與每層成本，判斷 case 並給出答案（含落在空隙的例子） |
| Classic Divide-and-Conquer Problems（分治法經典問題） | maximum subarray 分治與 Kadane、找最大最小 3n/2−2、closest pair、Karatsuba、Strassen、Monge；動畫分治三候選與最近點對 |
| Fast Fourier Transform（快速傅立葉轉換） | 單位根、遞迴 FFT、逆 DFT，Θ(n log n) 多項式乘法 |
| Probabilistic Analysis and Randomized Algorithms（機率分析與隨機化演算法） | 兩種模式：輸入陣列與亂數種子，逐步隨機選 pivot、partition、遞迴並統計比較次數，「跑 200 次」畫出比較次數直方圖並對照期望值 2(n+1)H(n)−4n；hiring problem 逐一面試標出雇用者，「重複 1000 次」畫出雇用次數分布並對照 H(n) |
| Counting Sort and Bucket Sort（計數排序與桶排序） | 輸入 [0,1) 的實數（或隨機產生均勻／偏斜分布），逐步分配到 n 個 bucket、各 bucket 內 insertion sort、串接輸出，即時顯示 Σnᵢ² 與比較次數；「跑 200 次」並排比較均勻與偏斜分布的平均成本，對照 2n−1 |
| Order Statistics（順序統計量與選擇演算法） | 兩種模式：median of medians，逐輪畫出 5 個一組的欄、各組中位數、遞迴求出 x，以及一定 ≤ x／≥ x 的區塊，partition 後只往一邊遞迴並累計比較次數；同時找最小最大，逐對比較並對照 ⌈3n/2⌉−2 與 2(n−1) |
| Rod Cutting（切鋼條問題） | 輸入價格表（最多 10 段），由下而上逐格填 r[j]，列出所有候選 p[i]+r[j−i] 並標出最大值與 s[j]，最後依 s[] 畫出切好的鋼條；可切換 top-down memo，畫出遞迴呼叫樹並和純遞迴的 2^n 次呼叫對照 |
| Matrix-Chain Multiplication（矩陣鏈乘法） | 輸入維度序列 p₀…pₙ，依對角線逐格填 m 表與 s 表，每格列出所有 k 的候選成本並標出最小者，最後依 s 表印出最佳括號、畫出括號樹，並和由左到右依序相乘的成本對照；可切到 top-down memo 顯示呼叫堆疊與命中快取 |
| Longest Common Subsequence（最長共同子序列） | 自己輸入兩個字串，一格一格填 LCS 長度表，再從右下角照箭頭回溯找出 LCS；可切換平手往上／往左，比較不同的 LCS |
| 0/1 Knapsack（0/1 背包問題） | 輸入物品的重量、價值與容量 W，逐格填 DP 表並標出依賴的「不拿／拿」兩格，最後回溯找出選了哪些物品；可切換一維陣列（w 由大到小，以及由小到大為什麼會錯）與分數背包貪婪作對照 |
| Optimal Binary Search Tree（最佳二元搜尋樹） | p/q 與期望成本、greedy 反例、e/w 遞迴與填表順序、root 表重建、Knuth O(n²)、頻率版本；動畫逐格填表並重建最佳樹 |
| Activity Selection（活動選擇問題） | 輸入活動的開始、結束時間，畫在時間軸上，依選定的貪婪準則（預設最早結束）逐步挑選並排除衝突，最後和暴力最佳解比較、標出錯誤準則的反例；可切換帶權版，逐格填 p(j) 與 DP 表 |
| Huffman Coding（霍夫曼編碼） | 輸入字元與頻率（或一段字串自動統計），逐步從 min-heap 取出兩個最小頻率合併，看樹長出來；完成後列出碼字、總位元數與固定長度的比較，也可輸入 0/1 串沿樹解碼 |
| Amortized Analysis（攤銷分析） | 三種模式：binary counter 逐次 increment（可含 decrement），每個 1 上放一枚硬幣並列出 cᵢ、Φ、ĉᵢ 與累計成本；dynamic table 逐次 insert／delete（擴張倍率與收縮規則可切換），畫出搬家過程與抖動；multipop stack 逐步顯示實際成本與 credit |
| Topological Sort（拓撲排序） | 輸入有向圖（邊列表），逐步做 DFS：標出每個頂點的 d/f 時間戳、遞迴堆疊，並把每條邊分類成 tree／back／forward／cross；遇到 back edge 時標出環並說明（可切換成繼續分類），無環時完成的點插到串列最前面，最後由左到右排成拓撲順序驗證所有邊都指向右 |
| Strongly Connected Components（強連通元件） | Kosaraju 兩次 DFS、Tarjan dfn/low、縮點成 DAG、2-SAT；動畫可切兩種演算法 |
| Bellman-Ford Algorithm（Bellman-Ford 演算法） | 輸入有向加權邊（可含負邊），照輸入的邊順序逐輪 relax，表格列出每輪的 d／π；第 V 輪檢查負環並把整個負環標紅；可切換逐邊／逐輪，比較好、壞邊順序的收斂輪數 |
| Dijkstra's Algorithm（Dijkstra 演算法） | 輸入加權邊（有向／無向），逐步取出 d 最小的頂點並 relax 出邊，表格列出每一步的 d／π 與 priority queue，最後畫出最短路徑樹；輸入負邊時說明為什麼不適用，也可照跑並和正確答案比較 |
| Floyd-Warshall Algorithm（Floyd-Warshall 演算法） | 輸入有向加權邊（可含負邊），逐個中繼點 k 逐格檢查 d[i][k]+d[k][j]，標出第 k 列與第 k 行、更新的格子，每輪顯示 D⁽ᵏ⁾；可切換顯示 Π、查路徑、遞移閉包（布林版），負環時在對角線標紅 |
| Johnson's Algorithm（Johnson 演算法） | APSP 三種做法比較、reweighting 與伸縮和、加新點跑 Bellman-Ford 求 h、再跑 V 次 Dijkstra、複雜度與何時使用；動畫完整流程與負環偵測 |
| Maximum Flow（最大流） | 輸入邊與容量，逐輪做 Edmonds–Karp：BFS 找增廣路徑、找瓶頸、增廣，可切換看殘餘網路（反向邊虛線）或原圖流量 f/c，最後標出最小割並驗證容量和等於最大流 |
| Bipartite Matching and Stable Matching（二分圖匹配與穩定匹配） | maximal/maximum/perfect、增廣路徑與 Berge、O(VE) 演算法、Hall、König、Hopcroft–Karp、Gale–Shapley 與正確性；動畫增廣路徑與 Gale–Shapley |
| Modular Exponentiation and RSA（模指數與 RSA） | 輸入大小是位元數、Euclid 步數、extended Euclid 求反元素、repeated squaring 兩種寫法、RSA 成本與安全、Miller–Rabin；動畫 ext-Euclid、平方乘、RSA |
| Advanced String Matching（進階字串比對） | 字串比對自動機定義與建表（定義法、π 加速）、Θ(n) 比對、反推 pattern、Rabin–Karp、Boyer–Moore 與 Horspool、suffix 結構；動畫建表與 Rabin–Karp |
| P, NP, and NP-Completeness（P、NP 與 NP 完備） | 輸入 CNF 公式與 certificate，對照逐子句驗證（多項式）和暴力枚舉指派（指數）的步數 |
| NP-Completeness Reductions（NP 完備歸約） | 輸入一個 3-CNF 公式，逐步建出 3-SAT → Clique（或獨立集）歸約的圖，互補字面不連邊；再用滿足指派找出 clique、從 clique 讀回指派，不可滿足時顯示最大 clique 只有 m−1 |
| Backtracking and Branch-and-Bound（回溯與分支限界） | 狀態空間樹、N 皇后、子集合和、0/1 背包分支限界與搜尋策略 |
| Approximation Algorithms（近似演算法） | 近似比、vertex cover 2-近似與緊例、度數 greedy 反例、LP rounding、set cover、metric TSP、一般 TSP 不可近似、PTAS；動畫 VC 與 TSP 對比最佳解 |
| Clustering（分群演算法） | k-means（Lloyd、k-means++）、階層式分群、single linkage 與 Kruskal、max-spacing |

### 離散數學已完成的主題

| 主題 | 互動動畫 |
|---|---|
| Propositional Logic（命題邏輯） | 輸入命題公式，逐列逐欄填真值表，判斷恆真／矛盾／可滿足；輸入第二式比較是否等價並標出反例 |
| Predicates and Quantifiers（述詞與量詞） | 兩個動畫：在 1～6 個整數的論域上，從選單挑量詞式（∀、∃、∃!、四種巢狀與換序）與述詞，逐一代值（巢狀時畫成 n×n 表格），找到反例或見證就停；輸入量詞式，逐步把 ¬ 推進量詞與連接詞內並標出每一步用的規則 |
| Rules of Inference and Proof Methods（推論規則與證明方法） | 輸入前提與結論（p q r s 的命題式），三種模式：真值表逐列檢查（前提全真的列標出，判斷有效或找出反例列）、內建例題的推論鏈（每步標規則與引用行號）、自動化成 CNF 做 resolution 推出空子句 |
| Sets and Set Operations（集合與集合運算） | ∈ vs ⊆、冪集合、笛卡兒積、五種運算與恆等式、三種證明法、位元字串；動畫逐步計算運算式與 membership table |
| Functions（函數：一對一、映成） | 兩個動畫：兩排點輸入對應，逐關檢查是否為函數、一對一、映成並標出違反的點；三排點逐步算出 g∘f，比較 f、g、g∘f 的一對一／映成並標出反例 |
| Cardinality of Sets（集合的基數與可數性） | 兩個動畫：在 ℕ×ℕ 上逐格標出 Cantor 配對 π(m,n) 的編號（可查詢與反查），或切到 ℚ⁺ 跳過非最簡分數；輸入 2～8 列小數，逐列改掉第 i 位組出新數，說明它和每一列都不同所以不在列表中 |
| Mathematical and Structural Induction（數學歸納法與結構歸納法） | 兩個動畫：挑一個命題（求和、不等式、整除、郵票）並選起點，先檢查基底再逐行推導 P(k)⇒P(k+1)（標出用到歸納假設的那一行），骨牌依序倒下，起點選錯時標出斷在哪；輸入郵票面額 a、b 與目標 n，用強歸納表格找出連續 a 個可湊出的基底並算出 Frobenius 數 |
| Basic Counting Principles（計數基本原理） | 輸入字元集、長度、開頭／結尾／至少一個等限制，逐步用加法、減法、乘法原理拆解並相乘，小規模時畫出樹狀圖，最後用暴力列舉驗算 |
| Pigeonhole Principle（鴿籠原理） | 兩個動畫：輸入籠子數 k 與目標 r，對手平均分配放到每籠 r−1 個，再被迫湊滿一籠，得出 k(r−1)+1；輸入數列，逐一標上（最長遞增, 最長遞減）標籤，說明標籤兩兩不同所以必有單調子序列並高亮 |
| Permutations, Combinations and Binomial Coefficients（排列、組合與二項式係數） | 兩個動畫：分球入箱計數器（球相同／不同、箱子相同／有編號、可空／不可空共 8 種），逐步說明用哪個公式並列舉所有分法驗證；Pascal 三角形逐列填寫，並示範曲棍球棒等恆等式 |
| Linear Recurrence Relations（線性遞迴關係） | 輸入係數、非齊次項與初始條件，逐步求特徵根、特解、通解與係數，並用表格比對前 8 項 |
| Divide-and-Conquer Recurrences（分治遞迴式） | 從程式列分治式、代換 n = bᵏ 求精確解、離散版 master theorem、非 b 的冪、歸納證界；動畫逐層展開與判斷情況 |
| Generating Functions（生成函數） | 兩個動畫：輸入每個變數的限制與目標 r，逐步相乘多項式並追蹤 x^r 的係數，最後列出所有分配；輸入二階遞迴的係數與初值，逐步推出 G(x)、部分分式並展開成封閉形式 |
| Inclusion–Exclusion（排容原理） | n 集合公式與證明、整除計數、映成函數、錯排、有上限整數解、Euler φ；動畫 Venn 圖逐項加減 |
| Relations and Their Properties（關係與其性質） | 輸入集合大小與序對（或直接點矩陣格子），0-1 矩陣與有向圖同步顯示，逐一檢查自反、反自反、對稱、反對稱、非對稱、遞移並高亮反例；另一模式逐格算 R∘R 的布林乘法判斷 R²⊆R |
| Closures and Warshall's Algorithm（閉包與 Warshall 演算法） | 閉包定義與存在性、自反/對稱閉包、t(R) = R*、算到 Rⁿ 的證明、Warshall 正確性與 O(n³)；動畫 Warshall 與乘冪法比較 |
| Equivalence Relations（等價關係與分割） | 三性質、等價類與分割一一對應、Bell 數與 S(n,k)、等價閉包；動畫從關係分出等價類 |
| Partial Orderings（偏序與 Hasse 圖） | 輸入整數（整除）、子集合（⊆）或自訂有序對，逐步檢查自反、反對稱、遞移並補上遞移閉包，畫出 Hasse 圖、標出極大／極小／最大／最小元素；可查 lub／glb、判斷 lattice、做拓撲排序並算出排序總數 |
| Graph Terminology, Representation and Isomorphism（圖的術語、表示與同構） | 兩個動畫：輸入度數序列，逐步跑 Havel–Hakimi 判斷能否成圖並畫出一個實現；輸入兩張圖，先比對不變量再回溯找頂點對應，同構時把 H 對齊到 G |
| Connectivity（連通性） | walk/path、連通元件、割點與橋、κ ≤ λ ≤ δ、強弱連通、A^k 數 walk；動畫找割點橋與計算 κ λ δ |
| Euler and Hamilton Paths（Euler 與 Hamilton 路徑） | 自己輸入圖（可有重邊）：數奇點判斷、Hierholzer 找 Euler 路徑、回溯法找 Hamilton 迴路 |
| Planar Graphs（平面圖） | 輸入圖或選內建例（K₄、K₅、K₃,₃、Petersen、立方體…），逐步代入 e≤3v−6、e≤2v−4 判定；判不出來時搜尋並畫出 K₅ 或 K₃,₃ 細分；平面圖則搬成不交叉的嵌入，標出每個面與度數並驗算 Σdeg=2e、v−e+f=2 |
| Graph Coloring（圖的著色） | χ(G) 與上下界、常見圖、greedy 與 Welsh–Powell、著色多項式與刪除收縮、四色五色、邊著色；動畫 greedy 與多項式展開 |
| Trees and Spanning Trees（樹與生成樹） | 樹的等價定義、m 元樹節點數、生成樹計數、matrix-tree theorem、Cayley、Prüfer、MST 性質；動畫 Prüfer 與 Laplacian |
| Divisibility and Modular Arithmetic（整除與同餘） | 兩個動畫：輸入 a、n、m，列出 n 的二進位逐位做平方與乘入，最後用 Euler 定理降指數對照（gcd≠1 時標出硬套的錯誤）；輸入 2～3 條同餘式，模數互質時算 M、Mᵢ 並用擴展歐幾里得簡表求反元素組合出解，不互質時兩兩合併判斷有無解 |
| GCD and Euclidean Algorithm（最大公因數與輾轉相除法） | 兩個動畫：輸入 a、b，每做一次除法同時填一列 (r, q, s, t) 擴展歐幾里得表，最後寫出 Bézout 等式並驗算，或接著解 ax+by=c 的特解、通解與非負解；輸入 n，用相鄰 Fibonacci 數展示 Lamé 最壞情況（每步商都是 1），並和同位數隨機數比較除法次數 |
| Boolean Functions and Karnaugh Maps（布林函數與卡諾圖） | 布林恆等式與對偶、函數計數、Σm/ΠM、函數完備集、半加器全加器、K-map、PI/EPI、don't care、Quine–McCluskey；動畫 K-map 化簡 |
| Discrete Probability（離散機率） | 等機率與計數、條件機率、獨立、貝氏、二項與幾何分布、期望值與指示變數、變異數、生日問題；動畫貝氏四格與指示變數 |
| Languages, Grammars and Finite-State Machines（語言、文法與有限狀態機） | 語言與 Kleene star、文法與 Chomsky 階層、Mealy/Moore、DFA/NFA 與子集構造、regular expression、化簡、pumping lemma；動畫 DFA 執行與子集構造 |

### 線性代數已完成的主題

| 主題 | 互動動畫 |
|---|---|
| Gaussian Elimination（高斯消去法與列梯形） | 自己輸入增廣矩陣（可用分數），逐步列運算化成 RREF，判斷唯一解／無限多解／無解並寫出通解 |
| Matrix Algebra（矩陣運算與性質） | 乘法三種觀點、不可交換與 AB = 0、轉置與對稱分解、trace、分塊、冪零冪等、矩陣多項式、運算次數；動畫三種觀點算 AB |
| Elementary Matrices and Inverses（基本矩陣與反矩陣） | 輸入 2×2～4×4 矩陣（可用分數），對 [A \| I] 逐步列運算並畫出對應的基本矩陣，得到 A⁻¹ 或判定不可逆 |
| LU Decomposition（LU 分解） | 乘數填 L、前代回代、存在與唯一性、LDU/LDLᵀ、PA = LU、運算量；動畫逐步分解並解 Ax = b |
| Determinants and Their Properties（行列式與其性質） | 輸入 2×2～5×5 矩陣（可用分數），逐步化上三角追蹤正負號與交換次數（可切換 pivot 選法）；也可自己寫列運算序列，看每一步讓 det 乘上多少 |
| Cramer's Rule and Adjugate（Cramer 法則與伴隨矩陣） | 用伴隨矩陣求反矩陣、Cramer 法則解方程組與其成本 |
| Vector Spaces and Subspaces（向量空間與子空間） | 子空間檢查器：從 21 個集合（ℝ²、ℝ³、M₂ₓ₂、P₂ 中由條件定義）挑一個，逐步檢查零向量、加法封閉、純量乘法封閉（或一步檢查 c·u+v），失敗時停在具體反例，ℝ² 時畫出集合與向量 |
| Linear Independence（線性獨立） | 輸入 2～4 個向量（可用分數，精確計算），逐步化簡解 Ac=0，相依時解出非零係數並寫出關係式，ℝ²／ℝ³ 時畫出向量與 span；向量含參數 k 時算出 det(k) 並因式分解，解出使向量相依的 k 值 |
| Basis and Dimension（基底與維度） | 輸入 1～5 個向量（可用分數，精確計算），逐行列化簡判斷 pivot：保留的向量標綠、捨去的標紅並寫出它是哪些向量的組合，最後列出基底、維度、是否獨立與是否生成 ℝⁿ；另有模式把向量組擴充成 ℝⁿ 的基底 |
| Row Space, Column Space and Rank（列空間、行空間與秩） | 輸入矩陣（最多 4×5，可用分數），逐步列運算化成 RREF，讀出 rank、行空間基底（回原矩陣標出樞軸行）、列空間與零空間基底，驗證 rank + nullity = n；可切換看 Aᵀ 與四個基本子空間的維度 |
| Linear Transformations（線性變換） | 兩個動畫：輸入 2×2 矩陣或指令（旋轉、鏡射、投影、剪切、伸縮與合成），單位方格、e₁、e₂ 與小旗子逐步變換，看 T(eⱼ) 就是第 j 行、面積倍率 |det|，不可逆時畫出 range 與 ker；輸入 T 在非標準基底上的像，逐步解出標準矩陣並驗算 |
| Matrix Representations（線性變換的矩陣表示） | 兩個動畫：輸入標準矩陣 A 與新基底，逐步算 P、P⁻¹、[T]_B＝P⁻¹AP（分數精確），同時畫標準格線與 B 格線對照同一個向量的兩組座標並驗算 trace、det 不變；選多項式或矩陣空間上的變換（微分、x·p′、p(x+1)、轉置、AX−XA…），逐個算 T(b_j) 並填入矩陣，最後讀出 rank 與 ker |
| Similarity（相似矩陣） | S⁻¹AS、相似不變量與反例、判斷步驟、找 S、正交相似、AB 與 BA；動畫逐項比不變量與計算 S⁻¹AS |
| Inner Products and Projections（內積與投影） | 兩個動畫：輸入向量（可用分數），逐步算投影係數、投影與誤差並驗證垂直，可切換投影到平面（不正交時先示範錯誤做法再解 Gram 方程組）；輸入 2×2 矩陣 M 檢查 uᵀMv 是否為內積並給反例，畫出 ⟨u,u⟩=1 的形狀 |
| Orthogonal Subspaces（正交子空間與四大子空間） | 輸入矩陣（可用分數，精確計算），由 RREF 求出 C(Aᵀ)、N(A)、C(A)、N(Aᵀ) 的基底，用內積表驗證兩兩正交並核對維度；輸入 x 時解出 x = x_r + x_n 並驗證最小範數，3 維時畫出平面、法線與分解 |
| Least Squares Problems（最小平方法） | 輸入 3～6 個資料點，逐步建 A、b、算 AᵀA 與 Aᵀb、解正規方程式（可切換直線／拋物線），畫出擬合線與垂直殘差，算誤差平方和並驗算 Aᵀe = 0 |
| Gram–Schmidt and QR（Gram–Schmidt 正交化與 QR 分解） | 輸入 2～4 個向量（可用分數，精確計算），逐步算投影係數、扣掉投影、單位化，同時逐格填出 Q 與 R（根式化簡）；2D／3D 時畫出向量，相依時標出零向量並說明 R 不可逆 |
| Eigenvalues and Eigenvectors（特徵值與特徵向量） | 輸入 2×2／3×3 矩陣（可用分數），逐步展開特徵多項式、求有理根、化簡 A − λI 求特徵空間並驗算 |
| Diagonalization（對角化） | 輸入 2×2／3×3 矩陣（可用分數），逐步求特徵值與各特徵空間維度、判斷能否對角化、組出 P 與 D 並驗算 AP = PD，再算 Aᵏ = PDᵏP⁻¹ 並看 k → ∞ 的行為 |
| Cayley–Hamilton Theorem（Cayley–Hamilton 定理與矩陣函數） | p(A) = 0 與正確證明、求 A⁻¹、降次與餘式插值、f(A) 的特徵值、最小多項式、eᴬ；動畫降次求 f(A) 與求 A⁻¹ |
| Symmetric and Hermitian Matrices（對稱矩陣與譜定理） | 兩個動畫：輸入 2×2／3×3 對稱矩陣，逐步求特徵值與特徵空間、重根時正交化、單位化，組出 Q、Λ 並驗算 QᵀAQ = Λ 與譜分解；2×2 時看單位圓經 Qᵀ、Λ、Q 變成橢圓 |
| Singular Value Decomposition（奇異值分解） | 兩個動畫：輸入 2×2／2×3／3×2 整數矩陣，逐步算 AᵀA、特徵值與 V、Σ、U＝Av/σ 並補齊 U，驗算 Σσuvᵀ＝A 並讀出四大子空間（整數特徵值時精確到根式）；2×2 時畫出單位圓經 Vᵀ 旋轉、Σ 拉伸、U 旋轉變成橢圓，標出 σ₁、σ₂ |
| Quadratic Forms and Positive Definite Matrices（二次型與正定矩陣） | 兩個動畫：輸入 2×2／3×3 矩陣（可用分數），依序用 leading minors、pivot（LDLᵀ）、所有 principal minors、特徵值正負、Cholesky 判斷正定性並填出對照表；輸入 ax₁²+bx₁x₂+cx₂²，平分交叉項成矩陣，畫出主軸與 xᵀAx=1（橢圓／雙曲線／平行線） |
| Systems of Linear Differential Equations（線性微分方程組） | x′ = Ax 解耦、eᴬᵗ 與性質、重根 e^{λt}(I+tN)、複數根振盪、companion matrix、相平面與穩定性、離散對照；動畫求解並畫軌跡 |
| Numerical Linear Algebra（數值線性代數） | 浮點誤差、範數、條件數與病態、Jacobi 與 Gauss–Seidel、收斂條件 ρ(T) < 1、SOR、power method、inverse power、QR 敘述；動畫迭代求解與 power method |
| Jordan Canonical Form（Jordan 標準式） | Jordan block、定理、由 rank(A−λI)^k 推 block 個數、最小多項式、小維度所有結構、求鏈與 P、J^m 與 e^{Jt}、相似判斷；動畫求結構與求鏈 |

### 計算機組織已完成的主題

| 主題 | 互動動畫 |
|---|---|
| CPU Time and CPI（CPU 時間與 CPI） | 輸入各類指令的 CPI、比例、指令數與時脈，逐步算出平均 CPI、CPU 時間與 MIPS；比較兩部機器（含 MIPS 陷阱），以及只改良一類指令的加速與上限 |
| Amdahl's Law（Amdahl 定律） | 三種模式：輸入 1～4 段「比例:倍數」，長條圖逐步縮短被改良的部分並畫出 speedup–s 曲線與上限 1/(1−f)（多段時說明不能把各自的 speedup 相乘）；平行化輸入 p、n（可加通訊成本）畫 speedup–n 曲線；Gustafson 對照並排兩條曲線 |
| Power Wall and Multicore（功耗牆與多核心） | αCV²f 與比例計算、功耗 vs 能量、漏電、DVFS 與 race-to-idle、Dennard scaling、轉向多核心；動畫功耗計算器與 Dennard 模擬 |
| MIPS Instruction Formats（MIPS 指令格式） | 輸入一條組語指令或 32 位元十六進位碼，逐欄位組譯／解碼成 R、I、J 格式，示範符號／零延伸，並算出 branch 與 jump 的目標位址（含超出範圍時的改寫提示） |
| Addressing Modes（定址模式） | 兩個動畫：輸入運算元寫法、暫存器與記憶體內容，涵蓋 10 種定址模式，逐步算出有效位址 EA、標出每次記憶體存取並計數（auto-inc／dec 顯示暫存器被改寫）；輸入 PC 與欄位值，示範 beq 的符號延伸 ×4 加 PC+4 與 j 的位元拼接，列出可達範圍 |
| Procedure Calls and the Stack（程序呼叫與堆疊） | 呼叫六步驟、caller/callee-saved、stack 與 $sp、leaf/nonleaf、fact/fib 組語、frame 與 $fp、記憶體配置、tail call；動畫逐條執行看 stack |
| Compiling, Assembling, and Linking（編譯、組譯與連結） | 四步驟與產物、虛擬指令與 $at、object file、兩階段組譯、linker 重定位、靜態與動態連結、loader、Java/JIT；動畫連結兩個目的檔與虛擬指令展開 |
| ISA Design: RISC vs CISC（指令集架構設計） | ISA 定位、四個設計原則、stack/accumulator/register-memory/load-store、RISC vs CISC、指令長度與暫存器數、endianness 與對齊；動畫四種架構指令序列比較 |
| Two's Complement and Overflow（二補數與溢位） | 三種有號表示法、符號延伸、二補數加減、Carry 與 Overflow、ALU 的 slt；動畫逐位加減判斷溢位 |
| Multiplication and Division Hardware（乘法與除法硬體） | 改良版乘法器、Booth 與 radix-4、Wallace tree、restoring/non-restoring 除法、MIPS Hi/Lo；動畫逐步追蹤暫存器 |
| IEEE 754 Floating Point（IEEE 754 浮點數） | 兩個動畫：十進位／位元互轉（半／單／雙精度），逐步正規化、加 bias、算 G、R、S 與 round to nearest even，涵蓋 denormal、±0、∞、NaN 與溢位；浮點加法逐步對齊、加減、正規化、捨入並和精確和比較誤差 |
| Carry-Lookahead Adder（前瞻進位加法器） | ripple 延遲、g/p 與 c1～c4 展開、兩層與多層 CLA、carry-select/skip、延遲與面積比較；動畫逐訊號標 gate delay |
| Single-Cycle Datapath（單一週期資料路徑） | 選一條 MIPS 指令（add/sub/and/or/slt、lw/sw、beq、j）並輸入暫存器與記憶體值，依 IF→ID→EX→MEM→WB 逐步高亮用到的元件與線、標出各多工器選哪一路與控制訊號（含 X）；可開延遲顯示各元件穩定時間與關鍵路徑，或注入 stuck-at 故障和正常結果比較 |
| Pipelining（管線化） | 輸入 2～6 行 MIPS 指令，逐個時脈畫管線時序圖，切換有／無 forwarding，算出總週期、stall 數與 CPI |
| Data Hazards and Forwarding（資料危障與轉送） | 輸入 2～7 行 MIPS 指令，逐週期看各階段的指令、forwarding unit 比對 rd 算出 ForwardA/B、hazard detection unit 何時插 bubble；另一個動畫逐步重排指令避開 load-use stall |
| Control Hazards and Branch Prediction（控制危障與分支預測） | 兩個動畫：切換分支決定階段與 stall／predict-not-taken／predict-taken／delayed branch，逐週期看哪些指令被 flush；輸入 T/N 序列或迴圈次數，逐步看 1-bit、2-bit 預測器的狀態轉移與正確率 |
| Exceptions（例外處理） | exception vs interrupt、EPC/Cause 與 handler 入口、vectored、datapath 加的控制訊號、precise exception、各級偵測、flush；動畫管線例外時序圖 |
| Instruction-Level Parallelism（指令層級平行） | 兩個動畫：把 MIPS 迴圈排進雙發射的 ALU/branch 與 load/store 槽，先原樣排、再 loop unrolling＋register renaming 後重排，比較 IPC；Tomasulo＋ROB 逐 cycle 畫出 Issue／Execute／Write／Commit 狀態表並和依序執行比較 |
| Memory Technology（記憶體技術） | SRAM vs DRAM、refresh 佔用率、channel/bank/row 組織、row buffer hit/empty/conflict、open/close page、DDR 頻寬、Flash；動畫 DRAM 存取時間 |
| Cache Organization and Mapping（快取組織與映射） | 自己輸入位址序列、區塊數與區塊大小，切換直接映射／2-way／全關聯，逐步看每個位址落在哪個 set、命中或失誤、LRU 換掉誰 |
| Cache Performance（快取效能） | 輸入 CPI、存取比例、miss rate、penalty（可加 L2），逐步展開 AMAT 與 CPI，長條圖比較各部分停頓 |
| Virtual Memory and TLB（虛擬記憶體與 TLB） | 兩個動畫：輸入位址長度、頁大小、TLB 與快取組態，把一個虛擬位址逐步切成 VPN／offset、TLB 欄位、實體位址的快取欄位，判斷能不能 VIPT；輸入一串位址，模擬 TLB、頁表、快取的命中與 page fault |
| Hamming Code（漢明碼） | parity、Hamming distance 三規則、check bit 位置與數量、syndrome 解碼、SEC/DED、ECC 記憶體成本；動畫編碼、翻轉位元與解碼 |
| Cache Coherence（快取一致性） | 輸入 2～4 顆核心的讀寫序列，切換 MSI／MESI／MOESI／Dragon（write-update），逐步畫出各快取的狀態、bus 交易、被作廢的快取與資料來源（記憶體或哪個快取），累計 bus 交易、作廢、寫回次數，並累積成整段狀態表 |
| Flynn's Taxonomy and Multithreading（Flynn 分類與硬體多執行緒） | 輸入 2～4 個執行緒的指令流與發射寬度，切換 superscalar／fine-grained（跳過停頓或固定輪流）／coarse-grained（可設切換成本）／SMT，逐 cycle 填 issue slot 網格並以顏色區分執行緒，標出垂直與水平浪費，最後對照四種做法的 cycle 數、使用率與 IPC |
| Multiprocessors and GPUs（多處理器與 GPU） | 兩個動畫：多核心對共享變數的交錯執行（可窮舉所有交錯結果、加鎖比較）；MSI／MESI snooping 快取一致性逐步模擬，顯示各快取狀態、bus 交易、作廢與 false sharing |

### 作業系統已完成的主題

| 主題 | 互動動畫 |
|---|---|
| Interrupts and Dual-Mode Operation（中斷與雙重模式） | 兩個動畫：輸入一串指令或事件（system call、timer、除以零、特權指令…），逐步顯示 mode bit、PC、中斷開關、kernel stack、interrupt vector 與 system call table 的變化（timer 可選是否 context switch）；挑一種指令並切換 user／kernel mode，看特權指令的判斷流程 |
| System Calls and OS Structures（系統呼叫與作業系統結構） | 兩個動畫：同一個請求（讀磁碟／快取命中／getpid）在 monolithic、layered、microkernel、modules 四種結構下逐步經過的元件，累計模式切換、訊息與 context switch 並排比較；挑一個函式查它屬於哪一類 system call 與 POSIX／Win32 名稱 |
| Process Concept（行程與行程狀態） | 兩個動畫：輸入事件序列看五狀態／七狀態轉移（非法轉移會標出並說明）；5 種 fork 程式逐輪畫出行程樹並統計輸出次數 |
| Interprocess Communication（行程間通訊） | 兩個動畫：輸入 BUFFER_SIZE 與 P/C 序列，畫出環狀 bounded buffer 與 in/out 指標，滿或空時卡住等待（可切換 count 版，另有 3P3C 交錯示範 count 的 race）；pipe 三種情境（父寫子讀、忘了關寫端、dup2 接 stdin/stdout），逐步顯示父子的 fd 表與讀寫端引用數 |
| Threads and Multithreading Models（執行緒與多執行緒模型） | 選擇 many-to-one／one-to-one／many-to-many／two-level，設定 user thread、LWP、CPU 數，看某個 thread 做 blocking system call 時哪些 thread 會跟著卡住、同時有幾個在跑 |
| CPU Scheduling Algorithms（CPU 排程演算法） | 自己輸入行程（到達、burst、優先權），切換 FCFS／SJF／SRTF／Priority／RR，逐步看 ready queue 與甘特圖，算出平均等待、周轉、回應時間 |
| Multiprocessor and Real-Time Scheduling（多處理器與即時排程） | 輸入 2～4 個週期任務（t p），切換 RM／EDF，畫出每個任務的時間軸與 CPU 甘特圖，標出釋放、搶占、完成與 deadline miss，並計算使用率 U、RM 上限，判斷可排程性 |
| The Critical-Section Problem（臨界區問題） | 選 6 種同步寫法（只用 turn、flag 先看再設／先設再看、Peterson、test_and_set 等），輸入 P0／P1 的執行順序逐步看各自位置、共享變數與誰在臨界區；「自動找反例」以狀態空間搜尋播放違反互斥、progress 或 bounded waiting 的最短反例 |
| Mutex Locks and Semaphores（互斥鎖與號誌） | 2～3 個 process 搭配號誌值與 waiting queue，輸入執行順序或逐步走，看 block／wakeup（可切換 block 版與 busy waiting 版）；「找死結」窮舉交錯播放最短卡死順序並區分死結與永久阻塞，「所有可能輸出」列出全部結果 |
| Monitors（監視器） | monitor 結構、condition variable vs semaphore、Hoare vs Mesa（while 重新檢查）、用 semaphore 實作 monitor；動畫切換三種語意 |
| Classic Synchronization Problems（經典同步問題） | 生產者消費者、讀者寫者兩類、哲學家用餐三種解法、sleeping barber、barrier；動畫可排程並窮舉找死結 |
| Deadlock Characterization and Prevention（死結的條件與預防） | 兩個動畫：輸入資源（含 instance 數）與請求／配置邊，畫出資源配置圖，DFS 找環後用圖歸約判斷是否真的死結（有環不一定死結）；輸入各行程取得資源的順序，逐個檢查是否遵守 resource ordering 並畫出資源等待方向找環 |
| Deadlock Avoidance and Banker's Algorithm（死結避免與銀行家演算法） | 編輯 Available／Max／Allocation，逐步跑安全演算法找安全序列；輸入請求先檢查再試算安全性 |
| Contiguous Allocation, Fragmentation and Segmentation（連續配置、碎片與分段） | 兩個動畫：輸入空洞與一串配置／釋放請求，切換 first／best／worst／next fit，逐步標出夠大的洞、選中的洞與原因並切割或合併，失敗時區分外部碎片與記憶體不足，最後對照四種策略；輸入 segment table 與邏輯位址 <s,d>，逐步檢查邊界並算出實體位址或 trap |
| Paging and TLB（分頁與 TLB） | 設定頁大小、頁表、TLB 大小，逐個位址切 p/d、查 TLB、查頁表（單層／兩層），算出 TLB 命中率與 EAT |
| Demand Paging（需求分頁與有效存取時間） | 兩個動畫：輸入參考串列，逐步走 page fault 的處理流程（trap、找 frame、dirty 頁寫回、讀磁碟、更新頁表、重新執行）；輸入存取時間與 fault 率算出 EAT、反推容許的 fault 率並畫出 EAT 曲線 |
| Page Replacement（分頁替換演算法） | 輸入參考串列與 frame 數，切換 FIFO／OPT／LRU／Second-chance（clock 畫出指標與 reference bit），逐步顯示每個時間點的 frame 內容、hit／fault 與換出的原因，最後統計 fault 數；「Belady 對照」同時跑兩種 frame 數比較 |
| Frame Allocation and Thrashing（頁框配置與 Thrashing） | 兩個動畫：輸入參考串列與 Δ，視窗逐格右移列出 WS(t)、WSS 並畫出 WSS 曲線，或輸入各行程 WSS 與 m 判斷 thrashing 與暫停順序；輸入陣列大小、元素與頁大小、frame 數，比較逐列與逐行走訪在 LRU 下的 page fault 數 |
| Disk Scheduling（磁碟排程） | 輸入起點、最大磁柱與請求序列，切換 FCFS／SSTF／SCAN／C-SCAN／LOOK／C-LOOK、方向與回程是否計入，在磁柱數線上逐步畫出磁頭軌跡並累計移動距離；「全部比較」用長條圖列出各演算法總距離 |
| RAID（RAID） | striping/mirroring/parity、RAID 0～6、小寫入 4 次 I/O、P+Q、0+1 vs 1+0、MTTDL；動畫小寫入、平行讀取、故障重建 |
| File-System Interface（檔案系統介面與目錄結構） | 兩個動畫：在目錄樹上下 mkdir、ln、ln -s、rm、mv、cat 指令，看 inode 的 link count、symlink 失效與路徑解析；看三個行程在 open、dup、fork、close 下的 fd 表、open-file 表與 inode 表 |
| Allocation Methods（檔案配置方法與 inode） | 兩個動畫：輸入 block 大小、指標大小、direct 數與 byte offset，逐步算出落在 inode 的哪一層與各層索引，畫出走過的 index block 並累計磁碟 I/O；在 32 格小磁碟上切換 contiguous／linked／FAT／indexed，看配置結果與讀第 k 塊的順序（含外部碎片示範） |
| Distributed Systems（分散式系統與檔案系統） | NOS vs DOS、透明性、RPC 呼叫語意、DFS 命名與快取、cache consistency、stateful vs stateless、replication、Lamport 時鐘；動畫 RPC 重送與 DFS 快取 |
| I/O Hardware and DMA（I/O 硬體與 DMA） | 兩個動畫：切換 polling／interrupt／DMA 逐步走一次傳輸，看 CPU、controller、DMA 與記憶體之間的訊號；輸入裝置速率等參數，算出三種方式的 CPU 負擔並畫成長條 |
| Protection and Access Matrix（保護與存取矩陣） | least privilege、domain 與切換、access matrix 的 copy/owner/control、ACL vs capability、撤銷、DAC/MAC/RBAC；動畫在矩陣上下指令 |
| Security（安全） | 威脅分類、buffer overflow 與 canary/NX/ASLR、病毒與蠕蟲、網路攻擊、加密與數位簽章、CA、認證；動畫模擬 stack 溢位與 RSA |
| Computer Networks（計算機網路） | （考古題衍生補充頁）TCP/IP 分層與封裝、DNS、ARP 與 spoofing、DHCP、NAT、子網路、IPv4 分段與 IPv6；動畫 ARP 解析與 DNS 查詢 |

## 這個專案的重點：CLAUDE.md

整個網站是 AI 依照 [`CLAUDE.md`](./CLAUDE.md) 的規則做出來的。這份文件規定了：

- 科目 → 章節 → 主題的結構、資料夾與命名、JSON 登錄格式
- **參考書只給 AI 查閱**：頁面內容獨立完整，不在網站上提到課本
- 主題頁依主題安排內容，提供常用段落元件；互動只在有助理解時使用
- **共用動畫播放器的使用方式**：Frame 格式、狀態色的意義、動畫規則
- **題庫**：原創練習題（基礎／進階／考研級）與考古題存在 `data/questions/`，主題頁自動列出，科目另有可篩選的題庫頁；匯入考古題有固定流程
- **考古卷**：`exams/` 依學校、學年度、卷別列出所有考古卷，一份卷一頁（題目依卷上順序、未收的題目寫出原因、每題可自評答對答錯）；資料直接由題庫和 `data/exam-log.json` 組成，新增考卷不用新增頁面
- **程式碼規則**：片段放在對應講解旁並預設收合、每段有標題、多種寫法用頁籤；完整程式存在 `code/`（不顯示在網站上）並實際用 gcc 編譯執行，頁面片段與動畫程式碼都從它取出
- 新增主題、開始新科目的 SOP，以及禁止事項、完成的定義

新增主題只要對 AI 說：

> 請先讀 CLAUDE.md。幫我完成資料結構的「Circular Queue（環狀佇列）」。

## 本機預覽

```bash
python -m http.server 8000      # 開啟 http://localhost:8000
python scripts/check.py         # 檢查所有科目與主題是否符合 CLAUDE.md
gcc -std=c99 -Wall -Wextra code/data-structures/stack.c -o stack && ./stack   # 編譯執行範例程式
```
