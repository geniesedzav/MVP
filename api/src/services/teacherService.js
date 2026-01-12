const prisma = require("../prismaClient");

// Инициализация преподавателя
async function initTeacher(user, body) {
  const { name, last_name, patronymic, organization_code } = body;

  // 1) Достаём пользователя из БД + роль
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    include: { role: true },
  });

  if (!dbUser || dbUser.role.title !== "учитель") {
    const err = new Error("Нет прав преподавателя");
    err.status = 403;
    err.publicMessage = err.message;
    throw err;
  }

  // 2) Проверяем, существует ли teacher
  const teacherExists = await prisma.teacher.findFirst({
    where: { user_id: dbUser.id },
    select: { id: true },
  });

  if (teacherExists) {
    const err = new Error("Преподаватель уже инициализирован");
    err.status = 409;
    err.publicMessage = err.message;
    throw err;
  }

  // 3) Проверяем организацию по коду
  const organization = await prisma.organization.findFirst({
    where: { code: organization_code },
    select: { id: true },
  });

  if (!organization) {
    const err = new Error("Организация не найдена");
    err.status = 400;
    err.publicMessage = err.message;
    throw err;
  }

  // 4-5) Создаём teacher + связь в транзакции
  const result = await prisma.$transaction(async (tx) => {
    const teacher = await tx.teacher.create({
      data: {
        user_id: dbUser.id,
        name,
        last_name,
        patronymic,
      },
      select: { id: true },
    });

    await tx.organizationTeacher.create({
      data: {
        teacher_id: teacher.id,
        organization_id: organization.id,
      },
    });

    return teacher;
  });

  return {
    success: true,
    teacher_id: result.id,
  };
}

// Статус преподавателя (нужно ли показывать модалку)
async function getTeacherState(user) {
  // Быстрая проверка роли по токену (для MVP норм)
  if (user.role_id !== 3) {
    const err = new Error("Нет прав преподавателя");
    err.status = 403;
    err.publicMessage = err.message;
    throw err;
  }

  const teacher = await prisma.teacher.findFirst({
    where: { user_id: user.id },
    select: { id: true },
  });

  return {
    role: user.role_id,
    teacherInitialized: Boolean(teacher),
    teacherId: teacher?.id ?? null,
  };
}
// ========== ЖУРНАЛ: ПОЛУЧЕНИЕ ДАННЫХ ==========

// Получить предметы учителя
async function getTeacherSubjects(teacherId) {
  const subjects = await prisma.teacherSubject.findMany({
    where: { teacher_id: teacherId },
    include: {
      subject: true
    }
  });

  return subjects.map(ts => ({
    id: ts.subject.id,
    title: ts.subject.title
  }));
}

// Получить группы по предмету
async function getTeacherGroups(teacherId, subjectId) {
  const teacherGroups = await prisma.teacherGroupsSubject.findMany({
    where: {
      teacher_id: teacherId,
      subject_id: subjectId
    },
    include: {
      group: true
    }
  });

  return teacherGroups.map(tgs => ({
    id: tgs.group.id,
    title: tgs.group.title,
    courseCode: tgs.group.course_code
  }));
}

// Получить студентов группы
async function getGroupStudents(teacherId, groupId, subjectId) {
  // Проверяем, что учитель ведет этот предмет у этой группы
  const hasAccess = await prisma.teacherGroupsSubject.findFirst({
    where: {
      teacher_id: teacherId,
      group_id: groupId,
      subject_id: subjectId
    }
  });

  if (!hasAccess) {
    const err = new Error("У вас нет доступа к этой группе");
    err.status = 403;
    err.publicMessage = err.message;
    throw err;
  }

  const studentGroups = await prisma.studentGroup.findMany({
    where: { group_id: groupId },
    include: {
      student: true
    },
    orderBy: {
      student: {
        last_name: 'asc'
      }
    }
  });

  return studentGroups.map((sg, index) => ({
    id: sg.student.id,
    number: index + 1, // Порядковый номер для журнала
    name: sg.student.name,
    lastName: sg.student.last_name,
    patronymic: sg.student.patronymic,
    fullName: `${sg.student.last_name} ${sg.student.name} ${sg.student.patronymic}`
  }));
}

// Получить оценки за месяц
async function getGradesForMonth(teacherId, groupId, subjectId, month, year) {
  // Определяем начало и конец месяца
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);

  // Получаем студентов группы
  const studentGroups = await prisma.studentGroup.findMany({
    where: { group_id: groupId },
    select: { student_id: true }
  });

  const studentIds = studentGroups.map(sg => sg.student_id);

  // Получаем оценки
  const grades = await prisma.grade.findMany({
    where: {
      teacher_id: teacherId,
      subject_id: subjectId,
      student_id: { in: studentIds },
      date: {
        gte: startDate,
        lte: endDate
      }
    }
  });

  // Преобразуем в удобный формат: { studentId: { "2026-01-15": 5 } }
  const gradesMap = {};
  grades.forEach(grade => {
    if (!gradesMap[grade.student_id]) {
      gradesMap[grade.student_id] = {};
    }
    const dateKey = grade.date.toISOString().split('T')[0];
    gradesMap[grade.student_id][dateKey] = grade.grade;
  });

  return gradesMap;
}

// Сохранить оценку
async function saveGrade({ teacherId, studentId, subjectId, date, grade }) {
  // Проверяем, есть ли уже оценка на эту дату
  const existingGrade = await prisma.grade.findFirst({
    where: {
      teacher_id: teacherId,
      student_id: studentId,
      subject_id: subjectId,
      date: date
    }
  });

  if (existingGrade) {
    // Обновляем существующую оценку
    return await prisma.grade.update({
      where: { id: existingGrade.id },
      data: { grade }
    });
  } else {
    // Создаем новую оценку
    return await prisma.grade.create({
      data: {
        teacher_id: teacherId,
        student_id: studentId,
        subject_id: subjectId,
        date: date,
        grade: grade
      }
    });
  }
}

module.exports = {
  initTeacher,
  getTeacherState,
  getTeacherSubjects,
  getTeacherGroups,
  getGroupStudents,
  getGradesForMonth,
  saveGrade,
};