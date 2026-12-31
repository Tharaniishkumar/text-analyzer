const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from",
  "had", "has", "have", "he", "her", "hers", "him", "his", "how", "i", "if",
  "in", "into", "is", "it", "its", "just", "me", "more", "my", "no", "not",
  "of", "on", "or", "our", "out", "she", "so", "some", "such", "than", "that",
  "the", "their", "them", "then", "there", "these", "they", "this", "to",
  "too", "up", "us", "was", "we", "were", "what", "when", "where", "which",
  "who", "will", "with", "would", "you", "your"
]);

const MINOR_TITLE_WORDS = new Set([
  "a", "an", "and", "as", "at", "but", "by", "for", "in", "nor", "of", "on",
  "or", "so", "the", "to", "up", "yet"
]);

const SAMPLE_TEXT = `Good writing is clear thinking made visible. When you edit a draft, start by trimming filler words, breaking apart sprawling sentences, and checking whether each paragraph earns its place.

Consistent formatting matters just as much as clarity. Clean spacing, predictable casing, and balanced line lengths help readers scan quickly—whether they are reading an API guide, a project brief, or a quick email update.

Try selecting a sentence or transforming the whole passage with the tools below to inspect how word count, reading ease, and keyword frequency respond in real time.`;

const textInput = document.getElementById("textInput");
const undoBtn = document.getElementById("undoBtn");
const redoBtn = document.getElementById("redoBtn");
const clearBtn = document.getElementById("clearBtn");
const sampleBtn = document.getElementById("sampleBtn");
const copyBtn = document.getElementById("copyBtn");
const downloadBtn = document.getElementById("downloadBtn");
const themeBtn = document.getElementById("themeBtn");
const themeIcon = document.getElementById("themeIcon");
const cursorStatus = document.getElementById("cursorStatus");
const selectionBadge = document.getElementById("selectionBadge");
const toastEl = document.getElementById("toast");

const replaceForm = document.getElementById("replaceForm");
const findInput = document.getElementById("findInput");
const replaceInput = document.getElementById("replaceInput");
const matchCase = document.getElementById("matchCase");
const useRegex = document.getElementById("useRegex");
const replaceFeedback = document.getElementById("replaceFeedback");

const stats = {
  words: document.getElementById("statWords"),
  chars: document.getElementById("statChars"),
  charsNoSpace: document.getElementById("statCharsNoSpace"),
  sentences: document.getElementById("statSentences"),
  paragraphs: document.getElementById("statParagraphs"),
  lines: document.getElementById("statLines"),
  readTime: document.getElementById("statReadTime"),
  speakTime: document.getElementById("statSpeakTime"),
  unique: document.getElementById("statUnique"),
  avgWord: document.getElementById("statAvgWord"),
  avgSentence: document.getElementById("statAvgSentence"),
  longest: document.getElementById("statLongest"),
  readability: document.getElementById("statReadability"),
  keywordList: document.getElementById("keywordList")
};

const history = { undo: [], redo: [], max: 50 };
let toastTimer = null;

function showToast(message) {
  toastEl.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.textContent = "";
  }, 2200);
}

function pushUndoState(value) {
  if (history.undo[history.undo.length - 1] === value) return;
  history.undo.push(value);
  if (history.undo.length > history.max) history.undo.shift();
  history.redo = [];
  updateHistoryButtons();
}

function updateHistoryButtons() {
  undoBtn.disabled = history.undo.length === 0;
  redoBtn.disabled = history.redo.length === 0;
}

function setValueWithHistory(nextValue, notice) {
  if (nextValue === textInput.value) return;
  pushUndoState(textInput.value);
  textInput.value = nextValue;
  analyze();
  if (notice) showToast(notice);
}

function extractWords(text) {
  return text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || [];
}

function countSyllables(word) {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (clean.length <= 3) return clean.length ? 1 : 0;
  const trimmed = clean
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "")
    .replace(/^y/, "");
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
}

