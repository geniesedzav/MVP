// controllers/test-controller.js
const { PrismaClient } = require('@prisma/client');
const { default: test } = require('node:test');
const prisma = new PrismaClient();
// path не нужен здесь для создания теста, но может понадобиться для других операций

exports.createTest = async (req, res) => {
  // 1. Получаем данные из req.body
  const {
    title,
    description,
    beginning_date, // Изменил naming на snake_case - как в БД
    end_date,
    time,
    subject_id, // Добавляем subject_id
    group_ids, // Теперь это массив ID групп, например: "[1, 2, 3]"
    questions: questionsJson,
  } = req.body;
  // 2. Получаем текущего пользователя из токена
  const { id: userId } = req.user;
  // 3. Находим учителя по user_id
  const teacher = await prisma.teacher.findFirst({
    where: { user_id: userId },
  });
  if (!teacher) {
    return res.status(404).json({
      message: 'Профиль учителя не найден',
    });
  }
  const teacherId = teacher.id;
  // 4. Обрабатываем файлы
  const files = req.files || [];
  let coverImageUrl = null;
  const questionImageFiles = {};
  files.forEach(file => {
    if (file.fieldname === 'img') {
      coverImageUrl = `/img/${file.filename}`;
    } else if (file.fieldname.startsWith('questionImage_')) {
      const index = parseInt(file.fieldname.split('_')[1], 10);
      if (!isNaN(index)) {
        questionImageFiles[index] = file;
      }
    }
  });
  // 5. Валидация дат
  const beginningDate = beginning_date ? new Date(beginning_date) : null;
  const endDate = end_date ? new Date(end_date) : null;
  // 6. Валидация времени
  const numericTime = parseInt(time, 10);
  if (isNaN(numericTime) || numericTime < 0) {
    return res.status(400).json({ message: 'Неверное значение времени' });
  }
  // 7. Валидация subject_id
  const numericSubjectId = parseInt(subject_id, 10);
  if (isNaN(numericSubjectId)) {
    return res.status(400).json({ message: 'Неверный ID предмета' });
  }
  // 8. Парсинг массива group_ids
  let groupIdsArray;
  try {
    // group_ids приходит как строка JSON: "[1,2,3]"
    groupIdsArray = JSON.parse(group_ids);

    if (!Array.isArray(groupIdsArray) || groupIdsArray.length === 0) {
      throw new Error('Массив групп пуст или невалиден');
    }
    // Конвертируем в числа
    groupIdsArray = groupIdsArray.map(id => {
      const numId = parseInt(id, 10);
      if (isNaN(numId)) throw new Error('Неверный ID группы');
      return numId;
    });
  } catch (error) {
    return res.status(400).json({
      message: 'Неверный формат group_ids',
      error: error.message,
    });
  }
  // 9. Проверяем, что все выбранные группы принадлежат учителю
  const teacherGroupsSubjects = await prisma.teacherGroupsSubject.findMany({
    where: {
      teacher_id: teacherId,
      subject_id: numericSubjectId,
      group_id: { in: groupIdsArray },
    },
  });
  // Если количество найденных записей не совпадает с количеством выбранных групп,
  // значит учитель пытается назначить тест на группу, к которой не привязан
  if (teacherGroupsSubjects.length !== groupIdsArray.length) {
    return res.status(403).json({
      message: 'Вы выбрали группы, к которым не привязаны по данному предмету',
    });
  }
  // 10. Парсинг вопросов
  let parsedQuestionsData;
  try {
    if (!questionsJson || typeof questionsJson !== 'string') {
      throw new Error('Отсутствуют данные вопросов');
    }
    parsedQuestionsData = JSON.parse(questionsJson);
    if (!Array.isArray(parsedQuestionsData)) {
      throw new Error('Данные вопросов должны быть массивом');
    }
  } catch (error) {
    return res.status(400).json({
      message: 'Неверный формат данных вопросов',
      error: error.message,
    });
  }
  // 11. Создание теста в БД с использованием транзакции
  try {
    const test = await prisma.testTask.create({
      data: {
        title,
        description,
        img: coverImageUrl,
        beginning_date: beginningDate,
        end_date: endDate,
        time: numericTime,
        teacher_id: teacherId, // Автоматически из токена!
        subject_id: numericSubjectId,
        // Создаем вопросы
        questions: {
          create: parsedQuestionsData.map((questionData, index) => {
            const questionFile = questionImageFiles[index];
            const questionImageUrl = questionFile ? `/img/${questionFile.filename}` : null;
            return {
              description: questionData.description,
              img: questionImageUrl,
              order_index: index,
              question_type: questionData.question_type || 'single_choice',
              complexity: questionData.complexity || 'medium',
              answers: {
                create: questionData.answers.map((answer, answerIndex) => ({
                  text: answer.text,
                  is_correct: answer.isCorrect ?? false,
                  order_index: answerIndex,
                })),
              },
            };
          }),
        },
        // Создаем связи с группами
        test_assigned_groups: {
          create: groupIdsArray.map(groupId => ({
            group_id: groupId,
          })),
        },
      },
      include: {
        questions: {
          include: { answers: true },
        },
        test_assigned_groups: {
          include: { group: true },
        },
        teacher: true,
        subject: true,
      },
    });
    res.status(201).json({
      message: 'Тест успешно создан',
      test,
    });
  } catch (error) {
    console.error('Ошибка при создании теста:', error);
    res.status(500).json({
      message: 'Ошибка при создании теста',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal Server Error',
    });
  }
};

