export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { message, history } = req.body || {};
  if (!message) return res.status(400).json({ error: "الرسالة مطلوبة" });
  return res.status(200).json({
    reply: `أنا معلمك الذكي 🤖\nسألت عن: "${message}"\n\nهشرحلك الموضوع ده بطريقة بسيطة خطوة بخطوة...`
  });
}
