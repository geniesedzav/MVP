// api/src/router/admin-router.js
const express = require('express');
const router = express.Router();

// Существующие контроллеры
const {
  getTeachersController,
  getTeacherEditData,
  updateTeacherData,
} = require('../controllers/admin-controller');
const {
  getSubjectsController,
  updateSubjectsController,
} = require('../controllers/admin-subjects-controller');

// НОВЫЙ импорт контроллеров групп
const {
  getGroupsController,
  createGroupController,
  deleteGroupController,
  clearGroupsController,
  migrateStudentsController,
  moveStudentController,
  removeStudentController,
} = require('../controllers/admin-groups-controller');

// Существующие маршруты преподавателей
router.get('/:id/teachers', getTeachersController);
router.get('/:adminId/teacher/:teacherId/edit', getTeacherEditData);
router.put('/:adminId/teacher/:teacherId', updateTeacherData);

// Существующие маршруты предметов
router.get('/:adminId/subjects', getSubjectsController);
router.put('/:adminId/subjects', updateSubjectsController);

// НОВЫЕ маршруты групп и студентов
router.get('/:adminId/groups', getGroupsController);
router.post('/:adminId/groups', createGroupController);
router.delete('/:adminId/groups/:groupId', deleteGroupController);
router.post('/:adminId/groups/clear', clearGroupsController);
router.post('/:adminId/groups/migrate', migrateStudentsController);
router.put('/:adminId/students/:studentId/move', moveStudentController);
router.delete('/:adminId/groups/:groupId/students/:studentId', removeStudentController);
module.exports = router;