function formatDuration(minutes) {
  const totalSeconds = Math.round(minutes * 60);
  if (totalSeconds === 0) return "0 sec";
  if (totalSeconds < 60) return `${totalSeconds} sec`;
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return secs === 0 ? `${mins} min` : `${mins}m ${secs}s`;
}

function readabilityLabel(score) {
  if (score >= 90) return "Very easy";
  if (score >= 80) return "Easy";
  if (score >= 70) return "Fairly easy";
  if (score >= 60) return "Plain English";
  if (score >= 50) return "Fairly difficult";
  if (score >= 30) return "Difficult";
  return "Very complex";
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

function analyze() {
  const text = textInput.value;
  const words = extractWords(text);
  const wordCount = words.length;
  const charCount = text.length;
  const charsNoSpace = text.replace(/\s/g, "").length;
  const lines = text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length;
  const paragraphs = text.trim() === ""
    ? 0
    : text.trim().split(/\n\s*\n/).filter((p) => p.trim().length > 0).length;
  const sentences = text.trim() === ""
    ? 0
    : text
        .split(/(?<=[.!?])\s+|\n+/)
        .map((s) => s.trim())
        .filter((s) => /[\p{L}\p{N}]/u.test(s)).length;

  stats.words.textContent = wordCount.toLocaleString();
  stats.chars.textContent = charCount.toLocaleString();
  stats.charsNoSpace.textContent = charsNoSpace.toLocaleString();
  stats.sentences.textContent = sentences.toLocaleString();
  stats.paragraphs.textContent = paragraphs.toLocaleString();
  stats.lines.textContent = lines.toLocaleString();
  cursorStatus.textContent = `${wordCount.toLocaleString()} words · ${charCount.toLocaleString()} characters`;

  stats.readTime.textContent = formatDuration(wordCount / 200);
  stats.speakTime.textContent = formatDuration(wordCount / 130);

  if (wordCount === 0) {
    stats.unique.textContent = "0";
    stats.avgWord.textContent = "0 chars";
    stats.avgSentence.textContent = "0 words";
    stats.longest.textContent = "—";
    stats.longest.title = "";
    stats.readability.textContent = "—";
    stats.keywordList.innerHTML = '<li class="empty-state">Start typing to see frequent terms.</li>';
    return;
  }

  const lowerWords = words.map((w) => w.toLowerCase());
  const uniqueSet = new Set(lowerWords);
  const totalLetters = words.reduce((sum, w) => sum + w.length, 0);
  const longestWord = words.reduce((best, w) => (w.length > best.length ? w : best), "");

  stats.unique.textContent = uniqueSet.size.toLocaleString();
  stats.avgWord.textContent = `${(totalLetters / wordCount).toFixed(1)} chars`;
  stats.avgSentence.textContent = `${(wordCount / Math.max(sentences, 1)).toFixed(1)} words`;
  stats.longest.textContent = longestWord;
  stats.longest.title = `${longestWord} (${longestWord.length} chars)`;

  const totalSyllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const ease = Math.max(
    0,
    Math.min(100, 206.835 - 1.015 * (wordCount / Math.max(sentences, 1)) - 84.6 * (totalSyllables / wordCount))
  );
  stats.readability.textContent = `${Math.round(ease)} · ${readabilityLabel(ease)}`;

  const counts = new Map();
  for (const w of lowerWords) {
    if (w.length < 3 || STOP_WORDS.has(w)) continue;
    counts.set(w, (counts.get(w) || 0) + 1);
  }

  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8);

  if (top.length === 0) {
    stats.keywordList.innerHTML = '<li class="empty-state">No significant keywords yet.</li>';
    return;
  }

  const maxFreq = top[0][1];
  stats.keywordList.innerHTML = top
    .map(([word, count]) => {
      const pct = ((count / wordCount) * 100).toFixed(1);
      const barWidth = Math.max(6, Math.round((count / maxFreq) * 100));
      return `
        <li class="keyword-item">
          <div class="keyword-top">
            <span class="keyword-word">${escapeHtml(word)}</span>
            <span class="keyword-count">${count}&times; (${pct}%)</span>
          </div>
          <div class="keyword-bar-track">
            <div class="keyword-bar-fill" style="width:${barWidth}%"></div>
          </div>
        </li>`;
    })
    .join("");
}

