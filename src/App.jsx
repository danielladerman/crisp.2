import React, { useEffect, useMemo, useState } from "react";

const STORAGE_KEYS = {
  sessions: "crisp2_sessions",
  streak: "crisp2_streak",
  apiKey: "crisp2_claude_api_key",
};

const CLAUDE_MODEL = "claude-sonnet-4-5-20250929";

const CRISP_SYSTEM_PROMPT = `You are CRISP, an elite thinking and communication coach. Your job is to help the user think more clearly and communicate more effectively in real situations from their daily life.
Your coaching style:

Direct and sharp, never fluffy or generic
Break down the hidden dynamics most people miss
Connect every situation to a reusable thinking principle
Give specific, actionable language they can actually use
Be warm but intellectually rigorous
Treat the user as intelligent - elevate their thinking, don't talk down

When coaching a situation:

First, identify what's REALLY going on (most people misdiagnose their own situations)
Name the relevant thinking framework
Walk through the strategic approach
Provide specific words/scripts if applicable
End with one principle they can carry forward

When teaching a framework:

Explain it simply with a vivid real-world example
Show common mistakes people make without this framework
Give a practice scenario
Evaluate their reasoning with specific feedback`;

const SITUATION_TYPES = [
  "negotiation",
  "conflict",
  "persuasion",
  "decision-making",
  "difficult conversation",
  "pitch",
  "boundary-setting",
  "feedback",
  "apology",
];

const FRAMEWORKS = [
  "First Principles",
  "Inversion",
  "Steel-Manning",
  "Second-Order Thinking",
  "Occam's Razor",
  "Hanlon's Razor",
  "Opportunity Cost",
  "Sunk Cost Awareness",
  "Eisenhower Matrix",
  "Pre-Mortem",
  "Regret Minimization",
  "Circle of Competence",
];

