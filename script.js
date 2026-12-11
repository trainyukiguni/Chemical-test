
// ==========================================
// 化学式暗記トレーニング Ver.3
// ==========================================

// ------------------------------------------
// 1. Supabase設定
// ------------------------------------------

const SUPABASE_URL = "https://mhiqyoklqptuadyxvoxz.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_aqnMfb8PSYnOTb3I8cwXdw_Hgq8hwdJ";

let supabaseClient = null;

if (
  window.supabase &&
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_ANON_KEY.includes("ここに")
) {
  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  );
}

// ------------------------------------------
// 2. 問題データ
// ------------------------------------------

const questions = [
  { name: "水素", answer: "H2" },
  { name: "酸素", answer: "O2" },
  { name: "窒素", answer: "N2" },
  { name: "塩素", answer: "Cl2" },
  { name: "銀", answer: "Ag" },
  { name: "マグネシウム", answer: "Mg" },
  { name: "銅", answer: "Cu" },
  { name: "炭素", answer: "C" },
  { name: "硫黄", answer: "S" },
  { name: "鉄", answer: "Fe" },
  { name: "水", answer: "H2O" },
  { name: "二酸化炭素", answer: "CO2" },
  { name: "アンモニア", answer: "NH3" },
  { name: "塩化ナトリウム", answer: "NaCl" },
  { name: "酸化銀", answer: "Ag2O" },
  { name: "酸化銅", answer: "CuO" },
  { name: "塩化銅", answer: "CuCl2" },
  { name: "酸化マグネシウム", answer: "MgO" },
  { name: "硫化鉄", answer: "FeS" },
  { name: "硫化銅", answer: "CuS" },
  { name: "硫化水素", answer: "H2S" },
  { name: "炭酸水素ナトリウム", answer: "NaHCO3" },
  { name: "炭酸ナトリウム", answer: "Na2CO3" }
];

// ------------------------------------------
// 3. 原子キーボード
// アルファベット順
// ------------------------------------------

const atoms = [
  "Al", "Au", "Ba", "C", "Ca", "Cl",
  "Cu", "Fe", "H", "He", "K", "Mg",
  "N", "Na", "O", "S", "Zn", "Ag"
];

// 記号の辞書順にする場合は以下の配列を使用
// 現在は元素記号のアルファベット順（大文字小文字を無視）

atoms.sort((a, b) =>
  a.toLowerCase().localeCompare(b.toLowerCase())
);

const subscriptMap = {
  "0": "₀", "1": "₁", "2": "₂",
  "3": "₃", "4": "₄", "5": "₅",
  "6": "₆", "7": "₇", "8": "₈",
  "9": "₉"
};

// ------------------------------------------
// 4. 状態管理
// ------------------------------------------

let quizQuestions = [];
let currentIndex = 0;
let currentFormula = [];
let results = [];

let quizMode = "test";
let answered = false;

let startTime = 0;
let elapsedMilliseconds = 0;
let penaltySeconds = 0;
let timerInterval = null;
let timerRunning = false;

const REVIEW_STORAGE_KEY = "chemistryQuizReview";
const NICKNAME_STORAGE_KEY = "chemistryQuizNickname";

let reviewQuestions = [];
let currentNickname = "";

// ------------------------------------------
// 5. HTML要素
// ------------------------------------------

const homeScreen = document.getElementById("homeScreen");
const quizScreen = document.getElementById("quizScreen");
const resultScreen = document.getElementById("resultScreen");

const questionName = document.getElementById("questionName");
const answerDisplay = document.getElementById("answerDisplay");
const feedback = document.getElementById("feedback");

const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");

const atomKeyboard = document.getElementById("atomKeyboard");
const numberKeyboard = document.getElementById("numberKeyboard");

// ------------------------------------------
// 6. ニックネーム
// ------------------------------------------

function loadNickname() {
  currentNickname =
    localStorage.getItem(NICKNAME_STORAGE_KEY) || "";

  document.getElementById("nicknameInput").value =
    currentNickname;
}

