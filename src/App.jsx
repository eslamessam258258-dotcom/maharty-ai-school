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
  ArrowLeft,
  Flame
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

// ربط كل حالة بصورتها من التصميم الجديد
const TEACHER_IMAGES = {
  idle: "/teacher-idle.png",
  listening: "/teacher-idle.png",
  thinking: "/teacher-thinking.png",
  speaking: "/teacher-speaking.png"
};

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

  // حالة شاشة الاستريك (تقدر تخليها true عند أول دخول)
  const [streakOpen, setStreakOpen] = useState(false);
  const [streakDays] = useState(3);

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

  if (!started) {
    return (
      <div className="welcome">
        <div className="welcome-photo">
          <img src={TEACHER_IMAGES.speaking} alt="مدرستك الذكية" />
        </div>
        <h1>مهارتي AI</h1>
        <p>اتكلم مع مدرستك، اسألها، وتعلّم أي مهارة بالصوت.</p>
        <button
          className="btn btn-primary btn-wide"
          onClick={() => {
            setStarted(true);
            setStreakOpen(true); // تفتح شاشة الاستريك أول ما يبدأ
          }}
        >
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
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            className="streak-pill"
            onClick={() => setStreakOpen(true)}
            title="أيام الاستمرار"
          >
            <Flame size={16} fill="#f97316" color="#f97316" />
            <span>{streakDays}</span>
          </button>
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
        </div>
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

        {/* الرئيسية - التصميم الجديد Bento Grid */}
        {activeTab === "home" && (
          <section className="page">
            <h2 className="greet">أهلاً{userName ? ` ${userName}` : ""}</h2>
            <p className="muted">إيه اللي تحب تتعلمه النهاردة؟</p>

            <div className="bento-home">
              {/* العمود الأيمن: كارت الشخصية الكامل */}
              <div className="bento-character-card" onClick={() => setActiveTab("teacher")}>
                <img src={TEACHER_IMAGES.speaking} alt="مدرستك" />
              </div>

              {/* العمود الأيسر: الكروت */}
              <div className="bento-left-col">
                <button className="hero-card-new" onClick={() => setActiveTab("teacher")}>
                  <div className="hero-text">
                    <strong>ابدأ حصة مع مدرستك</strong>
                    <span>اتكلم أو اكتب، وهي بترد عليك.</span>
                  </div>
                  <div className="hero-circle" />
                </button>

                <div className="bento-bottom-row">
                  {/* كارت المهارات الأزرق */}
                  <div className="skills-box-blue">
                    <h3 className="skills-box-title">مهاراتك</h3>
                    <div className="skills-grid-2x2">
                      {SKILLS.map((s) => (
                        <button
                          key={s.id}
                          className="skill-pill-white"
                          onClick={() => { setSkillId(s.id); setActiveTab("teacher"); }}
                        >
                          <span>{s.icon}</span>
                          <span>{s.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* عمود الإحصائيات */}
                  <div className="stats-col-new">
                    <div className="stat-box-new">
                      <div className="stat-top">
                        <strong>{myPaths.length}</strong>
                        <small>تقدمك</small>
                      </div>
                      <span>دروس أنشأتها</span>
                    </div>
                    <div className="stat-box-new">
                      <strong>{messages.filter((m) => m.role === "user").length}</strong>
                      <span>أسئلة سألتها</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* المدرسة - التصميم الجديد */}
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

            {/* تقسيمة الشات الجديدة: الشخصية على الشمال والشات على اليمين */}
            <div className="teacher-split-layout" dir="ltr">
              <div className="teacher-card-side" data-state={teacherState}>
                <img src={TEACHER_IMAGES[teacherState]} alt="المدرسة" />
                <div className="state-badge">{TEACHER_STATES[teacherState]}</div>
              </div>

              <div className="chat-side" dir="rtl">
                <div className="chat-messages-area">
                  {messages.length === 0 && (
                    <div className="bubble-new bubble-teacher-new">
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
                    <div
                      key={i}
                      className={`bubble-new ${m.role === "user" ? "bubble-user-new" : "bubble-teacher-new"}`}
                    >
                      {m.content}
                    </div>
                  ))}
                  {chatLoading && (
                    <div className="bubble-new bubble-teacher-new bubble-typing"><i /><i /><i /></div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* شريط الإدخال والمايك */}
                <form className="composer-new" onSubmit={sendChatMessage}>
                  <button
                    type="button"
                    className={`mic-circle-blue ${teacherState === "listening" ? "active" : ""}`}
                    onClick={toggleMic}
                    aria-label="تسجيل صوتك"
                  >
                    <Mic size={22} />
                  </button>
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="اكتب سؤالك..."
                  />
                  <button className="send-square-black" disabled={chatLoading} aria-label="إرسال">
                    <Send size={18} />
                  </button>
                </form>
              </div>
            </div>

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
              <select value={selectedLanguage} onChange={(e) => setSelectedLanguage(e.target.v
