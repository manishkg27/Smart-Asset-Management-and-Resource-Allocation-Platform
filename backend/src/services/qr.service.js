'use strict';

const QRCode = require('qrcode');
const env = require('../config/env');

/**
 * Generate a base64-encoded PNG QR code containing JSON payload
 *  { tag, id, url, v:1 }
 */
async function generateQR(assetTag, assetId) {
  const payload = JSON.stringify({
    v: 1,
    tag: assetTag,
    id: String(assetId),
    url: `${env.CLIENT_BASE_URL}/admin/assets/${assetId}`,
  });
  const dataUrl = await QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 1,
    scale: 6,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
  return dataUrl;
}

module.exports = { generateQR };
