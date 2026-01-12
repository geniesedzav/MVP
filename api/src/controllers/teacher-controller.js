const asyncHandler = require("../middleware/asyncHandler");
const teacherService = require("../services/teacherService");

exports.initTeacher = asyncHandler(async (req, res) => {
  const result = await teacherService.initTeacher(req.user, req.body);

  res.status(200).json({
    message: "Профиль преподавателя успешно инициализирован",
    ...result,
  });
});
exports.getTeacherState = asyncHandler(async (req, res) => {
  const data = await teacherService.getTeacherState(req.user);
  res.json(data);
});


// ========== ЖУРНАЛ: ПОЛУЧЕНИЕ ДАННЫХ ==========

// Получить предметы учителя
exports.getTeacherSubjects = asyncHandler(async (req, res) => {
  const { teacherId } = req.params;
  const subjects = await teacherService.getTeacherSubjects(Number(teacherId));
  res.json(subjects);
});

// Получить группы по предмету
exports.getTeacherGroups = asyncHandler(async (req, res) => {
  const { teacherId, subjectId } = req.params;
  const groups = await teacherService.getTeacherGroups(Number(teacherId), Number(subjectId));
  res.json(groups);
});

// Получить студентов группы
exports.getGroupStudents = asyncHandler(async (req, res) => {
  const { teacherId, groupId, subjectId } = req.params;
  const students = await teacherService.getGroupStudents(
    Number(teacherId),
    Number(groupId),
    Number(subjectId)
  );
  res.json(students);
});

// Получить оценки за месяц
exports.getGradesForMonth = asyncHandler(async (req, res) => {
  const { teacherId, groupId, subjectId, month, year } = req.params;
  const grades = await teacherService.getGradesForMonth(
    Number(teacherId),
    Number(groupId),
    Number(subjectId),
    Number(month),
    Number(year)
  );
  res.json(grades);
});

// Сохранить оценку
exports.saveGrade = asyncHandler(async (req, res) => {
  const { teacherId } = req.params;
  const { studentId, subjectId, date, grade } = req.body;

  const savedGrade = await teacherService.saveGrade({
    teacherId: Number(teacherId),
    studentId: Number(studentId),
    subjectId: Number(subjectId),
    date: new Date(date),
    grade
  });

  res.json(savedGrade);
});