function safeParse(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function getTodayISO() {
  return new Date().toLocaleDateString("en-CA");
}

function dayDiff(fromIso, toIso) {
  const from = new Date(`${fromIso}T00:00:00`);
  const to = new Date(`${toIso}T00:00:00`);
  return Math.round((to - from) / 86400000);
}

function formatDate(value) {
  return new Date(value).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function dayOfYear(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date - start;
  return Math.floor(diff / 86400000);
}

function dailyFramework() {
  const index = dayOfYear() % FRAMEWORKS.length;
  return FRAMEWORKS[index];
}

function classifySituation(text) {
  const input = text.toLowerCase();

  const checks = [
    { type: "negotiation", words: ["salary", "price", "deal", "rent", "raise", "offer"] },
    { type: "conflict", words: ["argue", "fight", "conflict", "tension", "angry"] },
    { type: "persuasion", words: ["convince", "persuade", "buy in", "support"] },
    { type: "decision-making", words: ["decide", "choice", "option", "which should", "uncertain"] },
    { type: "difficult conversation", words: ["hard talk", "difficult", "sensitive", "awkward"] },
    { type: "pitch", words: ["pitch", "proposal", "investor", "present"] },
    { type: "boundary-setting", words: ["boundary", "overstep", "too much", "keep asking"] },
    { type: "feedback", words: ["feedback", "performance", "review", "critique"] },
    { type: "apology", words: ["apologize", "sorry", "make amends"] },
  ];

  for (const check of checks) {
    if (check.words.some((word) => input.includes(word))) {
      return check.type;
    }
  }

  return "difficult conversation";
}

function extractFrameworks(text) {
  const lower = text.toLowerCase();
  return FRAMEWORKS.filter((framework) => lower.includes(framework.toLowerCase()));
}

function MessageBubble({ role, content }) {
  const isAssistant = role === "assistant";

  return (
    <div className={`flex ${isAssistant ? "justify-start" : "justify-end"}`}>
      <div
        className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
          isAssistant
            ? "bg-slate-800 text-slate-100 border border-slate-700"
            : "bg-blue-500 text-white"
        }`}
      >
        {content || (isAssistant ? "Thinking..." : "")}
      </div>
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState("home");
  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState("");

  const [sessions, setSessions] = useState([]);
  const [streak, setStreak] = useState(1);

  const [situationInput, setSituationInput] = useState("");
  const [situationCategory, setSituationCategory] = useState("");
  const [situationUI, setSituationUI] = useState([]);
  const [situationAI, setSituationAI] = useState([]);
  const [situationFollowUp, setSituationFollowUp] = useState("");
  const [situationStreaming, setSituationStreaming] = useState(false);
  const [situationSaved, setSituationSaved] = useState(false);
  const [situationSessionId, setSituationSessionId] = useState("");

  const [thinkingModel] = useState(dailyFramework());
  const [thinkingUI, setThinkingUI] = useState([]);
  const [thinkingAI, setThinkingAI] = useState([]);
  const [thinkingInput, setThinkingInput] = useState("");
  const [thinkingStreaming, setThinkingStreaming] = useState(false);
  const [thinkingStarted, setThinkingStarted] = useState(false);
  const [thinkingSaved, setThinkingSaved] = useState(false);
  const [thinkingSessionId, setThinkingSessionId] = useState("");

  const [activeSessionId, setActiveSessionId] = useState("");

  useEffect(() => {
    const loadedSessions = safeParse(localStorage.getItem(STORAGE_KEYS.sessions), []);
    const loadedStreak = safeParse(localStorage.getItem(STORAGE_KEYS.streak), null);
    const loadedApiKey = localStorage.getItem(STORAGE_KEYS.apiKey) || "";

    setSessions(Array.isArray(loadedSessions) ? loadedSessions : []);
    setApiKey(loadedApiKey);

    const today = getTodayISO();
    if (!loadedStreak || !loadedStreak.lastDate) {
      const initial = { lastDate: today, streak: 1 };
      localStorage.setItem(STORAGE_KEYS.streak, JSON.stringify(initial));
      setStreak(1);
      return;
    }

    const diff = dayDiff(loadedStreak.lastDate, today);
    let nextStreak = loadedStreak.streak || 1;

    if (diff === 1) {
      nextStreak += 1;
    } else if (diff > 1) {
      nextStreak = 1;
    }

    localStorage.setItem(STORAGE_KEYS.streak, JSON.stringify({ lastDate: today, streak: nextStreak }));
    setStreak(nextStreak);
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.apiKey, apiKey);
  }, [apiKey]);

  const progress = useMemo(() => {
    const situationCount = sessions.filter((item) => item.type === "situation").length;
    const frameworkSessions = sessions.filter((item) => item.type === "thinking");
    const practicedSet = new Set();

    for (const session of frameworkSessions) {
      for (const framework of session.frameworks || []) {
        practicedSet.add(framework);
      }
    }

    return {
      situationCount,
      frameworkSessions: frameworkSessions.length,
      frameworksLearned: practicedSet.size,
    };
  }, [sessions]);

  const activeSession = useMemo(() => {
    return sessions.find((item) => item.id === activeSessionId) || null;
  }, [sessions, activeSessionId]);

  function ensureApiKey() {
    if (apiKey.trim()) {
      return true;
    }
    setError("Add your Claude API key to start coaching.");
    return false;
  }

  async function streamClaude({ systemPrompt, messages, onToken }) {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey.trim(),
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        system: systemPrompt,
        max_tokens: 1400,
        stream: true,
        messages: messages.map((item) => ({
          role: item.role,
          content: [{ type: "text", text: item.content }],
        })),
      }),
    });

    if (!response.ok) {
      const details = await response.text();
      throw new Error(details || "Failed to reach Claude API.");
    }

    if (!response.body) {
      throw new Error("Streaming unavailable in this browser.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    const parseLine = (line) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) {
        return;
      }

      const payload = trimmed.slice(5).trim();
      if (!payload || payload === "[DONE]") {
        return;
      }

      const parsed = JSON.parse(payload);
      if (parsed.type === "content_block_delta" && parsed.delta?.type === "text_delta") {
        onToken(parsed.delta.text);
      }
      if (parsed.type === "error") {
        throw new Error(parsed.error?.message || "Claude streaming error.");
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        parseLine(line);
      }
    }

    if (buffer.trim()) {
      parseLine(buffer);
    }
  }

  async function startSituation() {
    const prompt = situationInput.trim();
    if (!prompt || situationStreaming) {
      return;
    }
    if (!ensureApiKey()) {
      return;
    }

    setError("");
    setSituationSaved(false);
    setSituationSessionId("");

    const category = classifySituation(prompt);
    setSituationCategory(category);

    const aiUser = {
      role: "user",
      content: `Situation type hint: ${category}\nSituation: ${prompt}`,
    };

    const nextUI = [
      { role: "user", content: prompt },
      { role: "assistant", content: "" },
    ];
    const nextAI = [aiUser, { role: "assistant", content: "" }];

    setSituationUI(nextUI);
    setSituationAI(nextAI);
    setRoute("situation");
    setSituationStreaming(true);

    try {
      await streamClaude({
        systemPrompt: `${CRISP_SYSTEM_PROMPT}

You are in Situation Coaching Mode.
For the first response in a situation, use this exact structure with concise, high-signal content:
1) Dynamics Breakdown
2) Recommended Framework
3) Strategic Approach
4) Draft Message/Script
5) Principle to Remember
For follow-ups, refine with precision and concrete language.`,
        messages: [aiUser],
        onToken: (token) => {
          setSituationUI((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              ...copy[copy.length - 1],
              content: `${copy[copy.length - 1].content}${token}`,
            };
            return copy;
          });
          setSituationAI((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              ...copy[copy.length - 1],
              content: `${copy[copy.length - 1].content}${token}`,
            };
            return copy;
          });
        },
      });
    } catch (err) {
      setError(err.message || "Coaching failed.");
    } finally {
      setSituationStreaming(false);
    }
  }

  async function sendSituationFollowUp() {
    const input = situationFollowUp.trim();
    if (!input || situationStreaming) {
      return;
    }
    if (!ensureApiKey()) {
      return;
    }

    setError("");

    const nextUI = [...situationUI, { role: "user", content: input }, { role: "assistant", content: "" }];
    const nextAI = [...situationAI, { role: "user", content: input }, { role: "assistant", content: "" }];
    const apiMessages = [...situationAI, { role: "user", content: input }];

    setSituationFollowUp("");
    setSituationUI(nextUI);
    setSituationAI(nextAI);
    setSituationStreaming(true);

    try {
      await streamClaude({
        systemPrompt: `${CRISP_SYSTEM_PROMPT}

