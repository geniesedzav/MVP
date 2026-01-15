// api/src/services/adminGroupsService.js
const prisma = require('../prismaClient');
const {
  createGroupSchema,
  clearGroupsSchema,
  migrateStudentsSchema,
} = require('../validators/adminGroupValidator');

async function getAdminOrganization(adminId) {
  const id = Number(adminId);

  console.log('🔍 adminId:', adminId, 'id после Number():', id, 'isNaN:', isNaN(id));

  if (isNaN(id) || id <= 0) {
    // <-- изменено: убрали !id, добавили id <= 0
    const err = new Error('Некорректный ID администратора');
    err.status = 400;
    throw err;
  }
  const admin = await prisma.user.findFirst({
    where: { id: id },
    include: { role: true },
  });

  if (!admin || admin.role.title !== 'администратор') {
    const err = new Error('Пользователь не является администратором');
    err.status = 403;
    throw err;
  }
  const organization = await prisma.organization.findFirst({
    where: { owner_id: id },
  });

  if (!organization) {
    const err = new Error('Организация не найдена');
    err.status = 404;
    throw err;
  }
  return organization;
}

// 1. Получение групп по курсам
async function getGroupsByCourse(adminId) {
  const organization = await getAdminOrganization(adminId);

  // Получаем группы с студентами
  const groups = await prisma.group.findMany({
    where: { organization_id: organization.id },
    include: {
      student_groups: {
        include: {
          student: {
            select: {
              id: true,
              name: true,
              last_name: true,
              patronymic: true,
            },
          },
        },
      },
    },
    orderBy: [{ course: 'asc' }, { title: 'asc' }],
  });

  // Группируем по курсам
  const coursesMap = new Map();

  groups.forEach(group => {
    const courseNum = group.course || 0; // 0 для групп без курса

    if (!coursesMap.has(courseNum)) {
      coursesMap.set(courseNum, []);
    }

    coursesMap.get(courseNum).push({
      id: group.id,
      title: group.title,
      code: group.course_code,
      course: group.course,
      students: group.student_groups.map(sg => ({
        id: sg.student.id,
        fio: `${sg.student.last_name} ${sg.student.name} ${sg.student.patronymic}`,
      })),
    });
  });

  // Преобразуем в массив
  const courses = Array.from(coursesMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([course, groups]) => ({ course, groups }));

  // Получаем списки для фильтров
  const allGroups = groups.map(g => ({ id: g.id, title: g.title }));

  const allSubjects = await prisma.subject.findMany({
    where: { id_organization: organization.id },
    select: { id: true, title: true },
  });

  return { courses, allGroups, allSubjects };
}

// 2. Создание группы
async function createGroup(adminId, rawData) {
  const organization = await getAdminOrganization(adminId);
  const parsed = createGroupSchema.parse(rawData);

  const { title, course } = parsed;

  // Проверяем уникальность названия в организации
  const existing = await prisma.group.findFirst({
    where: {
      title,
      organization_id: organization.id,
    },
  });

  if (existing) {
    const err = new Error('Группа с таким названием уже существует');
    err.status = 400;
    throw err;
  }

  // Генерируем код группы
  const course_code = Math.random().toString(36).substring(2, 18).toUpperCase();

  const group = await prisma.group.create({
    data: {
      title,
      course,
      course_code,
      organization_id: organization.id,
    },
  });

  return group;
}

// 3. Удаление группы
async function deleteGroup(adminId, groupId) {
  const organization = await getAdminOrganization(adminId);

  const group = await prisma.group.findFirst({
    where: {
      id: groupId,
      organization_id: organization.id,
    },
  });

  if (!group) {
    const err = new Error('Группа не найдена');
    err.status = 404;
    throw err;
  }

  // Удаляем связи студентов с группой
  await prisma.studentGroup.deleteMany({
    where: { group_id: groupId },
  });

  // Удаляем связи преподавателей с группой
  await prisma.teacherGroupsSubject.deleteMany({
    where: { group_id: groupId },
  });

  // Удаляем назначения тестов
  await prisma.testAssignedGroup.deleteMany({
    where: { group_id: groupId },
  });

  // Удаляем группу
  await prisma.group.delete({
    where: { id: groupId },
  });

  return { success: true };
}

