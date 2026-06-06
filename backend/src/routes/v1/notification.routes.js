'use strict';

const express = require('express');
const router = express.Router();

const ctrl = require('../../controllers/notification.controller');
const validate = require('../../middlewares/validate');
const { verifyJWT } = require('../../middlewares/auth');
const { listNotificationsSchema, idParamSchema } = require('../../validators/notification.validator');

router.use(verifyJWT);

router.get('/', validate(listNotificationsSchema), ctrl.list);
router.get('/unread-count', ctrl.unreadCount);
router.patch('/read-all', ctrl.markAllRead);
router.patch('/:id/read', validate(idParamSchema), ctrl.markRead);
router.delete('/:id', validate(idParamSchema), ctrl.remove);

module.exports = router;
