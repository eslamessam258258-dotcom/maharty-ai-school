export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { topic, level } = req.body || {};
  if (!topic) return res.status(400).json({ error: "الموضوع مطلوب" });
  return res.status(200).json({
    lesson: `درس تجريبي عن: ${topic}\nالمستوى: ${level || "مبتدئ"}\n\n1- مقدمة\n2- شرح مبسط\n3- أمثلة\n4- تدريب`
  });
}
