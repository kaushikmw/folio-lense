import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';

const router = Router();

function signToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

// Google Sign-In
router.post('/google', async (req, res) => {
  try {
    const { credential } = req.body;

    if (!credential) {
      console.warn('⚠️ Google Authentication attempt failed: missing credential token in request body');
      return res.status(400).json({
        success: false,
        data: null,
        error: 'Google credential is required.',
      });
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      console.error('❌ GOOGLE_CLIENT_ID is not configured in backend environment variables.');
      return res.status(500).json({
        success: false,
        data: null,
        error: 'Server configuration error: Google Authentication is not configured.',
      });
    }

    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    let ticket;
    try {
      ticket = await client.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
    } catch (verifyErr) {
      console.error('❌ Google Token verification failed:', verifyErr.message, verifyErr.stack);
      return res.status(401).json({
        success: false,
        data: null,
        error: `Google token verification failed: ${verifyErr.message}`,
      });
    }

    const payload = ticket.getPayload();
    const { sub: googleId, email, name, picture } = payload;

    if (!email) {
      console.error('❌ Google token payload did not contain an email address.');
      return res.status(400).json({
        success: false,
        data: null,
        error: 'Google authentication failed: Email address is required.',
      });
    }

    // Check if user exists with this googleId
    let [user] = await db.select().from(users).where(eq(users.googleId, googleId)).limit(1);

    if (!user) {
      console.log(`ℹ️ User not found by googleId (${googleId}). Searching by email (${email})...`);
      // Check if a user with this email as username exists
      [user] = await db.select().from(users).where(eq(users.username, email)).limit(1);

      if (user) {
        console.log(`ℹ️ Found existing user account with email (${email}). Linking Google ID...`);
        // Link Google account to existing user
        const updated = await db.update(users)
          .set({ googleId, avatarUrl: picture, displayName: name || email })
          .where(eq(users.id, user.id))
          .returning();
        user = updated[0] || { ...user, googleId, avatarUrl: picture, displayName: name || email };
      } else {
        console.log(`ℹ️ Creating new user account for email (${email})...`);
        // Create new user
        [user] = await db.insert(users).values({
          username: email,
          displayName: name || email,
          googleId,
          avatarUrl: picture,
        }).returning();
      }
    }

    console.log(`✅ User authenticated successfully: ID ${user.id}, Username ${user.username}`);
    const token = signToken(user);
    return res.json({
      success: true,
      data: {
        token,
        user: { id: user.id, username: user.username, displayName: user.displayName, avatarUrl: user.avatarUrl },
      },
      error: null,
    });
  } catch (err) {
    console.error('❌ Unexpected Google auth route error:', err);
    return res.status(500).json({
      success: false,
      data: null,
      error: 'An unexpected internal error occurred during authentication.',
    });
  }
});

export default router;