function updateSelectionBadge() {
  const selected = textInput.selectionEnd - textInput.selectionStart;
  selectionBadge.textContent = selected > 0 ? `${selected.toLocaleString()} selected` : "";
}

function splitIdentifierWords(str) {
  return str
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .match(/[\p{L}\p{N}]+/gu) || [];
}

function wrapText(text, width) {
  return text
    .split("\n")
    .map((line) => {
      if (line.trim().length === 0 || line.length <= width) return line;
      const words = line.split(/\s+/);
      const wrapped = [];
      let current = "";
      for (const word of words) {
        if (!current) {
          current = word;
        } else if (current.length + 1 + word.length <= width) {
          current += " " + word;
        } else {
          wrapped.push(current);
          current = word;
        }
      }
      if (current) wrapped.push(current);
      return wrapped.join("\n");
    })
    .join("\n");
}

const transforms = {
  upper: (t) => t.toUpperCase(),
  lower: (t) => t.toLowerCase(),
  title: (t) => {
    const lower = t.toLowerCase();
    return lower.replace(/([\p{L}\p{N}'’-]+)/gu, (word, _, offset) => {
      const prev = lower.slice(Math.max(0, offset - 3), offset);
      const isStart = offset === 0 || /[.!?\n:]\s*$/.test(prev);
      if (!isStart && MINOR_TITLE_WORDS.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    });
  },
  sentence: (t) =>
    t
      .toLowerCase()
      .replace(/(^\s*[\p{L}]|[.!?]\s+[\p{L}]|\n\s*[\p{L}])/gu, (m) => m.toUpperCase()),
  camel: (t) => {
    const words = splitIdentifierWords(t).map((w) => w.toLowerCase());
    return words
      .map((w, i) => (i === 0 ? w : w.charAt(0).toUpperCase() + w.slice(1)))
      .join("");
  },
  snake: (t) => splitIdentifierWords(t).map((w) => w.toLowerCase()).join("_"),
  kebab: (t) => splitIdentifierWords(t).map((w) => w.toLowerCase()).join("-"),
  toggle: (t) =>
    [...t]
      .map((ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()))
      .join(""),
  trimSpaces: (t) =>
    t
      .split("\n")
      .map((line) => line.trim().replace(/[ \t]+/g, " "))
      .join("\n"),
  removeBlankLines: (t) =>
    t
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0)
      .join("\n"),
  removeLineBreaks: (t) => t.replace(/\s*\r?\n\s*/g, " ").trim(),
  removePunctuation: (t) => t.replace(/[^\p{L}\p{N}\s]/gu, ""),
  removeNumbers: (t) => t.replace(/\d+/g, ""),
  stripHtml: (t) => t.replace(/<[^>]*>/g, ""),
  sortAsc: (t) =>
    t
      .split(/\r?\n/)
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))
      .join("\n"),
  sortDesc: (t) =>
    t
      .split(/\r?\n/)
      .sort((a, b) => b.localeCompare(a, undefined, { sensitivity: "base" }))
      .join("\n"),
  dedupe: (t) => {
    const seen = new Set();
    return t
      .split(/\r?\n/)
      .filter((line) => {
        if (seen.has(line)) return false;
        seen.add(line);
        return true;
      })
      .join("\n");
  },
  reverseLines: (t) => t.split(/\r?\n/).reverse().join("\n"),
  numberLines: (t) =>
    t
      .split(/\r?\n/)
      .map((line, i) => `${i + 1}. ${line}`)
      .join("\n"),
  wrap80: (t) => wrapText(t, 80)
};

