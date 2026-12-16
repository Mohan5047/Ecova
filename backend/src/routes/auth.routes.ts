import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { authLimiter } from '../middleware/rateLimiter';
import { avatarUpload } from '../middleware/upload.middleware';

const router = Router();

router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, authController.login);
router.get('/me', authMiddleware, authController.getMe);
router.patch('/profile', authMiddleware, authController.updateProfile);
router.post('/avatar', authMiddleware, avatarUpload.single('avatar'), authController.uploadAvatar);
router.patch('/preferences', authMiddleware, authController.updatePreferences);
router.patch('/password', authMiddleware, authController.changePassword);
router.get('/activity', authMiddleware, authController.getActivity);
router.delete('/account', authMiddleware, authController.deactivateAccount);

export default router;
