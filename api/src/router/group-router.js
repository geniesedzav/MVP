const express = require('express');
const router = express.Router();
const authRequired = require('../middleware/authRequired');
const groupController = require('../controllers/group-controller');

router.post('/groups', authRequired, groupController.addGroup);
router.get('/teacher/groups', authRequired, groupController.getTeacherGroups);
router.get('/teacher/me', authRequired, groupController.getTeacherByUserId);
module.exports = router;
