import { getSessionUser } from '../../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Faqat GET so‘rovi qabul qilinadi.' });
  }

  const user = await getSessionUser(req);
  if (!user) {
    return res.status(200).json({ user: null });
  }

  return res.status(200).json({ user });
}
