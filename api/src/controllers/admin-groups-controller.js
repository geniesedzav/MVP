const {
  getGroupsByCourse,
  createGroup,
  deleteGroup,
  clearGroups,
  migrateStudents,
  moveStudent,
  removeStudentFromGroup,
} = require('../services/adminGroupsService');

async function moveStudentController(req, res, next) {
  try {
    const adminId = Number(req.params.adminId);
    const studentId = Number(req.params.studentId);
    const { toGroupId } = req.body;
    const result = await moveStudent(adminId, studentId, toGroupId);
    res.json({ message: 'Студент перемещён', ...result });
  } catch (err) {
    next(err);
  }
}
async function removeStudentController(req, res, next) {
  try {
    const adminId = Number(req.params.adminId);
    const studentId = Number(req.params.studentId);
    const groupId = Number(req.params.groupId);
    const result = await removeStudentFromGroup(adminId, studentId, groupId);
    res.json({ message: 'Студент удалён из группы', ...result });
  } catch (err) {
    next(err);
  }
}

//получение списка групп
async function getGroupsController(req, res, next) {
  try {
    const adminId = Number(req.params.adminId);
    const data = await getGroupsByCourse(adminId);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function createGroupController(req, res, next) {
  try {
    const adminId = Number(req.params.adminId);
    const group = await createGroup(adminId, req.body);
    res.status(201).json({ message: 'Группа создана', group });
  } catch (err) {
    next(err);
  }
}

async function deleteGroupController(req, res, next) {
  try {
    const adminId = Number(req.params.adminId);
    const groupId = Number(req.params.groupId);
    const result = await deleteGroup(adminId, groupId);
    res.json({ message: 'Группа удалена', ...result });
  } catch (err) {
    next(err);
  }
}

async function clearGroupsController(req, res, next) {
  try {
    const adminId = Number(req.params.adminId);
    const result = await clearGroups(adminId, req.body);
    res.json({ message: 'Группы очищены', ...result });
  } catch (err) {
    next(err);
  }
}

async function migrateStudentsController(req, res, next) {
  try {
    const adminId = Number(req.params.adminId);
    const result = await migrateStudents(adminId, req.body);
    res.json({ message: 'Миграция завершена', ...result });
  } catch (err) {
    next(err);
  }
}
module.exports = {
  getGroupsController,
  createGroupController,
  deleteGroupController,
  clearGroupsController,
  migrateStudentsController,
  moveStudentController,
  removeStudentController,
};