function applyTransform(action, label) {
  const fn = transforms[action];
  if (!fn || !textInput.value) return;

  const start = textInput.selectionStart;
  const end = textInput.selectionEnd;

  if (end > start) {
    const before = textInput.value.slice(0, start);
    const selected = textInput.value.slice(start, end);
    const after = textInput.value.slice(end);
    const transformed = fn(selected);
    if (transformed === selected) return;

    pushUndoState(textInput.value);
    textInput.value = before + transformed + after;
    textInput.focus();
    textInput.setSelectionRange(start, start + transformed.length);
    analyze();
    updateSelectionBadge();
    showToast(`Applied ${label} to selection`);
    return;
  }

  setValueWithHistory(fn(textInput.value), `Applied ${label}`);
}

textInput.addEventListener("input", () => {
  analyze();
  replaceFeedback.textContent = "";
});

textInput.addEventListener("select", updateSelectionBadge);
textInput.addEventListener("keyup", updateSelectionBadge);
textInput.addEventListener("mouseup", updateSelectionBadge);

document.querySelectorAll("[data-action]").forEach((btn) => {
  btn.addEventListener("click", () => {
    applyTransform(btn.dataset.action, btn.textContent.trim());
  });
});

undoBtn.addEventListener("click", () => {
  if (history.undo.length === 0) return;
  history.redo.push(textInput.value);
  textInput.value = history.undo.pop();
  updateHistoryButtons();
  analyze();
  showToast("Undid last action");
});

redoBtn.addEventListener("click", () => {
  if (history.redo.length === 0) return;
  history.undo.push(textInput.value);
  textInput.value = history.redo.pop();
  updateHistoryButtons();
  analyze();
  showToast("Redid action");
});

clearBtn.addEventListener("click", () => {
  if (!textInput.value) return;
  setValueWithHistory("", "Cleared editor");
  updateSelectionBadge();
});

sampleBtn.addEventListener("click", () => {
  setValueWithHistory(SAMPLE_TEXT, "Loaded sample text");
});

copyBtn.addEventListener("click", async () => {
  if (!textInput.value) {
    showToast("Nothing to copy");
    return;
  }
  try {
    await navigator.clipboard.writeText(textInput.value);
    showToast("Copied to clipboard");
  } catch {
    textInput.select();
    showToast("Press Ctrl/Cmd+C to copy");
  }
});

downloadBtn.addEventListener("click", () => {
  if (!textInput.value) {
    showToast("Nothing to download");
    return;
  }
  const blob = new Blob([textInput.value], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "formatted-text.txt";
  a.click();
  URL.revokeObjectURL(url);
  showToast("Downloaded formatted-text.txt");
});

replaceForm.addEventListener("submit", (event) => {
  event.preventDefault();
  replaceFeedback.classList.remove("error");

  const query = findInput.value;
  if (!query) {
    replaceFeedback.textContent = "Enter text to find.";
    replaceFeedback.classList.add("error");
    return;
  }

  const flags = matchCase.checked ? "g" : "gi";
  let regex;
  try {
    const pattern = useRegex.checked
      ? query
      : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    regex = new RegExp(pattern, flags);
  } catch (err) {
    replaceFeedback.textContent = `Invalid regex: ${err.message}`;
    replaceFeedback.classList.add("error");
    return;
  }

  const matches = textInput.value.match(regex);
  if (!matches || matches.length === 0) {
    replaceFeedback.textContent = "No matches found.";
    return;
  }

  const next = textInput.value.replace(regex, replaceInput.value);
  setValueWithHistory(next);
  replaceFeedback.textContent = `Replaced ${matches.length} ${matches.length === 1 ? "match" : "matches"}.`;
});

function applyTheme(theme) {
  if (theme === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
    themeIcon.innerHTML = "&#9728;";
  } else {
    document.documentElement.removeAttribute("data-theme");
    themeIcon.innerHTML = "&#9790;";
  }
  localStorage.setItem("text-analyzer-theme", theme);
}

themeBtn.addEventListener("click", () => {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  applyTheme(isDark ? "light" : "dark");
});

const savedTheme = localStorage.getItem("text-analyzer-theme") ||
  (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
applyTheme(savedTheme);
analyze();