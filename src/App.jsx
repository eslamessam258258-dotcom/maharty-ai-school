import React, { useState, useEffect, useRef } from "react";
import {
  Home,
  MessageCircle,
  BookOpen,
  Languages,
  Target,
  Mic,
  Send,
  LoaderCircle,
  X,
  Sparkles,
  ArrowLeft
} from "lucide-react";
import { supabase, supabaseReady } from "./supabase";
import { translateText } from "./ai-translate";
import poseWave from "./teacher-wave.jpg";
import poseThink from "./teacher-think.jpg";
import faceImg from "./teacher-face.jpg";

const LANGUAGES = [
  { code: "en", name: "الإنجليزية", flag: "🇬🇧" },
  { code: "zh", name: "الصينية المبسطة", flag: "🇨🇳" },
  { code: "fr", name: "الفرنسية", flag: "🇫🇷" },
  { code: "de", name: "الألمانية", flag: "🇩🇪" },
  { code: "es", name: "الإسبانية", flag: "🇪🇸" }
];

const SKILLS = [
  { id: "language", name: "اللغات", icon: "🌐" },
  { id: "programming", name: "البرمجة", icon: "💻" },
  { id: "business", name: "الأعمال", icon: "📈" },
  { id: "design", name: "التصميم", icon: "🎨" }
];

const STATE_LABEL = {
  idle: "مستعدة لك",
  listening: "بسمعك...",
  thinking: "بفكر...",
  speaking: "بتكلم..."
};

const POSE_FOR = {
  idle: poseWave,
  listening: poseWave,
  thinking: poseThink,
  speaking: poseWave
};

const DEMO = new URLSearchParams(window.location.search).has("demo");

