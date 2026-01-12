// api/src/router/teacher-router.js

const express = require('express');
const teacherController = require('../controllers/teacher-controller');
const groupController = require('../controllers/group-controller'); // ДОБАВИТЬ
const authRequired = require('../middleware/authRequired');

const router = express.Router();

router.get('/state', authRequired, teacherController.getTeacherState);
router.post('/init', authRequired, teacherController.initTeacher);

// ДОБАВИТЬ ЭТИ ДВА РОУТА:
router.get('/me', authRequired, groupController.getTeacherByUserId);
router.get('/groups', authRequired, groupController.getTeacherGroups);

// Журнал - получение данных
router.get('/:teacherId/subjects', authRequired, teacherController.getTeacherSubjects);
router.get('/:teacherId/groups/:subjectId', authRequired, teacherController.getTeacherGroups);
router.get(
  '/:teacherId/students/:groupId/:subjectId',
  authRequired,
  teacherController.getGroupStudents
);
router.get(
  '/:teacherId/grades/:groupId/:subjectId/:month/:year',
  authRequired,
  teacherController.getGradesForMonth
);

// Журнал - сохранение оценки
router.post('/:teacherId/grades', authRequired, teacherController.saveGrade);

module.exports = router;
