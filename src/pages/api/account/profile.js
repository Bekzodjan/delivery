import { prisma } from '../../../lib/prisma';
import { requireAuth } from '../../../lib/auth';

async function handler(req, res) {
  const userId = req.user.id;

  if (req.method === 'GET') {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          customerProfiles: {
            orderBy: { isDefault: 'desc' },
          },
        },
      });

      const defaultProfile = user.customerProfiles[0] || null;

      // Extract first name and last name
      let firstName = '';
      let lastName = '';
      if (defaultProfile && defaultProfile.fullName) {
        const parts = defaultProfile.fullName.trim().split(' ');
        firstName = parts[0] || '';
        lastName = parts.slice(1).join(' ') || '';
      }

      return res.status(200).json({
        user: {
          id: user.id,
          phone: user.phone,
          email: user.email,
          firstName,
          lastName,
          fullName: defaultProfile ? defaultProfile.fullName : '',
          address: defaultProfile ? defaultProfile.address : null,
          profiles: user.customerProfiles,
        },
      });
    } catch (err) {
      console.error('Error fetching profile:', err);
      return res.status(500).json({ error: 'Profil ma’lumotlarini yuklashda xatolik yuz berdi.' });
    }
  }

  if (req.method === 'PUT') {
    try {
      const { firstName, lastName, phone, email, address } = req.body;

      const fullName = `${firstName || ''} ${lastName || ''}`.trim();
      if (!fullName) {
        return res.status(400).json({ error: 'Ismni kiriting.' });
      }

      // Find user's default profile
      const defaultProfile = await prisma.customerProfile.findFirst({
        where: { userId, isDefault: true },
      });

      if (defaultProfile) {
        await prisma.customerProfile.update({
          where: { id: defaultProfile.id },
          data: {
            fullName,
            contactPhone: phone || defaultProfile.contactPhone,
            address: address !== undefined ? address : defaultProfile.address,
          },
        });
      } else {
        await prisma.customerProfile.create({
          data: {
            userId,
            fullName,
            contactPhone: phone || req.user.phone || '',
            address: address || null,
            isDefault: true,
          },
        });
      }

      // Update email if provided
      if (email !== undefined) {
        await prisma.user.update({
          where: { id: userId },
          data: {
            email: email && email.trim() ? email.trim().toLowerCase() : null,
          },
        });
      }

      return res.status(200).json({ success: true, message: 'Ma’lumotlar muvaffaqiyatli saqlandi.' });
    } catch (err) {
      console.error('Error updating profile:', err);
      return res.status(500).json({ error: 'Profil ma’lumotlarini saqlashda xatolik yuz berdi.' });
    }
  }

  return res.status(405).json({ error: 'Ruxsat etilmagan HTTP metod.' });
}

export default requireAuth(handler);