async function readJson(res) {
  const raw = await res.text();
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function App() {
  const [started, setStarted] = useState(false);
  const [tab, setTab] = useState("home");
  const [session, setSession] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [skillId, setSkillId] = useState("language");
  const [languageCode, setLanguageCode] = useState("en");
  const [level, setLevel] = useState("مبتدئ");
  const [goal, setGoal] = useState("");
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [tState, setTState] = useState("idle");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [lesson, setLesson] = useState(null);
  const [lessonLoading, setLessonLoading] = useState(false);
  const [courses] = useState([]);
  const [paths, setPaths] = useState([]);

  const [trIn, setTrIn] = useState("");
  const [trLang, setTrLang] = useState("en");
  const [trOut, setTrOut] = useState("");
  const [trLoading, setTrLoading] = useState(false);

  const endRef = useRef(null);
  const timer = useRef(null);

  useEffect(() => {
    if (!supabaseReady || !supabase) return;
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, chatLoading]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const headers = () => {
    const h = { "Content-Type": "application/json" };
    if (session?.access_token) h.Authorization = `Bearer ${session.access_token}`;
    return h;
  };

  async function handleAuth(e) {
    e.preventDefault();
    if (!supabase) {
      setErrorMsg("Supabase غير مربوط بعد. أضف المفاتيح في ملف .env.");
      return;
    }
    setBusy(true);
    setErrorMsg("");
    const fd = new FormData(e.currentTarget);
    const email = fd.get("email");
    const password = fd.get("password");
    try {
      if (authMode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fd.get("full_name") } }
        });
        if (error) throw error;
        alert("تم إنشاء الحساب. افتح بريدك وأكّد الحساب.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setAuthOpen(false);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (supabase) await supabase.auth.signOut();
  }

  function toggleMic() {
    setTState((s) => (s === "listening" ? "idle" : "listening"));
  }

  async function sendChat(e) {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;
    const text = chatInput.trim();
    setChatInput("");
    const next = [...messages, { role: "user", content: text }];
    setMessages(next);
    setChatLoading(true);
    setTState("thinking");
    setErrorMsg("");
    try {
      const res = await fetch("/api/teacher-chat", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ skillId, languageCode, level, messages: next })
      });
      const data = await readJson(res);
      if (!res.ok || !data.reply) {
        throw new Error(data.error || "السيرفر لا يرد بعد. نوصّله في الخطوة القادمة.");
      }
      setMessages([...next, { role: "assistant", content: data.reply }]);
      setTState("speaking");
      clearTimeout(timer.current);
      timer.current = setTimeout(
        () => setTState("idle"),
        Math.min(9000, 1500 + data.reply.length * 45)
      );
    } catch (err) {
      setErrorMsg(err.message);
      setTState("idle");
    } finally {
      setChatLoading(false);
    }
  }

  async function makeLesson() {
    setLessonLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/lesson", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ skillId, languageCode, level, goal })
      });
      const data = await readJson(res);
      if (!res.ok || !data.lesson) {
        throw new Error(data.error || "السيرفر لا يرد بعد. نوصّله في الخطوة القادمة.");
      }
      setLesson(data.lesson);
      if (data.path) setPaths((p) => [data.path, ...p]);
      setSettingsOpen(false);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLessonLoading(false);
    }
  }

  async function doTranslate(e) {
    e.preventDefault();
    if (!trIn.trim() || trLoading) return;
    setTrLoading(true);
    setErrorMsg("");
    try {
      setTrOut(await translateText(trIn, trLang));
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setTrLoading(false);
    }
  }

  const skill = SKILLS.find((s) => s.id === skillId);
  const lang = LANGUAGES.find((l) => l.code === languageCode);
  const userName =
    session?.user?.user_metadata?.full_name || session?.user?.email?.split("@")[0] || "";

  /* شاشة الترحيب */
  if (!started) {
    return (
      <div className="welcome">
        <div className="char-card welcome-card">
          <img src={poseWave} alt="مدرستك" />
        </div>
        <h1>مهارتي AI</h1>
        <p>مدرستك الذكية. اتكلم معاها، اسألها، وتعلّم أي مهارة.</p>
        <button className="btn btn-blue btn-wide" onClick={() => setStarted(true)}>
          ابدأ التعلم <ArrowLeft size={18} />
        </button>
      </div>
    );
  }

  const NAV = [
    { id: "home", label: "الرئيسية", Icon: Home },
    { id: "teacher", label: "المدرسة", Icon: MessageCircle },
    { id: "courses", label: "الكورسات", Icon: BookOpen },
    { id: "translate", label: "المترجم", Icon: Languages },
    { id: "progress", label: "تقدمي", Icon: Target }
  ];

  return (
    <div className="app">
      <header className="topbar">
        <strong className="logo">مهارتي AI</strong>
        {session ? (
          <button className="btn btn-light btn-sm" onClick={logout}>
            خروج
          </button>
        ) : (
          <button
            className="btn btn-blue btn-sm"
            onClick={() => { setAuthMode("login"); setAuthOpen(true); }}
          >
            دخول
          </button>
        )}
      </header>

      <main className="main">
        {!supabaseReady && (
          <div className="banner banner-warn">حفظ التقدم وتسجيل الدخول يحتاجان ربط Supabase.</div>
        )}
        {errorMsg && (
          <div className="banner banner-error">
            <span>{errorMsg}</span>
            <button aria-label="إغلاق" onClick={() => setErrorMsg("")}><X size={16} /></button>
          </div>
        )}

        {/* الرئيسية */}
        {tab === "home" && (
          <section className="board">
            <button className="hero" onClick={() => setTab("teacher")}>
              <span className="hero-face"><img src={faceImg} alt="" /></span>
              <span className="hero-text">
                <strong>ابدأ حصة مع مدرستك</strong>
                <small>اتكلم أو اكتب، وهي بترد عليك.</small>
              </span>
            </button>

            <div className="skills-card">
              <h3>مهاراتك</h3>
              <div className="pills">
                {SKILLS.map((s) => (
                  <button
                    key={s.id}
                    className="pill"
                    onClick={() => { setSkillId(s.id); setTab("teacher"); }}
                  >
                    <span>{s.name}</span>
                    <i>{s.icon}</i>
                  </button>
                ))}
              </div>
            </div>

            <div className="lower">
              <div className="char-card home-char">
                <img src={poseWave} alt="مدرستك" />
              </div>
              <div className="stats">
                <div className="stat">
                  <strong>{paths.length}</strong>
                  <span>دروس أنشأتها</span>
                </div>
                <div className="stat">
                  <strong>{messages.filter((m) => m.role === "user").length}</strong>
                  <span>أسئلة سألتها</span>
                </div>
              </div>
            </div>
            {userName && <p className="hello">أهلاً {userName}</p>}
          </section>
        )}

        {/* المدرسة */}
        {tab === "teacher" && (
          <section className="teacher">
            <div className="teacher-top">
              <button className="btn btn-light btn-sm" onClick={() => setSettingsOpen(!settingsOpen)}>
                {skill?.icon} {skill?.name} · {level}
                {skillId === "language" && lang ? ` · ${lang.flag}` : ""}
              </button>
            </div>

            {settingsOpen && (
              <div className="sheet">
                <label>المهارة</label>
                <div className="chips">
                  {SKILLS.map((s) => (
                    <button
                      key={s.id}
                      className={`chip ${skillId === s.id ? "on" : ""}`}
                      onClick={() => setSkillId(s.id)}
                    >
                      {s.icon} {s.name}
                    </button>
                  ))}
                </div>
                {skillId === "language" && (
                  <>
                    <label>اللغة المستهدفة</label>
                    <select value={languageCode} onChange={(e) => setLanguageCode(e.target.value)}>
                      {LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>{l.flag} {l.name}</option>
                      ))}
                    </select>
                  </>
                )}
                <label>المستوى</label>
                <select value={level} onChange={(e) => setLevel(e.target.value)}>
                  <option value="مبتدئ">مبتدئ</option>
                  <option value="متوسط">متوسط</option>
                  <option value="متقدم">متقدم</option>
                </select>
                <label>هدفك (اختياري)</label>
                <input
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="مثال: أتعلم القواعد الأساسية"
                />
                <button className="btn btn-blue btn-wide" onClick={makeLesson} disabled={lessonLoading}>
                  {lessonLoading ? <LoaderCircle className="spin" size={18} /> : <><Sparkles size={16} /> أنشئ درساً</>}
                </button>
              </div>
            )}

            <div className="stage" data-state={tState}>
              <div className="char-card stage-card">
                <span className="state-tag">{STATE_LABEL[tState]}</span>
                <img src={POSE_FOR[tState]} alt="المدرسة" />
              </div>

              <div className="chat">
                {messages.length === 0 && (
                  <>
                    <div className="bubble bubble-t">أهلاً! أنا مدرستك. اسألني أي سؤال.</div>
                    <div className="quick">
                      <button onClick={() => setChatInput("اشرح لي الأساسيات ببساطة")}>اشرح لي الأساسيات</button>
                      <button onClick={() => setChatInput("أعطني تمريناً سريعاً")}>أعطني تمريناً</button>
                    </div>
                  </>
                )}
                {messages.map((m, i) => (
                  <div key={i} className={`bubble ${m.role === "user" ? "bubble-u" : "bubble-t"}`}>
                    {m.content}
                  </div>
                ))}
                {chatLoading && (
                  <div className="bubble bubble-t typing"><i /><i /><i /></div>
                )}
                <div ref={endRef} />
              </div>
            </div>

            <form className="composer" onSubmit={sendChat}>
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="اكتب سؤالك هنا..."
              />
              <button
                type="button"
                className="mic"
                onClick={toggleMic}
                aria-label="تسجيل صوتك"
                aria-pressed={tState === "listening"}
              >
                <Mic size={26} />
              </button>
              <button className="send" disabled={chatLoading} aria-label="إرسال">
                <Send size={22} />
              </button>
            </form>

            {DEMO && (
              <div className="demo">
                {Object.keys(STATE_LABEL).map((k) => (
                  <button key={k} className={tState === k ? "on" : ""} onClick={() => setTState(k)}>
                    {k}
                  </button>
                ))}
              </div>
            )}

            {lesson && (
              <article className="lesson">
                <h2>{lesson.title}</h2>
                <p className="muted">{lesson.description}</p>
                {lesson.objectives?.length > 0 && (
                  <>
                    <h4>الأهداف</h4>
                    <ul>{lesson.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul>
                  </>
                )}
                <h4>الشرح</h4>
                <p className="pre">{lesson.content}</p>
                {lesson.vocabulary?.length > 0 && (
                  <>
                    <h4>المفردات</h4>
                    <div className="vocab">
                      {lesson.vocabulary.map((v, i) => (
                        <div key={i}>
                          <strong>{v.word}</strong>
                          <span>{v.meaning}</span>
                          <small>{v.example}</small>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </article>
            )}
          </section>
        )}

        {/* الكورسات */}
        {tab === "courses" && (
          <section className="page">
            <h2 className="title">الكورسات</h2>
            {courses.length === 0 ? (
              <div className="empty">لا توجد كورسات منشورة بعد.</div>
            ) : (
              courses.map((c) => (
                <div key={c.id} className="card">
                  <h3>{c.title}</h3>
                  <p className="muted">{c.description}</p>
                  <small>المستوى: {c.level}</small>
                </div>
              ))
            )}
          </section>
        )}

        {/* المترجم */}
        {tab === "translate" && (
          <section className="page">
            <h2 className="title">المترجم</h2>
            <form className="card" onSubmit={doTranslate}>
              <label>النص</label>
              <textarea rows={4} value={trIn} onChange={(e) => setTrIn(e.target.value)} placeholder="اكتب هنا..." />
              <label>إلى اللغة</label>
              <select value={trLang} onChange={(e) => setTrLang(e.target.value)}>
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.flag} {l.name}</option>
                ))}
              </select>
              <button className="btn btn-blue btn-wide" disabled={trLoading}>
                {trLoading ? <LoaderCircle className="spin" size={18} /> : "ترجم"}
              </button>
            </form>
            {trOut && (
              <div className="card result">
                <small className="muted">الترجمة</small>
                <p className="pre">{trOut}</p>
              </div>
            )}
          </section>
        )}

        {/* تقدمي */}
        {tab === "progress" && (
          <section className="page">
            <h2 className="title">تقدمي</h2>
            {paths.length === 0 ? (
              <div className="empty">لسه ما أنشأتش دروس. ابدأ من صفحة المدرسة.</div>
            ) : (
              paths.map((p, i) => (
                <div key={p.id || i} className="card row">
                  <div>
                    <h3>{p.skill_name}</h3>
                    <small className="muted">{p.level} · {p.goal}</small>
                  </div>
                  <small className="muted">
                    {p.created_at ? new Date(p.created_at).toLocaleDateString("ar") : ""}
                  </small>
                </div>
              ))
            )}
          </section>
        )}
      </main>

      <nav className="dock" aria-label="التنقل">
        {NAV.map(({ id, label, Icon }) => (
          <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
            <Icon size={22} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {authOpen && (
        <div className="backdrop" onClick={() => setAuthOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" aria-label="إغلاق" onClick={() => setAuthOpen(false)}>
              <X size={18} />
            </button>
            <h2>{authMode === "login" ? "تسجيل الدخول" : "حساب جديد"}</h2>
            <form onSubmit={handleAuth}>
              {authMode === "signup" && (
                <>
                  <label>الاسم</label>
                  <input name="full_name" required />
                </>
              )}
              <label>البريد الإلكتروني</label>
              <input type="email" name="email" placeholder="name@example.com" required />
              <label>كلمة المرور</label>
              <input type="password" name="password" required />
              <button className="btn btn-blue btn-wide" disabled={busy}>
                {busy ? <LoaderCircle className="spin" size={18} /> : authMode === "login" ? "دخول" : "إنشاء حساب"}
              </button>
            </form>
            <p className="switch">
              {authMode === "login" ? "ما عندكش حساب؟" : "عندك حساب؟"}
              <button type="button" onClick={() => setAuthMode(authMode === "login" ? "signup" : "login")}>
                {authMode === "login" ? "أنشئ حساباً" : "سجّل دخولك"}
              </button>
            </p>
          </div>
        </div>
      )}
    </div>
  );
                                       }
