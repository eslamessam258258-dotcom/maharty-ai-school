import React, { useState, useEffect } from "react";
import { 
  BookOpen, 
  Languages, 
  Target, 
  MessageSquare, 
  User, 
  Sparkles, 
  Send, 
  LoaderCircle, 
  X, 
  CheckCircle,
  Menu,
  GraduationCap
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

export default function App() {
  const [activeTab, setActiveTab] = useState("teacher");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [session, setSession] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Teacher & Lesson States
  const [skillId, setSkillId] = useState("language");
  const [languageCode, setLanguageCode] = useState("en");
  const [level, setLevel] = useState("مبتدئ");
  const [goal, setGoal] = useState("");
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  
  // Generated Lesson / Courses
  const [currentLesson, setCurrentLesson] = useState(null);
  const [lessonLoading, setLessonLoading] = useState(false);
  const [courses, setCourses] = useState([]);
  const [myPaths, setMyPaths] = useState([]);

  // Translate States
  const [translationInput, setTranslationInput] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [translationOutput, setTranslationOutput] = useState("");
  const [translationLoading, setTranslationLoading] = useState(false);

  useEffect(() => {
    if (!supabaseReady || !supabase) return;

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleAuth(e) {
    e.preventDefault();
    if (!supabase) {
      setErrorMsg("يرجى إعداد Supabase أولاً.");
      return;
    }

    setBusy(true);
    setErrorMsg("");

    const formData = new FormData(e.currentTarget);
    const email = formData.get("email");
    const password = formData.get("password");
    const fullName = formData.get("full_name");

    try {
      if (authMode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } }
        });
        if (error) throw error;
        alert("تم إنشاء الحساب بنجاح! تحقق من بريدك الإلكتروني لتأكيد الحساب.");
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

  async function sendChatMessage(e) {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;

    const userMsg = chatInput.trim();
    setChatInput("");
    const newMsgs = [...messages, { role: "user", content: userMsg }];
    setMessages(newMsgs);
    setChatLoading(true);

    try {
      const headers = { "Content-Type": "application/json" };
      if (session?.access_token) {
        headers["Authorization"] = `Bearer ${session.access_token}`;
      }

      const res = await fetch("/api/teacher-chat", {
        method: "POST",
        headers,
        body: JSON.stringify({
          skillId,
          languageCode,
          level,
          messages: newMsgs
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "تعذر إرسال الرسالة");

      setMessages([...newMsgs, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setChatLoading(false);
    }
  }

  async function generateLesson() {
    setLessonLoading(true);
    setErrorMsg("");
    try {
      const headers = { "Content-Type": "application/json" };
      if (session?.access_token) {
        headers["Authorization"] = `Bearer ${session.access_token}`;
      }

      const res = await fetch("/api/lesson", {
        method: "POST",
        headers,
        body: JSON.stringify({ skillId, languageCode, level, goal })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "تعذر إنشاء الدرس");

      setCurrentLesson(data.lesson);
      if (data.path) {
        setMyPaths(prev => [data.path, ...prev]);
      }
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
      const result = await translateText(translationInput, selectedLanguage);
      setTranslationOutput(result);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setTranslationLoading(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a href="#" className="brand">
          <div className="brand-mark">
            <GraduationCap size={24} color="#fff" />
          </div>
          <div>
            <strong>مهارتي AI</strong>
            <small>مدرستك الذكية</small>
          </div>
        </a>

        <nav className="desktop-nav">
          <button className={`nav-link ${activeTab === "teacher" ? "active" : ""}`} onClick={() => setActiveTab("teacher")}>
            <MessageSquare size={16} /> المدرس الذكي
          </button>
          <button className={`nav-link ${activeTab === "courses" ? "active" : ""}`} onClick={() => setActiveTab("courses")}>
            <BookOpen size={16} /> الكورسات
          </button>
          <button className={`nav-link ${activeTab === "translate" ? "active" : ""}`} onClick={() => setActiveTab("translate")}>
            <Languages size={16} /> المترجم
          </button>
          <button className={`nav-link ${activeTab === "progress" ? "active" : ""}`} onClick={() => setActiveTab("progress")}>
            <Target size={16} /> تقدمي
          </button>
        </nav>

        <div className="top-actions">
          {session ? (
            <button className="secondary small" onClick={handleLogout}>خروج ({session.user.email?.split("@")[0]})</button>
          ) : (
            <button className="primary small" onClick={() => { setAuthMode("login"); setAuthOpen(true); }}>دخول</button>
          )}
          <button className="icon-button mobile-toggle" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
            <Menu size={20} />
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="mobile-nav">
          <button onClick={() => { setActiveTab("teacher"); setMobileMenuOpen(false); }}><MessageSquare size={16} /> المدرس الذكي</button>
          <button onClick={() => { setActiveTab("courses"); setMobileMenuOpen(false); }}><BookOpen size={16} /> الكورسات</button>
          <button onClick={() => { setActiveTab("translate"); setMobileMenuOpen(false); }}><Languages size={16} /> المترجم</button>
          <button onClick={() => { setActiveTab("progress"); setMobileMenuOpen(false); }}><Target size={16} /> تقدمي</button>
        </div>
      )}

      <main className="main">
        {!supabaseReady && (
          <div className="setup-warning">
            <span>⚠️ تنبيه: لم يتم ربط Supabase بشكل كامل. بعض ميزات حفظ التقدم تتطلب إعداد المفاتيح.</span>
          </div>
        )}

        {errorMsg && (
          <div className="notice">
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg("")}><X size={16} /></button>
          </div>
        )}

        {activeTab === "teacher" && (
          <div className="teacher-layout">
            <aside className="panel teacher-settings">
              <h3>إعدادات الجلسة</h3>
              
              <label>المهارة المطلوبة</label>
              <div className="skill-options">
                {[
                  { id: "language", name: "تعلم اللغات", icon: "🌐" },
                  { id: "programming", name: "البرمجة", icon: "💻" },
                  { id: "business", name: "الأعمال", icon: "📈" },
                  { id: "design", name: "التصميم", icon: "🎨" }
                ].map(s => (
                  <button
                    key={s.id}
                    className={`skill-option ${skillId === s.id ? "chosen" : ""}`}
                    onClick={() => setSkillId(s.id)}
                  >
                    <span>{s.icon}</span> {s.name}
                  </button>
                ))}
              </div>

              {skillId === "language" && (
                <>
                  <label>اللغة المستهدفة</label>
                  <select value={languageCode} onChange={e => setLanguageCode(e.target.value)}>
                    {LANGUAGES.map(l => (
                      <option value={l.code} key={l.code}>{l.flag} {l.name}</option>
                    ))}
                  </select>
                </>
              )}

              <label>المستوى التعليمي</label>
              <select value={level} onChange={e => setLevel(e.target.value)}>
                <option value="مبتدئ">مبتدئ</option>
                <option value="متوسط">متوسط</option>
                <option value="متقدم">متقدم</option>
              </select>

              <label>الهدف أو السؤال (اختياري)</label>
              <input
                value={goal}
                onChange={e => setGoal(e.target.value)}
                placeholder="مثال: أريد تعلم القواعد الأساسية..."
              />

              <button className="primary full" style={{ marginTop: "1rem" }} onClick={generateLesson} disabled={lessonLoading}>
                {lessonLoading ? <LoaderCircle className="spin" /> : <><Sparkles size={16} /> أنشئ درساً تفاعلياً</>}
              </button>
            </aside>

            <section className="panel teacher-chat">
              <div className="teacher-profile">
                <div className="mini-avatar">AI</div>
                <div>
                  <strong>مدرس مهارتي الذكي</strong>
                  <small>متاح لمساعدتك على مدار الساعة</small>
                </div>
                <div className="online-dot">متصل</div>
              </div>

              <div className="chat-messages">
                {messages.length === 0 ? (
                  <div className="chat-welcome">
                    <div className="welcome-icon">👋</div>
                    <h3>أهلاً بك في مدرسك الذكي!</h3>
                    <p>اسألني أي سؤال في المهارة التي اخترتها، أو اطلب مني شرح قاعدة أو تمرين عملي.</p>
                    <div className="suggestions">
                      <button onClick={() => setChatInput("اشرح لي الأساسيات ببساطة")}>اشرح لي الأساسيات</button>
                      <button onClick={() => setChatInput("أعطني تمريناً سريعاً")}>أعطني تمريناً</button>
                    </div>
                  </div>
                ) : (
                  messages.map((m, i) => (
                    <div key={i} className={`message ${m.role}`}>
                      <span>{m.role === "user" ? "أنت" : "المدرس الذكي"}</span>
                      <p>{m.content}</p>
                    </div>
                  ))
                )}
                {chatLoading && (
                  <div className="message assistant">
                    <span>المدرس الذكي</span>
                    <p><LoaderCircle className="spin" size={18} /> جاري الكتابة...</p>
                  </div>
                )}
              </div>

              <form onSubmit={sendChatMessage} className="chat-form">
                <input
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  placeholder="اكتب سؤالك هنا..."
                />
                <button className="primary" disabled={chatLoading}>
                  <Send size={18} />
                </button>
              </form>
            </section>
          </div>
        )}

        {currentLesson && (
          <div className="panel" style={{ marginTop: "2rem" }}>
            <h2>{currentLesson.title}</h2>
            <p style={{ color: "var(--text-muted)", margin: "0.5rem 0 1rem" }}>{currentLesson.description}</p>
            
            <h4>الأهداف:</h4>
            <ul>
              {currentLesson.objectives?.map((obj, i) => (
                <li key={i}>{obj}</li>
              ))}
            </ul>

            <h4 style={{ marginTop: "1rem" }}>الشرح:</h4>
            <p style={{ whiteSpace: "pre-line", marginTop: "0.5rem" }}>{currentLesson.content}</p>

            {currentLesson.vocabulary?.length > 0 && (
              <>
                <h4 style={{ marginTop: "1rem" }}>المصطلحات / المفردات الأساسية:</h4>
                <div className="vocab-grid">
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
          </div>
        )}

        {activeTab === "courses" && (
          <section className="section">
            <div className="section-heading">
              <div className="heading-icon"><BookOpen /></div>
              <div>
                <h2>الكورسات المتاحة</h2>
                <p>استكشف كورسات منظمة في مختلف المهارات.</p>
              </div>
            </div>

            <div className="courses-grid">
              {courses.length === 0 ? (
                <p>لا توجد كورسات منشورة حالياً.</p>
              ) : (
                courses.map(c => (
                  <div key={c.id} className="course-card">
                    <h3>{c.title}</h3>
                    <p>{c.description}</p>
                    <span>المستوى: {c.level}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {activeTab === "translate" && (
          <section className="section">
            <div className="section-heading">
              <div className="heading-icon"><Languages /></div>
              <div>
                <h2>المترجم الذكي</h2>
                <p>ترجم أي نصوص فورياً بدقة واحترافية.</p>
              </div>
            </div>

            <div className="panel translate-panel">
              <form onSubmit={doTranslate}>
                <label>اكتب النص المراد ترجمته</label>
                <textarea
                  rows={4}
                  value={translationInput}
                  onChange={e => setTranslationInput(e.target.value)}
                  placeholder="اكتب هنا..."
                />

                <div className="translate-row">
                  <label>إلى اللغة:</label>
                  <select value={selectedLanguage} onChange={e => setSelectedLanguage(e.target.value)}>
                    {LANGUAGES.map(l => (
                      <option value={l.code} key={l.code}>{l.flag} {l.name}</option>
                    ))}
                  </select>

                  <button className="primary" disabled={translationLoading}>
                    {translationLoading ? <LoaderCircle className="spin" /> : "ترجم الآن"}
                  </button>
                </div>
              </form>

              {translationOutput && (
                <div className="translation-result">
                  <h4>الترجمة:</h4>
                  <p>{translationOutput}</p>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === "progress" && (
          <section className="section">
            <div className="section-heading">
              <div className="heading-icon"><Target /></div>
              <div>
                <h2>تقدمي التعليمي</h2>
                <p>مساراتك ودروسك السابقة.</p>
              </div>
            </div>

            <div className="paths-list">
              {myPaths.length === 0 ? (
                <p>لم تقم بإنشاء أي مسارات أو دروس بعد. ابدأ من قسم المدرس الذكي!</p>
              ) : (
                myPaths.map(p => (
                  <div key={p.id} className="path-card">
                    <div>
                      <h3>{p.skill_name}</h3>
                      <small>المستوى: {p.level} | الهدف: {p.goal}</small>
                    </div>
                    <span>{new Date(p.created_at).toLocaleDateString("ar")}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

      </main>

      {authOpen && (
        <div className="modal-backdrop">
          <div className="modal">
            <button className="close-modal" onClick={() => setAuthOpen(false)}>
              <X size={18} />
            </button>

            <h2>{authMode === "login" ? "تسجيل الدخول" : "حساب جديد"}</h2>

            <form onSubmit={handleAuth}>
              {authMode === "signup" && (
                <>
                  <label>الاسم الكامل</label>
                  <input name="full_name" placeholder="اسمك الكريم" required />
                </>
              )}

              <label>البريد الإلكتروني</label>
              <input type="email" name="email" placeholder="name@example.com" required />

              <label>كلمة المرور</label>
              <input type="password" name="password" placeholder="••••••••" required />

              <button className="primary full" disabled={busy}>
                {busy ? <LoaderCircle className="spin" /> : (authMode === "login" ? "دخول" : "إنشاء حساب")}
              </button>
            </form>

            <p className="auth-switch">
              {authMode === "login" ? "ليس لديك حساب؟" : "لديك حساب بالفعل؟"}
              <button type="button" onClick={() => setAuthMode(authMode === "login" ? "signup" : "login")}>
                {authMode === "login" ? "انشئ حساباً جديداً" : "سجل دخولك"}
              </button>
            </p>
          </div>
        </div>
      )}
    </div>
  );
  }
