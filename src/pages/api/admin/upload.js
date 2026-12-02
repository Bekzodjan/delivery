import { requireAdminOrStaff } from '../../../lib/auth';
import { uploadImageToNeonStorage, MAX_IMAGE_BYTES } from '../../../lib/objectStorage';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '8mb',
    },
  },
};

const DATA_URL_REGEX = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/;

async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Faqat POST so‘rovi qabul qilinadi.' });
  }

  const { dataUrl, folder } = req.body || {};

  if (typeof dataUrl !== 'string' || !dataUrl.trim()) {
    return res.status(400).json({ error: 'Rasm fayli tanlanmagan.' });
  }

  const match = DATA_URL_REGEX.exec(dataUrl.trim());
  if (!match) {
    return res.status(400).json({
      error: 'Noto‘g‘ri rasm formati. Faqat JPG, PNG, WEBP yoki GIF fayllarni yuklang.',
    });
  }

  const [, contentType, base64Data] = match;
  const buffer = Buffer.from(base64Data, 'base64');

  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    return res.status(400).json({ error: 'Rasm hajmi 5 MB dan oshmasligi kerak.' });
  }

  // Only SUPER_ADMIN can upload into restaurants folder
  const safeFolder =
    folder === 'restaurants' && req.user.globalRole === 'SUPER_ADMIN'
      ? 'restaurants'
      : 'products';

  try {
    const uploaded = await uploadImageToNeonStorage({
      buffer,
      contentType,
      folder: safeFolder,
    });

    return res.status(201).json({
      success: true,
      url: uploaded.url,
      key: uploaded.key,
    });
  } catch (err) {
    console.error('[API /api/admin/upload] Error:', err.message);
    return res.status(500).json({ error: err.message || 'Rasmni yuklashda xatolik yuz berdi.' });
  }
}

export default requireAdminOrStaff(handler);
