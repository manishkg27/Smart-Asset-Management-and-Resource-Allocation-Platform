'use strict';

const express = require('express');
const router = express.Router();

const ctrl = require('../../controllers/user.controller');
const validate = require('../../middlewares/validate');
const { verifyJWT, restrictTo } = require('../../middlewares/auth');
const {
  listUsersSchema,
  updateUserSchema,
  changeRoleSchema,
  resetPasswordSchema,
  idParamSchema,
} = require('../../validators/user.validator');

/**
 * @swagger
 * tags:
 *   name: Users
 *   description: User management (admin)
 */

// Self profile — must be before /:id routes
router.get('/me/profile', verifyJWT, ctrl.getMyProfile);

// Admin routes
router.get('/', verifyJWT, restrictTo('admin'), validate(listUsersSchema), ctrl.listUsers);
router.get('/:id', verifyJWT, restrictTo('admin'), validate(idParamSchema), ctrl.getUser);
router.patch('/:id', verifyJWT, restrictTo('admin'), validate(updateUserSchema), ctrl.updateUser);
router.patch('/:id/role', verifyJWT, restrictTo('admin'), validate(changeRoleSchema), ctrl.changeRole);
router.delete('/:id', verifyJWT, restrictTo('admin'), validate(idParamSchema), ctrl.deleteUser);
router.post(
  '/:id/reset-password',
  verifyJWT,
  restrictTo('admin'),
  validate(resetPasswordSchema),
  ctrl.resetPassword,
);

module.exports = router;
