import { clearSessionCookie } from '../../../lib/auth';

export default function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Faqat POST so‘rovi qabul qilinadi.' });
  }

  clearSessionCookie(res);
  return res.status(200).json({ success: true, message: 'Tizimdan muvaffaqiyatli chiqildi.' });
}
