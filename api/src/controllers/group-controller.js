const asyncHandler = require('../middleware/asyncHandler');
const groupService = require('../services/groupService');
const prisma = require('../prismaClient');

exports.addGroup = asyncHandler(async (req, res) => {
  const created = await groupService.createGroup(req.body, req.user);
  res.status(201).json({ message: 'Группа создана', group: created });
});

exports.getTeacherGroups = asyncHandler(async (req, res) => {
  // req.user приходит из middleware authRequired
  const { id: userId } = req.user;

  // Находим teacher по user_id
  const teacher = await prisma.teacher.findFirst({
    where: { user_id: userId },
  });
  if (!teacher) {
    return res.status(404).json({
      message: 'Профиль учителя не найден для данного пользователя',
    });
  }
  // Получаем группы через сервис
  const groups = await groupService.getTeacherGroups(teacher.id);

  res.status(200).json({ groups });
});
exports.getTeacherByUserId = asyncHandler(async (req, res) => {
  const { id: userId } = req.user; // Из токена

  const teacher = await prisma.teacher.findFirst({
    where: { user_id: userId },
    select: {
      id: true,
      name: true,
      last_name: true,
      patronymic: true,
    },
  });
  if (!teacher) {
    return res.status(404).json({
      message: 'Профиль учителя не найден',
    });
  }
  res.status(200).json({ teacher });
});