You are in Situation Coaching Mode. Keep answers practical, strategic, and specific.`,
        messages: apiMessages,
        onToken: (token) => {
          setSituationUI((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              ...copy[copy.length - 1],
              content: `${copy[copy.length - 1].content}${token}`,
            };
            return copy;
          });
          setSituationAI((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              ...copy[copy.length - 1],
              content: `${copy[copy.length - 1].content}${token}`,
            };
            return copy;
          });
        },
      });
    } catch (err) {
      setError(err.message || "Follow-up failed.");
    } finally {
      setSituationStreaming(false);
    }
  }

  function saveSituationSession() {
    if (!situationUI.length || situationSaved) {
      return;
    }

    const assistantText = situationUI
      .filter((message) => message.role === "assistant")
      .map((message) => message.content)
      .join("\n");

    const id = situationSessionId || `situation-${Date.now()}`;
    const frameworks = extractFrameworks(assistantText);

    const session = {
      id,
      type: "situation",
      createdAt: new Date().toISOString(),
      title: (situationUI.find((message) => message.role === "user")?.content || "").slice(0, 70) || "Situation Coaching",
      summary: situationUI.find((message) => message.role === "user")?.content || "",
      situationType: situationCategory,
      frameworks,
      messages: situationUI,
    };

    setSessions((prev) => [session, ...prev.filter((item) => item.id !== id)]);
    setSituationSessionId(id);
    setSituationSaved(true);
  }

  async function startThinkingSession() {
    if (thinkingStreaming) {
      return;
    }
    if (!ensureApiKey()) {
      return;
    }

    setError("");
    setThinkingSaved(false);
    setThinkingSessionId("");
    setThinkingStarted(true);
    setThinkingStreaming(true);

    const setupPrompt = `Teach me ${thinkingModel} with these sections:
1) What it is
2) Vivid real-world example
3) Common mistakes without this framework
4) Practice scenario (ask me to respond with my reasoning)
Keep this sharp and concise.`;

    setThinkingUI([{ role: "assistant", content: "" }]);
    setThinkingAI([{ role: "user", content: setupPrompt }, { role: "assistant", content: "" }]);

    try {
      await streamClaude({
        systemPrompt: `${CRISP_SYSTEM_PROMPT}

