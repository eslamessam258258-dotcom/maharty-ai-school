export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { text, targetLang } = req.body || {};
  if (!text) return res.status(400).json({ error: "النص مطلوب" });
  // مؤقتا بيرجع النص زي ما هو لحد ما نربط Gemini
  return res.status(200).json({ translation: `[${targetLang}] ${text}` });
}