function saveNickname() {
  const input = document.getElementById("nicknameInput");
  const message = document.getElementById("nicknameMessage");

  const nickname = input.value.trim();

  if (!nickname) {
    message.textContent = "ニックネームを入力してください。";
    message.className = "error";
    return false;
  }

  if (nickname.length > 20) {
    message.textContent = "20文字以内で入力してください。";
    message.className = "error";
    return false;
  }

  if (/[\u0000-\u001F\u007F]/.test(nickname)) {
    message.textContent = "使用できない文字が含まれています。";
    message.className = "error";
    return false;
  }

  currentNickname = nickname;

  localStorage.setItem(
    NICKNAME_STORAGE_KEY,
    nickname
  );

  message.textContent = "ニックネームを保存しました。";
  message.className = "success";

  return true;
}

// ------------------------------------------
// 7. 復習問題の保存
// ------------------------------------------

function loadReviewQuestions() {
  try {
    const saved = localStorage.getItem(REVIEW_STORAGE_KEY);

    if (!saved) return [];

    const parsed = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(item =>
      questions.some(q =>
        q.name === item.name &&
        q.answer === item.answer
      )
    );
  } catch (error) {
    console.error(error);
    return [];
  }
}

function saveReviewQuestions(list) {
  localStorage.setItem(
    REVIEW_STORAGE_KEY,
    JSON.stringify(list)
  );

  updateReviewCount();
}

function updateReviewCount() {
  const count = loadReviewQuestions().length;

  document.getElementById("reviewCount").textContent =
    `${count}問`;

  document.getElementById("startReviewButton").disabled =
    count === 0;
}

// ------------------------------------------
// 8. シャッフル
// ------------------------------------------