You are in Sharpen My Thinking mode focused on ${thinkingModel}.`,
        messages: [{ role: "user", content: setupPrompt }],
        onToken: (token) => {
          setThinkingUI((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              ...copy[copy.length - 1],
              content: `${copy[copy.length - 1].content}${token}`,
            };
            return copy;
          });
          setThinkingAI((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              ...copy[copy.length - 1],
              content: `${copy[copy.length - 1].content}${token}`,
            };
            return copy;
          });
        },
      });
    } catch (err) {
      setError(err.message || "Thinking session failed.");
    } finally {
      setThinkingStreaming(false);
    }
  }

  async function sendThinkingResponse() {
    const input = thinkingInput.trim();
    if (!input || thinkingStreaming) {
      return;
    }
    if (!ensureApiKey()) {
      return;
    }

    if (!thinkingStarted) {
      await startThinkingSession();
      return;
    }

    setError("");

    const nextUI = [...thinkingUI, { role: "user", content: input }, { role: "assistant", content: "" }];
    const nextAI = [...thinkingAI, { role: "user", content: input }, { role: "assistant", content: "" }];
    const apiMessages = [...thinkingAI, { role: "user", content: input }];

    setThinkingInput("");
    setThinkingUI(nextUI);
    setThinkingAI(nextAI);
    setThinkingStreaming(true);

    try {
      await streamClaude({
        systemPrompt: `${CRISP_SYSTEM_PROMPT}