// 4. Очистка групп (удаление студентов)
async function clearGroups(adminId, rawData) {
  const organization = await getAdminOrganization(adminId);
  const parsed = clearGroupsSchema.parse(rawData);

  const { groupIds } = parsed;

  // Проверяем, что все группы принадлежат организации
  const groups = await prisma.group.findMany({
    where: {
      id: { in: groupIds },
      organization_id: organization.id,
    },
  });

  if (groups.length !== groupIds.length) {
    const err = new Error('Некоторые группы не найдены или не принадлежат организации');
    err.status = 400;
    throw err;
  }

  // Удаляем связи студентов с группами
  const result = await prisma.studentGroup.deleteMany({
    where: { group_id: { in: groupIds } },
  });

  return { cleared: result.count };
}

// 5. Миграция студентов между группами
async function migrateStudents(adminId, rawData) {
  const organization = await getAdminOrganization(adminId);
  const parsed = migrateStudentsSchema.parse(rawData);

  const { migrations } = parsed;

  const results = [];

  for (const migration of migrations) {
    const { fromGroupId, toGroupId } = migration;

    // Проверяем группу-источник
    const fromGroup = await prisma.group.findFirst({
      where: {
        id: fromGroupId,
        organization_id: organization.id,
      },
    });

    if (!fromGroup) {
      const err = new Error(`Группа-источник (ID: ${fromGroupId}) не найдена`);
      err.status = 404;
      throw err;
    }

    // Проверяем группу-назначение
    const toGroup = await prisma.group.findFirst({
      where: {
        id: toGroupId,
        organization_id: organization.id,
      },
    });

    if (!toGroup) {
      const err = new Error(`Группа-назначение (ID: ${toGroupId}) не найдена`);
      err.status = 404;
      throw err;
    }

    // Проверяем, что группа-назначение пустая
    const toGroupStudents = await prisma.studentGroup.count({
      where: { group_id: toGroupId },
    });

    if (toGroupStudents > 0) {
      const err = new Error(
        `Группа "${toGroup.title}" не пустая. Перенос возможен только в пустую группу`
      );
      err.status = 400;
      throw err;
    }

    // Переносим студентов
    const updated = await prisma.studentGroup.updateMany({
      where: { group_id: fromGroupId },
      data: { group_id: toGroupId },
    });

    results.push({
      from: fromGroup.title,
      to: toGroup.title,
      migrated: updated.count,
    });
  }

  return { results };
}
// Перенос студента в другую группу
async function moveStudent(adminId, studentId, toGroupId) {
  const organization = await getAdminOrganization(adminId);
  // Проверяем, что целевая группа принадлежит организации
  const toGroup = await prisma.group.findFirst({
    where: {
      id: Number(toGroupId),
      organization_id: organization.id,
    },
  });
  if (!toGroup) {
    const err = new Error('Целевая группа не найдена');
    err.status = 404;
    throw err;
  }
  // Находим текущую связь студента с группой
  const studentGroup = await prisma.studentGroup.findFirst({
    where: { student_id: Number(studentId) },
  });
  if (!studentGroup) {
    const err = new Error('Студент не состоит ни в одной группе');
    err.status = 404;
    throw err;
  }
  // Обновляем группу
  await prisma.studentGroup.update({
    where: { id: studentGroup.id },
    data: { group_id: Number(toGroupId) },
  });
  return { success: true };
}
// Удаление студента из группы (удаление связи)
async function removeStudentFromGroup(adminId, studentId, groupId) {
  const organization = await getAdminOrganization(adminId);
  // Проверяем, что группа принадлежит организации
  const group = await prisma.group.findFirst({
    where: {
      id: Number(groupId),
      organization_id: organization.id,
    },
  });
  if (!group) {
    const err = new Error('Группа не найдена');
    err.status = 404;
    throw err;
  }
  // Удаляем связь
  await prisma.studentGroup.deleteMany({
    where: {
      student_id: Number(studentId),
      group_id: Number(groupId),
    },
  });
  return { success: true };
}

module.exports = {
  getGroupsByCourse,
  createGroup,
  deleteGroup,
  clearGroups,
  migrateStudents,
  moveStudent,
  removeStudentFromGroup,
};