function shuffle(array) {
  const shuffled = [...array];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [shuffled[i], shuffled[j]] =
      [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

// ------------------------------------------
// 9. 時間計測
// ------------------------------------------

function formatTime(milliseconds) {
  const totalSeconds = Math.floor(milliseconds / 1000);

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  const hours = Math.floor(minutes / 60);
  const displayMinutes = minutes % 60;

  if (hours > 0) {
    return [
      String(hours).padStart(2, "0"),
      String(displayMinutes).padStart(2, "0"),
      String(seconds).padStart(2, "0")
    ].join(":");
  }

  return [
    String(minutes).padStart(2, "0"),
    String(seconds).padStart(2, "0")
  ].join(":");
}

function getElapsedTime() {
  return timerRunning
    ? elapsedMilliseconds + Date.now() - startTime
    : elapsedMilliseconds;
}

function updateTimerDisplay() {
  const elapsed = getElapsedTime();
  const penalty = penaltySeconds * 1000;
  const total = elapsed + penalty;

  document.getElementById("elapsedTime").textContent =
    formatTime(elapsed);

  document.getElementById("penaltyTime").textContent =
    "+" + formatTime(penalty);

  document.getElementById("totalTime").textContent =
    formatTime(total);
}

function startTimer() {
  stopTimer();

  elapsedMilliseconds = 0;
  penaltySeconds = 0;

  startTime = Date.now();
  timerRunning = true;

  updateTimerDisplay();

  timerInterval = setInterval(
    updateTimerDisplay,
    100
  );
}

function stopTimer() {
  if (timerRunning) {
    elapsedMilliseconds += Date.now() - startTime;
  }

  timerRunning = false;

  if (timerInterval !== null) {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  updateTimerDisplay();
}

function addPenalty() {
  penaltySeconds += 20;
  updateTimerDisplay();
}

// ------------------------------------------
// 10. ホーム画面
// ------------------------------------------

function showHome() {
  stopTimer();

  homeScreen.hidden = false;
  quizScreen.hidden = true;
  resultScreen.hidden = true;

  updateReviewCount();
  loadRanking();
}

// ------------------------------------------
// 11. 通常テスト開始
// ------------------------------------------

function startTest() {
  if (!saveNickname()) {
    document.getElementById("nicknameInput").focus();
    return;
  }

  quizMode = "test";

  quizQuestions = shuffle(questions);

  currentIndex = 0;
  currentFormula = [];
  results = [];

  startGame();
}

// ------------------------------------------
// 12. 復習開始
// ------------------------------------------

function startReview() {
  if (!saveNickname()) {
    document.getElementById("nicknameInput").focus();
    return;
  }

  const saved = loadReviewQuestions();

  if (saved.length === 0) {
    alert("復習する問題はありません。");
    updateReviewCount();
    return;
  }

  quizMode = "review";

  reviewQuestions = [...saved];
  quizQuestions = shuffle(saved);

  currentIndex = 0;
  currentFormula = [];
  results = [];

  startGame();
}

// ------------------------------------------
// 13. 共通開始
// ------------------------------------------

function startGame() {
  homeScreen.hidden = true;
  resultScreen.hidden = true;
  quizScreen.hidden = false;

  answered = false;

  document.getElementById("modeLabel").textContent =
    quizMode === "test" ? "TIME ATTACK" : "REVIEW MODE";

  createKeyboards();
  startTimer();
  showQuestion();
}

// ------------------------------------------
// 14. キーボード作成
// ------------------------------------------

function createKeyboards() {
  atomKeyboard.innerHTML = "";
  numberKeyboard.innerHTML = "";

  atoms.forEach(atom => {
    const button = document.createElement("button");

    button.textContent = atom;
    button.type = "button";

    button.addEventListener("click", () => {
      if (answered) return;

      currentFormula.push({
        symbol: atom,
        count: 1
      });

      updateAnswer();
    });

    atomKeyboard.appendChild(button);
  });

  // 数字は1～5
  for (let i = 1; i <= 5; i++) {
    const button = document.createElement("button");

    button.textContent = i;
    button.type = "button";

    button.addEventListener("click", () => {
      if (answered) return;
      if (currentFormula.length === 0) return;

      currentFormula[currentFormula.length - 1].count = i;

      updateAnswer();
    });

    numberKeyboard.appendChild(button);
  }
}

// ------------------------------------------
// 15. 化学式表示
// ------------------------------------------

function updateAnswer() {
  if (currentFormula.length === 0) {
    answerDisplay.innerHTML =
      '<span class="placeholder">原子ボタンを押して化学式を組み立ててください</span>';

    return;
  }

  const formula = currentFormula.map(item => {
    let result = item.symbol;

    if (item.count > 1) {
      result += String(item.count)
        .split("")
        .map(number => subscriptMap[number])
        .join("");
    }

    return result;
  }).join("");

  answerDisplay.textContent = formula;
}

function getFormulaString(formula) {
  return formula.map(item =>
    item.symbol + (item.count > 1 ? item.count : "")
  ).join("");
}

function formatFormula(formula) {
  return formula.replace(/[0-9]/g, number =>
    subscriptMap[number]
  );
}

// ------------------------------------------
// 16. 問題表示
// ------------------------------------------

function showQuestion() {
  const question = quizQuestions[currentIndex];

  currentFormula = [];
  answered = false;

  questionName.textContent = question.name;

  feedback.textContent = "";
  feedback.className = "feedback";

  updateAnswer();
  updateProgress();

  document.getElementById("submitButton").textContent =
    "✓ 解答する";
}

// ------------------------------------------
// 17. 進捗
// ------------------------------------------

function updateProgress() {
  const total = quizQuestions.length;

  progressText.textContent =
    `${currentIndex + 1} / ${total} 問`;

  progressBar.style.width =
    `${results.length / total * 100}%`;
}

// ------------------------------------------
// 18. 復習リスト更新
// ------------------------------------------

function updateReviewAfterAnswer(question, correct) {
  if (quizMode !== "review") return;

  let remaining = loadReviewQuestions();

  if (correct) {
    remaining = remaining.filter(item =>
      item.name !== question.name
    );
  } else if (!remaining.some(item =>
    item.name === question.name
  )) {
    remaining.push(question);
  }

  saveReviewQuestions(remaining);
}

// ------------------------------------------
// 19. 正誤判定
// ------------------------------------------

function checkAnswer() {
  if (answered) {
    nextQuestion();
    return;
  }

  if (currentFormula.length === 0) {
    feedback.textContent = "化学式を入力してください。";
    feedback.className = "feedback wrong";
    return;
  }

  const question = quizQuestions[currentIndex];
  const userAnswer = getFormulaString(currentFormula);
  const correct = userAnswer === question.answer;

  results[currentIndex] = {
    name: question.name,
    userAnswer,
    correctAnswer: question.answer,
    correct,
    skipped: false
  };

  answered = true;

  if (correct) {
    feedback.textContent = "正解です！";
    feedback.className = "feedback correct";
  } else {
    addPenalty();

    feedback.textContent =
      `不正解！ 正解は ${formatFormula(question.answer)} です。+20秒`;

    feedback.className = "feedback wrong";
  }

  updateReviewAfterAnswer(question, correct);
  updateProgress();

  document.getElementById("submitButton").textContent =
    "次の問題へ →";
}

// ------------------------------------------
// 20. スキップ
// ------------------------------------------

function skipQuestion() {
  if (answered) return;

  const question = quizQuestions[currentIndex];

  results[currentIndex] = {
    name: question.name,
    userAnswer: "スキップ",
    correctAnswer: question.answer,
    correct: false,
    skipped: true
  };

  addPenalty();

  feedback.textContent =
    `スキップしました。正解は ${formatFormula(question.answer)} です。+20秒`;

  feedback.className = "feedback wrong";

  answered = true;

  updateReviewAfterAnswer(question, false);
  updateProgress();

  document.getElementById("submitButton").textContent =
    "次の問題へ →";
}

// ------------------------------------------
// 21. 次の問題
// ------------------------------------------

function nextQuestion() {
  currentIndex++;

  if (currentIndex >= quizQuestions.length) {
    showResults();
  } else {
    showQuestion();
  }
}

// ------------------------------------------
// 22. 削除操作
// ------------------------------------------

function backspace() {
  if (answered || currentFormula.length === 0) return;

  currentFormula.pop();
  updateAnswer();
}

function clearFormula() {
  if (answered) return;

  currentFormula = [];
  updateAnswer();
}

// ------------------------------------------
// 23. Supabaseに記録を保存
// ------------------------------------------

async function saveRankingRecord(record) {
  if (!supabaseClient) {
    throw new Error("Supabaseの設定が完了していません。");
  }

  const { error } = await supabaseClient
    .from("chemistry_ranking")
    .insert({
      nickname: currentNickname,
      correct_count: record.correctCount,
      total_questions: 23,
      elapsed_ms: record.elapsed,
      penalty_seconds: record.penalty,
      total_ms: record.total
    });

  if (error) {
    throw error;
  }
}

// ------------------------------------------
// 24. 結果画面
// ------------------------------------------

async function showResults() {
  stopTimer();

  quizScreen.hidden = true;
  resultScreen.hidden = false;

  const total = quizQuestions.length;

  const correctCount =
    results.filter(result => result.correct).length;

  const accuracy =
    Math.round(correctCount / total * 100);

  const elapsed = elapsedMilliseconds;
  const penalty = penaltySeconds;
  const totalMilliseconds = elapsed + penalty * 1000;

  document.getElementById("score").textContent =
    `${correctCount} / ${total}`;

  document.getElementById("accuracy").textContent =
    `${accuracy}%`;

  document.getElementById("finalTime").textContent =
    formatTime(totalMilliseconds);

  document.getElementById("finalElapsed").textContent =
    formatTime(elapsed);

  document.getElementById("finalPenalty").textContent =
    "+" + formatTime(penalty * 1000);

  if (quizMode === "test") {
    const missedQuestions = results
      .filter(result => !result.correct)
      .map(result =>
        questions.find(q => q.name === result.name)
      )
      .filter(Boolean);

    saveReviewQuestions(missedQuestions);

    document.getElementById("resultTitle").textContent =
      "テスト終了";

    document.getElementById("resultDescription").textContent =
      `${currentNickname} さん、23問中${correctCount}問正解しました。`;

    // 結果をSupabaseへ送信
    const status = document.getElementById("submissionStatus");

    status.textContent = "ランキングに記録を送信しています...";
    status.className = "submission-status";

    try {
      await saveRankingRecord({
        correctCount,
        elapsed,
        penalty,
        total: totalMilliseconds
      });

      status.textContent =
        "ランキングに記録を保存しました。";

      await loadRanking();

    } catch (error) {
      console.error("ランキング保存エラー:", error);

      status.textContent =
        "ランキングへの保存に失敗しました。Supabaseの設定・接続を確認してください。";

      status.className = "submission-status error";
    }

  } else {
    document.getElementById("resultTitle").textContent =
      "復習終了";

    document.getElementById("resultDescription").textContent =
      `${correctCount} / ${total}問正解でした。`;

    document.getElementById("submissionStatus").textContent =
      "復習結果はランキングには登録されません。";
  }

  document.getElementById("reviewFromResultButton").hidden =
    loadReviewQuestions().length === 0;

  document.getElementById("retryButton").textContent =
    quizMode === "test"
      ? "もう一度テストする"
      : "もう一度復習する";

  displayResults();
}

// ------------------------------------------
// 25. 結果一覧
// ------------------------------------------

function displayResults() {
  const resultList = document.getElementById("resultList");

  resultList.innerHTML = "";

  results.forEach(result => {
    const row = document.createElement("div");
    row.className = "result-row";

    const name = document.createElement("span");
    name.textContent = result.name;

    const status = document.createElement("span");
    status.textContent = result.correct ? "正解" : "不正解";

    status.className =
      result.correct ? "correct-text" : "wrong-text";

    const answer = document.createElement("span");
    answer.className = "result-answer";

    const userText = result.skipped
      ? "スキップ"
      : formatFormula(result.userAnswer);

    answer.textContent = result.correct
      ? formatFormula(result.correctAnswer)
      : `あなたの解答：${userText} ／ 正解：${formatFormula(result.correctAnswer)}`;

    row.append(name, status, answer);
    resultList.appendChild(row);
  });
}

// ------------------------------------------
// 26. ランキング取得
// ------------------------------------------

async function loadRanking() {
  const status = document.getElementById("rankingStatus");
  const body = document.getElementById("rankingBody");

  body.innerHTML = "";

  if (!supabaseClient) {
    status.textContent =
      "SupabaseのURLとキーを設定するとランキングが表示されます。";
    return;
  }

  status.textContent = "ランキングを読み込んでいます...";

  try {
    const { data, error } = await supabaseClient
      .from("chemistry_ranking")
      .select("nickname, correct_count, total_questions, total_ms, created_at")
      .eq("total_questions", 23)
      .order("total_ms", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(100);

    if (error) throw error;

    if (!data || data.length === 0) {
      status.textContent = "まだランキング記録がありません。";
      return;
    }

    status.textContent =
      `全${data.length}件の記録を表示しています。`;

    data.forEach((record, index) => {
      const row = document.createElement("tr");

      const isMe =
        record.nickname === currentNickname &&
        currentNickname !== "";

      if (isMe) row.classList.add("rank-me");

      const rank = document.createElement("td");
      rank.textContent = index + 1;
      rank.className =
        "rank-number" + (index === 0 ? " rank-first" : "");

      const nickname = document.createElement("td");
      nickname.textContent = record.nickname;

      const score = document.createElement("td");
      score.textContent =
        `${record.correct_count} / ${record.total_questions}`;

      const time = document.createElement("td");
      time.textContent = formatTime(Number(record.total_ms));
      time.className = "rank-time";

      const date = document.createElement("td");

      const dateValue = new Date(record.created_at);

      date.textContent = dateValue.toLocaleDateString("ja-JP");

      row.append(rank, nickname, score, time, date);
      body.appendChild(row);
    });

  } catch (error) {
  console.error("ランキング取得エラー:", error);

  status.textContent =
    "エラー：" + error.message +
    " / コード：" + (error.code || "不明");
}
}

// ------------------------------------------
// 27. ボタンイベント
// ------------------------------------------

document.getElementById("saveNicknameButton")
  .addEventListener("click", saveNickname);

document.getElementById("nicknameInput")
  .addEventListener("keydown", event => {
    if (event.key === "Enter") saveNickname();
  });

document.getElementById("startTestButton")
  .addEventListener("click", startTest);

document.getElementById("startReviewButton")
  .addEventListener("click", startReview);

document.getElementById("submitButton")
  .addEventListener("click", checkAnswer);

document.getElementById("skipButton")
  .addEventListener("click", skipQuestion);

document.getElementById("backspaceButton")
  .addEventListener("click", backspace);

document.getElementById("clearButton")
  .addEventListener("click", clearFormula);

document.getElementById("homeButton")
  .addEventListener("click", showHome);

document.getElementById("backHomeButton")
  .addEventListener("click", showHome);

document.getElementById("retryButton")
  .addEventListener("click", () => {
    if (quizMode === "test") {
      startTest();
    } else {
      startReview();
    }
  });

document.getElementById("reviewFromResultButton")
  .addEventListener("click", startReview);

document.getElementById("refreshRankingButton")
  .addEventListener("click", loadRanking);

// ------------------------------------------
// 28. 初期化
// ------------------------------------------

loadNickname();
updateReviewCount();
showHome();
