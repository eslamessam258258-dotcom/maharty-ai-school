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
  GraduationCap,
  Sparkles,
  ArrowLeft
} from "lucide-react";
import { supabase, supabaseReady } from "./supabase";
import { translateText } from "./ai-translate";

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

const TEACHER_STATES = {
  idle: "مستعدة لك",
  listening: "بسمعك...",
  thinking: "بفكر في ردك...",
  speaking: "بتكلم..."
};

const TEACHER_IMG = "/teacher.jpg";

export default function App() {
  const [started, setStarted] = useState(false);
  const [activeTab, setActiveTab] = useState("home");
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
  const [teacherState, setTeacherState] = useState("idle");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [currentLesson, setCurrentLesson] = useState(null);
  const [lessonLoading, setLessonLoading] = useState(false);
  const [courses] = useState([]);
  const [myPaths, setMyPaths] = useState([]);

  const [translationInput, setTranslationInput] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [translationOutput, setTranslationOutput] = useState("");
  const [translationLoading, setTranslationLoading] = useState(false);

  const chatEndRef = useRef(null);
  const speakTimer = useRef(null);

  useEffect(() => {
    if (!supabaseReady || !supabase) return;
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, chatLoading]);

  useEffect(() => () => clearTimeout(speakTimer.current), []);

  const userName =
    session?.user?.user_metadata?.full_name || session?.user?.email?.split("@")[0] || "";

  function authHeaders() {
    const h = { "Content-Type": "application/json" };
    if (session?.access_token) h["Authorization"] = `Bearer ${session.access_token}`;
    return h;
  }

  async function handleAuth(e) {
    e.preventDefault();
    if (!supabase) {
      setErrorMsg("Supabase غير مربوط بعد. أضف المفاتيح في ملف .env ثم أعد تشغيل الموقع.");
      return;
    }
    setBusy(true);
    setErrorMsg("");
    const fd = new FormData(e.currentTarget);
    const email = fd.get("email");
    const password = fd.get("password");
    const fullName = fd.get("full_name");
    try {
      if (authMode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } }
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

  async function handleLogout() {
    if (supabase) await supabase.auth.signOut();
  }

  function toggleMic() {
    // الآن شكل فقط. التسجيل الحقيقي يتوصل في خطوة الصوت.
    setTeacherState((s) => (s === "listening" ? "idle" : "listening"));
  }

  async function sendChatMessage(e) {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;

    const text = chatInput.trim();
    setChatInput("");
    const newMsgs = [...messages, { role: "user", content: text }];
    setMessages(newMsgs);
    setChatLoading(true);
    setTeacherState("thinking");
    setErrorMsg("");

    try {
      const res = await fetch("/api/teacher-chat", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ skillId, languageCode, level, messages: newMsgs })
      });
      const raw = await res.text();
      let data = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        data = {};
      }
      if (!res.ok || !data.reply) {
        throw new Error(data.error || "السيرفر لا يرد بعد. نوصّله في الخطوة القادمة.");
      }

      setMessages([...newMsgs, { role: "assistant", content: data.reply }]);
      setTeacherState("speaking");
      clearTimeout(speakTimer.current);
      speakTimer.current = setTimeout(
        () => setTeacherState("idle"),
        Math.min(9000, 1500 + data.reply.length * 45)
      );
    } catch (err) {
      setErrorMsg(err.message);
      setTeacherState("idle");
    } finally {
      setChatLoading(false);
    }
  }

  async function generateLesson() {
    setLessonLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/lesson", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ skillId, languageCode, level, goal })
      });
      const raw = await res.text();
      let data = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        data = {};
      }
      if (!res.ok || !data.lesson) {
        throw new Error(data.error || "السيرفر لا يرد بعد. نوصّله في الخطوة القادمة.");
      }
      setCurrentLesson(data.lesson);
      if (data.path) setMyPaths((p) => [data.path, ...p]);
      setSettingsOpen(false);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLessonLoading(false);
    }
  }

  async function doTranslate(e) {
    e.preventDefault();
    if (!translationInput.trim() || translationLoading) return;
    setTranslationLoading(true);
    setErrorMsg("");
    try {
      setTranslationOutput(await translateText(translationInput, selectedLanguage));
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setTranslationLoading(false);
    }
  }

  /* شاشة الترحيب */
  if (!started) {
    return (
      <div className="welcome">
        <div className="welcome-photo">
          <img src={TEACHER_IMG} alt="مدرستك الذكية" />
        </div>
        <h1>مهارتي AI</h1>
        <p>اتكلم مع مدرستك، اسألها، وتعلّم أي مهارة بالصوت.</p>
        <button className="btn btn-primary btn-wide" onClick={() => setStarted(true)}>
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
        <div className="brand">
          <span className="brand-mark"><GraduationCap size={20} /></span>
          <strong>مهارتي AI</strong>
        </div>
        {session ? (
          <button className="btn btn-soft btn-sm" onClick={handleLogout}>
            خروج
          </button>
        ) : (
          <button
            className="btn btn-primary btn-sm"
            onClick={() => { setAuthMode("login"); setAuthOpen(true); }}
          >
            دخول
          </button>
        )}
      </header>

      <main className="main">
        {!supabaseReady && (
          <div className="banner banner-warn">
            حفظ التقدم وتسجيل الدخول يحتاجان ربط Supabase.
          </div>
        )}
        {errorMsg && (
          <div className="banner banner-error">
            <span>{errorMsg}</span>
            <button aria-label="إغلاق" onClick={() => setErrorMsg("")}><X size={16} /></button>
          </div>
        )}

        {/* الرئيسية */}
        {activeTab === "home" && (
          <section className="page">
            <h2 className="greet">أهلاً{userName ? ` ${userName}` : ""}</h2>
            <p className="muted">إيه اللي تحب تتعلمه النهاردة؟</p>

            <button className="hero-card" onClick={() => setActiveTab("teacher")}>
              <img src={TEACHER_IMG} alt="" />
              <div>
                <strong>ابدأ حصة مع مدرستك</strong>
                <span>اتكلم أو اكتب، وهي بترد عليك.</span>
              </div>
            </button>

            <h3 className="section-title">مهاراتك</h3>
            <div className="skill-row">
              {SKILLS.map((s) => (
                <button
                  key={s.id}
                  className="skill-chip"
                  onClick={() => { setSkillId(s.id); setActiveTab("teacher"); }}
                >
                  <span>{s.icon}</span>{s.name}
                </button>
              ))}
            </div>

            <h3 className="section-title">تقدمك</h3>
            <div className="stats">
              <div className="stat"><strong>{myPaths.length}</strong><span>دروس أنشأتها</span></div>
              <div className="stat"><strong>{messages.filter((m) => m.role === "user").length}</strong><span>أسئلة سألتها</span></div>
            </div>
          </section>
        )}

        {/* المدرسة */}
        {activeTab === "teacher" && (
          <section className="page page-teacher">
            <div className="teacher-bar">
              <button className="btn btn-soft btn-sm" onClick={() => setSettingsOpen(!settingsOpen)}>
                {SKILLS.find((s) => s.id === skillId)?.icon} {SKILLS.find((s) => s.id === skillId)?.name} · {level}
              </button>
              {skillId === "language" && (
                <span className="muted small">
                  {LANGUAGES.find((l) => l.code === languageCode)?.flag}{" "}
                  {LANGUAGES.find((l) => l.code === languageCode)?.name}
                </span>
              )}
            </div>

            {settingsOpen && (
              <div className="sheet">
                <label>المهارة</label>
                <div className="skill-row">
                  {SKILLS.map((s) => (
                    <button
                      key={s.id}
                      className={`skill-chip ${skillId === s.id ? "on" : ""}`}
                      onClick={() => setSkillId(s.id)}
                    >
                      <span>{s.icon}</span>{s.name}
                    </button>
                  ))}
                </div>

                {skillId === "language" && (
                  <>
                    <label>اللغة المستهدفة</label>
                    <select value={languageCode} onChange={(e) => setLanguageCode(e.target.value)}>
                      {LANGUAGES.map((l) => (
                        <option value={l.code} key={l.code}>{l.flag} {l.name}</option>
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

                <button
                  className="btn btn-primary btn-wide"
                  onClick={generateLesson}
                  disabled={lessonLoading}
                >
                  {lessonLoading ? <LoaderCircle className="spin" size={18} /> : <><Sparkles size={16} /> أنشئ درساً</>}
                </button>
              </div>
            )}

            <div className="stage" data-state={teacherState}>
              <div className="portrait">
                <span className="halo halo-1" />
                <span className="halo halo-2" />
                <img src={TEACHER_IMG} alt="المدرسة" />
                <span className="think-dots"><i /><i /><i /></span>
              </div>

              <div className="state-label">
                {teacherState === "speaking" && (
                  <span className="bars"><i /><i /><i /><i /><i /></span>
                )}
                {TEACHER_STATES[teacherState]}
              </div>

              <button
                className="mic"
                onClick={toggleMic}
                aria-label="تسجيل صوتك"
                aria-pressed={teacherState === "listening"}
              >
                <Mic size={26} />
              </button>
            </div>

            <div className="chat">
              {messages.length === 0 && (
                <div className="bubble bubble-teacher">
                  أهلاً! أنا مدرستك. اسألني أي سؤال أو قولي أبدأ منين.
                </div>
              )}
              {messages.length === 0 && (
                <div className="quick">
                  <button onClick={() => setChatInput("اشرح لي الأساسيات ببساطة")}>اشرح لي الأساسيات</button>
                  <button onClick={() => setChatInput("أعطني تمريناً سريعاً")}>أعطني تمريناً</button>
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`bubble ${m.role === "user" ? "bubble-user" : "bubble-teacher"}`}>
                  {m.content}
                </div>
              ))}
              {chatLoading && (
                <div className="bubble bubble-teacher bubble-typing"><i /><i /><i /></div>
              )}
              <div ref={chatEndRef} />
            </div>

            <form className="composer" onSubmit={sendChatMessage}>
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="اكتب سؤالك هنا..."
              />
              <button className="btn btn-primary btn-icon" disabled={chatLoading} aria-label="إرسال">
                <Send size={18} />
              </button>
            </form>

            <div className="demo">
              <span>تجربة الحركات:</span>
              {Object.keys(TEACHER_STATES).map((k) => (
                <button
                  key={k}
                  className={teacherState === k ? "on" : ""}
                  onClick={() => setTeacherState(k)}
                >
                  {k}
                </button>
              ))}
            </div>

            {currentLesson && (
              <article className="lesson">
                <h2>{currentLesson.title}</h2>
                <p className="muted">{currentLesson.description}</p>
                {currentLesson.objectives?.length > 0 && (
                  <>
                    <h4>الأهداف</h4>
                    <ul>{currentLesson.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul>
                  </>
                )}
                <h4>الشرح</h4>
                <p className="pre">{currentLesson.content}</p>
                {currentLesson.vocabulary?.length > 0 && (
                  <>
                    <h4>المفردات الأساسية</h4>
                    <div className="vocab">
                      {currentLesson.vocabulary.map((v, i) => (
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
        {activeTab === "courses" && (
          <section className="page">
            <h2 className="greet">الكورسات</h2>
            <p className="muted">كورسات منظمة في مختلف المهارات.</p>
            {courses.length === 0 ? (
              <div className="empty">لا توجد كورسات منشورة بعد.</div>
            ) : (
              <div className="list">
                {courses.map((c) => (
                  <div key={c.id} className="card">
                    <h3>{c.title}</h3>
                    <p className="muted">{c.description}</p>
                    <small>المستوى: {c.level}</small>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* المترجم */}
        {activeTab === "translate" && (
          <section className="page">
            <h2 className="greet">المترجم</h2>
            <p className="muted">اكتب النص واختر اللغة.</p>
            <form className="card" onSubmit={doTranslate}>
              <label>النص</label>
              <textarea
                rows={4}
                value={translationInput}
                onChange={(e) => setTranslationInput(e.target.value)}
                placeholder="اكتب هنا..."
              />
              <label>إلى اللغة</label>
              <select value={selectedLanguage} onChange={(e) => setSelectedLanguage(e.target.value)}>
                {LANGUAGES.map((l) => (
                  <option value={l.code} key={l.code}>{l.flag} {l.name}</option>
                ))}
              </select>
              <button className="btn btn-primary btn-wide" disabled={translationLoading}>
                {translationLoading ? <LoaderCircle className="spin" size={18} /> : "ترجم"}
              </button>
            </form>
            {translationOutput && (
              <div className="card result">
                <small className="muted">الترجمة</small>
                <p className="pre">{translationOutput}</p>
              </div>
            )}
          </section>
        )}

        {/* تقدمي */}
        {activeTab === "progress" && (
          <section className="page">
            <h2 className="greet">تقدمي</h2>
            <p className="muted">دروسك ومساراتك السابقة.</p>
            {myPaths.length === 0 ? (
              <div className="empty">لسه ما أنشأتش دروس. ابدأ من صفحة المدرسة.</div>
            ) : (
              <div className="list">
                {myPaths.map((p, i) => (
                  <div key={p.id || i} className="card row">
                    <div>
                      <h3>{p.skill_name}</h3>
                      <small className="muted">{p.level} · {p.goal}</small>
                    </div>
                    <small className="muted">
                      {p.created_at ? new Date(p.created_at).toLocaleDateString("ar") : ""}
                    </small>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <nav className="bottom-nav" aria-label="التنقل">
        {NAV.map(({ id, label, Icon }) => (
          <button
            key={id}
            className={activeTab === id ? "on" : ""}
            onClick={() => setActiveTab(id)}
          >
            <Icon size={21} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {authOpen && (
        <div className="backdrop" onClick={() => setAuthOpen(false)}>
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
              <button className="btn btn-primary btn-wide" disabled={busy}>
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
