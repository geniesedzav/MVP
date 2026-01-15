const { z } = require('zod');

const createGroupSchema = z.object({
  title: z
    .string()
    .min(1, 'Название группы обязательно')
    .max(6, 'Название группы не может быть больше 6 букв'),
  course: z.number().int().min(1, 'Добавьте курс'),
});

const clearGroupsSchema = z.object({
  groupIds: z
    .array(z.number().int().positive())
    .min(1, 'Нужно указать хотя бы одну группу')
    .max(20, 'Можно очистить максимум 20 групп за раз'),
});

const migrateStudentsSchema = z.object({
  migrations: z
    .array(
      z.object({
        fromGroupId: z.number().int().positive('ID группы-источника обязателен'),
        toGroupId: z.number().int().positive('ID группы-назначения обязателен'),
      })
    )
    .min(1, 'Нужно указать хотя бы одну миграцию')
    .max(10, 'Можно выполнить максимум 10 миграций за раз'),
});

module.exports = { clearGroupsSchema, createGroupSchema, migrateStudentsSchema };
