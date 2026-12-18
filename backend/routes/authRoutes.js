import express from 'express';
import { login, firstLoginSetup, getMe } from '../controllers/authController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/login', login);
router.post('/first-login-setup', firstLoginSetup);
router.get('/me', authenticateToken, getMe);

export default router;
