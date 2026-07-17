import pg from 'pg';
import crypto from 'crypto';

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

// Encryption functions
const ALGORITHM = 'aes-256-gcm';
const ENCRYPTION_KEY = Buffer.from(process.env.ENCRYPTION_KEY, 'utf-8');

export function encrypt(text) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  
  return JSON.stringify({
    iv: iv.toString('hex'),
    data: encrypted.toString('hex'),
    authTag: authTag.toString('hex')
  });
}

export function decrypt(encryptedData) {
  const parsed = JSON.parse(encryptedData);
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    ENCRYPTION_KEY,
    Buffer.from(parsed.iv, 'hex')
  );
  decipher.setAuthTag(Buffer.from(parsed.authTag, 'hex'));
  
  return decipher.update(parsed.data, 'hex', 'utf8') + decipher.final('utf8');
}

// Database functions
export async function createOrUpdateUser(userData) {
  const { provider, providerId, email, name, accessToken, refreshToken } = userData;
  
  const encryptedAccessToken = encrypt(accessToken);
  const encryptedRefreshToken = refreshToken ? encrypt(refreshToken) : null;
  
  const result = await pool.query(
    `INSERT INTO users (provider, provider_id, email, name, access_token, refresh_token, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW())
     ON CONFLICT (provider, provider_id) 
     DO UPDATE SET 
       access_token = $5,
       refresh_token = $6,
       updated_at = NOW()
     RETURNING id, provider, email, name, created_at`,
    [provider, providerId, email, name, encryptedAccessToken, encryptedRefreshToken]
  );
  
  return result.rows[0];
}

export async function getUserById(id) {
  const result = await pool.query(
    'SELECT id, provider, email, name FROM users WHERE id = $1',
    [id]
  );
  return result.rows[0];
}

export async function getUserTokens(userId) {
  const result = await pool.query(
    'SELECT access_token, refresh_token FROM users WHERE id = $1',
    [userId]
  );
  
  if (result.rows.length === 0) return null;
  
  return {
    accessToken: decrypt(result.rows[0].access_token),
    refreshToken: result.rows[0].refresh_token ? decrypt(result.rows[0].refresh_token) : null
  };
}

export async function updateUserTokens(userId, accessToken, refreshToken) {
  const encryptedAccessToken = encrypt(accessToken);
  const encryptedRefreshToken = refreshToken ? encrypt(refreshToken) : null;
  
  await pool.query(
    'UPDATE users SET access_token = $1, refresh_token = $2, updated_at = NOW() WHERE id = $3',
    [encryptedAccessToken, encryptedRefreshToken, userId]
  );
}