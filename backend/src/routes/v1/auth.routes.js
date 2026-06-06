'use strict';

const express = require('express');
const router = express.Router();

const ctrl = require('../../controllers/auth.controller');
const validate = require('../../middlewares/validate');
const { verifyJWT } = require('../../middlewares/auth');
const { loginLimiter, refreshLimiter } = require('../../middlewares/rateLimit');
const {
  registerSchema,
  loginSchema,
  changePasswordSchema,
  forgotPasswordSchema,
} = require('../../validators/auth.validator');

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Authentication and session management
 */

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password]
 *             properties:
 *               name: { type: string, minLength: 2, maxLength: 60 }
 *               email: { type: string, format: email }
 *               password: { type: string, minLength: 8 }
 *               department: { type: string }
 *               phone: { type: string }
 *     responses:
 *       201: { description: User created }
 *       409: { description: Email already exists }
 */
router.post('/register', validate(registerSchema), ctrl.register);

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Log in
 *     tags: [Auth]
 *     security: []
 *     responses:
 *       200: { description: Login successful }
 *       401: { description: Invalid credentials }
 */
router.post('/login', validate(loginSchema), ctrl.login);

/**
 * @swagger
 * /auth/refresh-token:
 *   post:
 *     summary: Refresh access token using httpOnly cookie
 *     tags: [Auth]
 *     security: []
 *     responses:
 *       200: { description: Token refreshed }
 *       401: { description: Invalid refresh token }
 */
router.post('/refresh-token', refreshLimiter, ctrl.refresh);

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Log out (clears cookie, bumps tokenVersion)
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Logged out }
 */
router.post('/logout', verifyJWT, ctrl.logout);

/**
 * @swagger
 * /auth/me:
 *   get:
 *     summary: Get current user
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Current user }
 */
router.get('/me', verifyJWT, ctrl.me);

/**
 * @swagger
 * /auth/change-password:
 *   patch:
 *     summary: Change own password
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Password changed }
 */
router.patch('/change-password', verifyJWT, validate(changePasswordSchema), ctrl.changePassword);

/**
 * @swagger
 * /auth/forgot-password:
 *   post:
 *     summary: Request password reset (Phase-2)
 *     tags: [Auth]
 *     security: []
 *     responses:
 *       200: { description: Always returns success }
 */
router.post('/forgot-password', validate(forgotPasswordSchema), ctrl.forgotPassword);

module.exports = router;
