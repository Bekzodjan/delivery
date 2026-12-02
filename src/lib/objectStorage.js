import crypto from 'crypto';

/**
 * Zero-dependency S3-compatible uploader for Neon Object Storage (SigV4 + path-style addressing).
 * Uses AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3, AWS_REGION,
 * and NEON_STORAGE_BUCKET (defaults to "foodly-media").
 */

const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function getSigningKey(secretKey, dateStamp, region, service) {
  const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, 'aws4_request');
}

function encodeS3Path(key) {
  return key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

export function getStorageConfig() {
  const accessKeyId = (process.env.AWS_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.AWS_SECRET_ACCESS_KEY || '').trim();
  const endpoint = (process.env.AWS_ENDPOINT_URL_S3 || '').trim().replace(/\/+$/, '');
  const region = (process.env.AWS_REGION || 'us-east-2').trim();
  const bucket = (process.env.NEON_STORAGE_BUCKET || 'foodly-media').trim();

  if (!accessKeyId || !secretAccessKey || !endpoint) {
    throw new Error('Object Storage sozlanmagan (AWS_* env o‘zgaruvchilari yetishmayapti).');
  }

  return { accessKeyId, secretAccessKey, endpoint, region, bucket };
}

export async function uploadImageToNeonStorage({ buffer, contentType, folder = 'products' }) {
  const normalizedMime = String(contentType || '').toLowerCase().trim();
  const ext = ALLOWED_MIME_TO_EXT[normalizedMime];
  if (!ext) {
    throw new Error('Faqat JPG, PNG, WEBP yoki GIF rasmlar qabul qilinadi.');
  }

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Rasm fayli bo‘sh.');
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Rasm hajmi 5 MB dan oshmasligi kerak.');
  }

  const safeFolder = folder === 'restaurants' ? 'restaurants' : 'products';
  const objectKey = `${safeFolder}/${crypto.randomUUID()}.${ext}`;

  const { accessKeyId, secretAccessKey, endpoint, region, bucket } = getStorageConfig();
  const parsedEndpoint = new URL(endpoint);
  const host = parsedEndpoint.host;

  // Path-style URL required by Neon Object Storage
  const canonicalUri = `/${encodeURIComponent(bucket)}/${encodeS3Path(objectKey)}`;
  const uploadUrl = `${parsedEndpoint.origin}${canonicalUri}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(buffer);
  const cacheControl = 'public, max-age=31536000, immutable';

  const canonicalHeaders =
    `cache-control:${cacheControl}\n` +
    `content-type:${normalizedMime}\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;

  const signedHeaders = 'cache-control;content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'PUT',
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = getSigningKey(secretAccessKey, dateStamp, region, 's3');
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Cache-Control': cacheControl,
      'Content-Type': normalizedMime,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
    body: buffer,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error(`[ObjectStorage] PUT failed (${res.status}):`, errText.slice(0, 300));
    throw new Error('Rasmni bulutli xotiraga yuklashda xatolik yuz berdi.');
  }

  return {
    url: uploadUrl,
    key: objectKey,
    contentType: normalizedMime,
    size: buffer.length,
  };
}