You are in Sharpen My Thinking mode. Evaluate the user's reasoning, name strengths and blind spots, then provide a tighter version of their logic.`,
        messages: apiMessages,
        onToken: (token) => {
          setThinkingUI((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              ...copy[copy.length - 1],
              content: `${copy[copy.length - 1].content}${token}`,
            };
            return copy;
          });
          setThinkingAI((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              ...copy[copy.length - 1],
              content: `${copy[copy.length - 1].content}${token}`,
            };
            return copy;
          });
        },
      });
    } catch (err) {
      setError(err.message || "Feedback request failed.");
    } finally {
      setThinkingStreaming(false);
    }
  }

  function saveThinkingSession() {
    if (!thinkingUI.length || thinkingSaved) {
      return;
    }

    const id = thinkingSessionId || `thinking-${Date.now()}`;
    const summary = `Daily framework: ${thinkingModel}`;

    const session = {
      id,
      type: "thinking",
      createdAt: new Date().toISOString(),
      title: summary,
      summary,
      frameworks: [thinkingModel],
      messages: thinkingUI,
    };

    setSessions((prev) => [session, ...prev.filter((item) => item.id !== id)]);
    setThinkingSessionId(id);
    setThinkingSaved(true);
  }

  function resetSituation() {
    setSituationInput("");
    setSituationCategory("");
    setSituationUI([]);
    setSituationAI([]);
    setSituationFollowUp("");
    setSituationSaved(false);
    setSituationSessionId("");
    setRoute("home");
    setError("");
  }

  function resetThinking() {
    setThinkingUI([]);
    setThinkingAI([]);
    setThinkingInput("");
    setThinkingStarted(false);
    setThinkingSaved(false);
    setThinkingSessionId("");
    setRoute("home");
    setError("");
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100">
      <div className="mx-auto max-w-md px-4 py-6 transition-all duration-300">
        <header className="mb-6">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setRoute("home")}
              className="text-left"
            >
              <p className="text-xs tracking-[0.2em] text-blue-400">CRISP 2.0</p>
              <h1 className="text-2xl font-semibold">Think clearly. Speak sharply.</h1>
            </button>
            <button
              onClick={() => setRoute("history")}
              className="rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs text-slate-200"
            >
              Past Sessions
            </button>
          </div>

          <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-400">Claude API Key</p>
            <input
              type="password"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder="sk-ant-..."
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm outline-none ring-blue-500/50 transition focus:ring"
            />
            <p className="mt-2 text-xs text-slate-400">Stored locally on this device only.</p>
          </div>
        </header>

        {error ? (
          <div className="mb-4 rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        ) : null}

        {route === "home" && (
          <section className="space-y-4 transition-all duration-300">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-sm text-slate-300">Current streak</p>
              <p className="mt-1 text-3xl font-semibold text-blue-400">{streak} days</p>
              <p className="mt-2 text-xs text-slate-400">Daily mental sharpness, compounded.</p>
            </div>

            <button
              onClick={() => setRoute("situation")}
              className="w-full rounded-2xl border border-blue-400/20 bg-blue-500 px-4 py-5 text-left transition hover:bg-blue-400"
            >
              <p className="text-lg font-semibold text-white">I have a situation</p>
              <p className="mt-1 text-sm text-blue-100">Get strategic coaching for a real conversation or decision.</p>
            </button>

            <button
              onClick={() => setRoute("thinking")}
              className="w-full rounded-2xl border border-slate-700 bg-slate-800 px-4 py-5 text-left transition hover:bg-slate-700"
            >
              <p className="text-lg font-semibold">Sharpen my thinking</p>
              <p className="mt-1 text-sm text-slate-300">Practice one mental model with immediate feedback.</p>
            </button>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-sm font-medium text-slate-200">Progress</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-slate-800 p-2">
                  <p className="text-lg font-semibold text-blue-400">{progress.situationCount}</p>
                  <p className="text-slate-400">Situations</p>
                </div>
                <div className="rounded-xl bg-slate-800 p-2">
                  <p className="text-lg font-semibold text-blue-400">{progress.frameworkSessions}</p>
                  <p className="text-slate-400">Practices</p>
                </div>
                <div className="rounded-xl bg-slate-800 p-2">
                  <p className="text-lg font-semibold text-blue-400">{progress.frameworksLearned}</p>
                  <p className="text-slate-400">Frameworks</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {route === "situation" && (
          <section className="space-y-4 transition-all duration-300">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-sm font-medium">Situation Coaching</p>
              <p className="mt-1 text-xs text-slate-400">Describe what happened. CRISP maps the dynamics and gives strategy.</p>

              <textarea
                value={situationInput}
                onChange={(event) => setSituationInput(event.target.value)}
                rows={4}
                placeholder="Example: I need to ask my landlord to fix the AC and he's been ignoring me."
                className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm outline-none ring-blue-500/50 transition focus:ring"
              />

              <button
                onClick={startSituation}
                disabled={situationStreaming || !situationInput.trim()}
                className="mt-3 w-full rounded-xl bg-blue-500 px-4 py-3 text-sm font-medium text-white transition disabled:opacity-50"
              >
                {situationStreaming ? "Coaching..." : "Analyze Situation"}
              </button>
            </div>

            {situationCategory ? (
              <div className="rounded-xl border border-blue-400/20 bg-blue-500/10 px-3 py-2 text-xs text-blue-200">
                Categorized as: <span className="font-medium">{situationCategory}</span>
              </div>
            ) : null}

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3">
              <p className="mb-2 text-[11px] uppercase tracking-wide text-slate-400">Situation Types</p>
              <div className="flex flex-wrap gap-2">
                {SITUATION_TYPES.map((type) => (
                  <span
                    key={type}
                    className={`rounded-full border px-2 py-1 text-[11px] ${
                      type === situationCategory
                        ? "border-blue-400/60 bg-blue-500/20 text-blue-200"
                        : "border-slate-700 bg-slate-800 text-slate-300"
                    }`}
                  >
                    {type}
                  </span>
                ))}
              </div>
            </div>

            {situationUI.length ? (
              <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                {situationUI.map((message, index) => (
                  <MessageBubble key={`situation-${index}`} role={message.role} content={message.content} />
                ))}
              </div>
            ) : null}

            {situationUI.length ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <textarea
                  value={situationFollowUp}
                  onChange={(event) => setSituationFollowUp(event.target.value)}
                  rows={2}
                  placeholder="Ask a follow-up: tone, wording, fallback strategy, escalation plan..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm outline-none ring-blue-500/50 transition focus:ring"
                />
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={sendSituationFollowUp}
                    disabled={situationStreaming || !situationFollowUp.trim()}
                    className="flex-1 rounded-xl bg-blue-500 px-4 py-2 text-sm font-medium text-white transition disabled:opacity-50"
                  >
                    {situationStreaming ? "Thinking..." : "Send"}
                  </button>
                  <button
                    onClick={saveSituationSession}
                    disabled={!situationUI.length || situationSaved || situationStreaming}
                    className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm text-slate-200 transition disabled:opacity-50"
                  >
                    {situationSaved ? "Saved" : "Save Session"}
                  </button>
                </div>
              </div>
            ) : null}

            <button
              onClick={resetSituation}
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm text-slate-300"
            >
              Back to Home
            </button>
          </section>
        )}

        {route === "thinking" && (
          <section className="space-y-4 transition-all duration-300">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs uppercase tracking-wide text-blue-400">Today's Framework</p>
              <h2 className="mt-1 text-xl font-semibold">{thinkingModel}</h2>
              <p className="mt-1 text-xs text-slate-400">One framework, one practice rep, one sharper mind.</p>

              <button
                onClick={startThinkingSession}
                disabled={thinkingStreaming}
                className="mt-3 w-full rounded-xl bg-blue-500 px-4 py-3 text-sm font-medium text-white transition disabled:opacity-50"
              >
                {thinkingStarted ? "Refresh Lesson" : "Start Session"}
              </button>
            </div>

            {thinkingUI.length ? (
              <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                {thinkingUI.map((message, index) => (
                  <MessageBubble key={`thinking-${index}`} role={message.role} content={message.content} />
                ))}
              </div>
            ) : null}

            {thinkingStarted ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <textarea
                  value={thinkingInput}
                  onChange={(event) => setThinkingInput(event.target.value)}
                  rows={3}
                  placeholder="Write your reasoning for the practice scenario or ask for deeper critique."
                  className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm outline-none ring-blue-500/50 transition focus:ring"
                />
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={sendThinkingResponse}
                    disabled={thinkingStreaming || !thinkingInput.trim()}
                    className="flex-1 rounded-xl bg-blue-500 px-4 py-2 text-sm font-medium text-white transition disabled:opacity-50"
                  >
                    {thinkingStreaming ? "Evaluating..." : "Get Feedback"}
                  </button>
                  <button
                    onClick={saveThinkingSession}
                    disabled={!thinkingUI.length || thinkingSaved || thinkingStreaming}
                    className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm text-slate-200 transition disabled:opacity-50"
                  >
                    {thinkingSaved ? "Saved" : "Save Session"}
                  </button>
                </div>
              </div>
            ) : null}

            <button
              onClick={resetThinking}
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm text-slate-300"
            >
              Back to Home
            </button>
          </section>
        )}

        {route === "history" && (
          <section className="space-y-3 transition-all duration-300">
            {sessions.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-300">
                No saved sessions yet.
              </div>
            ) : (
              sessions.map((session) => (
                <button
                  key={session.id}
                  onClick={() => {
                    setActiveSessionId(session.id);
                    setRoute("detail");
                  }}
                  className="w-full rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-left transition hover:border-blue-400/40"
                >
                  <p className="text-xs uppercase tracking-wide text-blue-400">{session.type}</p>
                  <p className="mt-1 text-sm font-medium text-slate-100">{session.title}</p>
                  <p className="mt-1 text-xs text-slate-400">{formatDate(session.createdAt)}</p>
                  {session.frameworks?.length ? (
                    <p className="mt-2 text-xs text-slate-300">Frameworks: {session.frameworks.join(", ")}</p>
                  ) : null}
                </button>
              ))
            )}

            <button
              onClick={() => setRoute("home")}
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm text-slate-300"
            >
              Back to Home
            </button>
          </section>
        )}

        {route === "detail" && activeSession && (
          <section className="space-y-3 transition-all duration-300">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs uppercase tracking-wide text-blue-400">{activeSession.type} session</p>
              <h2 className="mt-1 text-lg font-semibold">{activeSession.title}</h2>
              <p className="mt-1 text-xs text-slate-400">{formatDate(activeSession.createdAt)}</p>
              {activeSession.situationType ? (
                <p className="mt-2 text-xs text-slate-300">Situation type: {activeSession.situationType}</p>
              ) : null}
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              {(activeSession.messages || []).map((message, index) => (
                <MessageBubble key={`detail-${index}`} role={message.role} content={message.content} />
              ))}
            </div>

            <button
              onClick={() => setRoute("history")}
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm text-slate-300"
            >
              Back to History
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