exports.getIdTest = async (req, res) => {
  const { groupId } = req.params;
  try {
    const test = await prisma.testTasks.findMany({
      where: { groupid: parseInt(groupId, 10) },
      include: {
        groups: true,
      },
    });
    res.status(200).json(test);
  } catch (error) {
    console.error('Ошибка при получении теста', error);
    res.status(500).json({ message: 'Ошибка при обработке запроса' });
  }
};
exports.getTest = async (req, res) => {
  const { testId } = req.params;
  try {
    const test = await prisma.testTasks.findUnique({
      where: { id: parseInt(testId, 10) },
    });

    res.status(200).json(test);
  } catch (error) {
    console.error('Ошибка при получении теста', error);
    res.status(500).json({ message: 'Ошибка при получении теста' });
  }
};

exports.getIdGroup = async (req, res) => {
  const { groupId } = req.params;
  try {
    const group = await prisma.students.findUnique({
      where: {
        id: parseInt(groupId, 10),
      },
      include: {
        group: true,
      },
    });
    if (!group) {
      return res.status(404).json({ message: 'Группа не найдена' });
    }
    res.status(200).json(group);
  } catch (error) {
    console.error('Ошибка при получении группы', error);
    res.status(500).json({ message: 'Ошибка при получении группы' });
  }
};
exports.getQuestions = async (req, res) => {
  const { testId } = req.params;
  console.log(testId);
  try {
    const questions = await prisma.questions.findMany({
      where: { testtaskid: parseInt(testId, 10) },
    });
    if (!questions || questions.length === 0) {
      return res.status(404).json({ message: 'Вопросы не найдены для данного теста' });
    }
    res.status(200).json(questions);
  } catch (error) {
    console.error('Ошибка при получении вопросов', error);
    res.status(500).json({ message: 'ошибка при обработки запроса' });
  }
};
exports.getAnswer = async (req, res) => {
  const { questionId } = req.params;
  try {
    const answers = await prisma.answers.findMany({
      where: { questionid: parseInt(questionId, 10) },
      select: {
        id: true,
        text: true,
        iscorrect: true,
      },
    });
    if (answers.length === 0) {
      return res.status(404).json({ message: 'Варианты ответа не найдены в вопросе' });
    }
    res.status(200).json(answers);
  } catch (error) {
    console.error('Ошибка при получении ответов', error);
    res.status(500).json({ message: 'Ошибка при обработки запроса' });
  }
};
