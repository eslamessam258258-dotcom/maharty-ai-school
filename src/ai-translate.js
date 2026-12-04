export async function translateText(text, targetLang) {
  try {
    const res = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, targetLang }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "فشل الترجمة");
    return data.translation;
  } catch (e) {
    // fallback بسيط لو الـ API مش شغال
    return `[${targetLang}] ${text}`;
  }
}
