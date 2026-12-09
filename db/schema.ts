import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';
export const students = sqliteTable('students', {
 id: text('id').primaryKey(), owner: text('owner').notNull(), name: text('name').notNull(), subject: text('subject').notNull().default('Математика'), planKey:text('plan_key').notNull().default(''), phone: text('phone').notNull().default(''), level: text('level').notNull().default(''), goal: text('goal').notNull().default(''), notes: text('notes').notNull().default(''), rate: integer('rate').notNull().default(80000), archived: integer('archived').notNull().default(0), created: text('created').notNull(),
}, t => [index('students_owner').on(t.owner)]);
export const lessons = sqliteTable('lessons', {
 id: text('id').primaryKey(), owner: text('owner').notNull(), studentId: text('student_id').notNull().references(()=>students.id), start: text('start').notNull(), end: text('end').notNull(), duration: integer('duration').notNull(), subject: text('subject').notNull().default('Математика'), topic: text('topic').notNull().default(''), status: text('status').notNull().default('planned'), price: integer('price').notNull(), notes: text('notes').notNull().default(''), series: text('series'), planKey:text('plan_key'), planIndex:integer('plan_index'), created: text('created').notNull(),
},t=>[index('lessons_owner_start').on(t.owner,t.start)]);
export const homework = sqliteTable('homework', {
 id:text('id').primaryKey(), owner:text('owner').notNull(), studentId:text('student_id').notNull().references(()=>students.id), lessonId:text('lesson_id').references(()=>lessons.id), title:text('title').notNull(), description:text('description').notNull().default(''), due:text('due').notNull(), status:text('status').notNull().default('assigned'), review:text('review').notNull().default(''), reviewed:text('reviewed'), link:text('link').notNull().default(''), grade:integer('grade'), mistakes:integer('mistakes'), total:integer('total'), delivery:text('delivery').notNull().default(''), deliveryError:text('delivery_error').notNull().default(''), messageId:text('message_id'), libraryId:text('library_id'), documentId:text('document_id'), created:text('created').notNull(),
},t=>[index('homework_owner_due').on(t.owner,t.due)]);
export const progress = sqliteTable('progress', {
 id:text('id').primaryKey(), owner:text('owner').notNull(), studentId:text('student_id').notNull().references(()=>students.id), date:text('date').notNull(), topic:text('topic').notNull(), type:text('type').notNull(), score:integer('score').notNull(), notes:text('notes').notNull().default(''), created:text('created').notNull(),
},t=>[index('progress_owner').on(t.owner)]);
export const payments = sqliteTable('payments', {
 id:text('id').primaryKey(), owner:text('owner').notNull(), studentId:text('student_id').notNull().references(()=>students.id), date:text('date').notNull(), amount:integer('amount').notNull(), notes:text('notes').notNull().default(''), created:text('created').notNull(),
},t=>[index('payments_owner').on(t.owner)]);
export const attachments = sqliteTable('attachments', {
 id:text('id').primaryKey(), owner:text('owner').notNull(), homeworkId:text('homework_id').notNull().references(()=>homework.id), name:text('name').notNull(), mime:text('mime').notNull(), size:integer('size').notNull(), created:text('created').notNull(),
});
export const preferences = sqliteTable('preferences', {owner:text('owner').primaryKey(), name:text('name').notNull().default('Преподаватель'), rate:integer('rate').notNull().default(80000), accent:text('accent').notNull().default('forest'), font:text('font').notNull().default('sans'), mode:text('mode').notNull().default('light')});

export const library=sqliteTable('library',{id:text('id').notNull(),owner:text('owner').notNull(),courseKey:text('course_key').notNull(),courseTitle:text('course_title').notNull(),subject:text('subject').notNull(),level:text('level').notNull(),position:integer('position').notNull(),title:text('title').notNull(),description:text('description').notNull().default(''),lessonFile:text('lesson_file').notNull().default(''),homeworkFile:text('homework_file').notNull().default(''),answersFile:text('answers_file').notNull().default(''),boardLink:text('board_link').notNull().default(''),starter:integer('starter').notNull().default(0)},t=>[uniqueIndex('library_owner_id').on(t.owner,t.id)]);
export const libraryFiles=sqliteTable('library_files',{id:text('id').primaryKey(),owner:text('owner').notNull(),name:text('name').notNull(),mime:text('mime').notNull(),size:integer('size').notNull(),created:text('created').notNull()});
export const telegramLinks=sqliteTable('telegram_links',{studentId:text('student_id').primaryKey(),owner:text('owner').notNull(),invite:text('invite').notNull(),expires:text('expires').notNull(),chatId:text('chat_id'),pendingChat:text('pending_chat'),pendingName:text('pending_name')});
export const botInvoices = sqliteTable('bot_invoices', {
 id: text('id').primaryKey(), owner: text('owner').notNull(), studentId: text('student_id'), lessonId: text('lesson_id'),
 chatId: text('chat_id').notNull(), amount: integer('amount').notNull(), title: text('title').notNull(),
 status: text('status').notNull().default('open'), chargeId: text('charge_id'), created: text('created').notNull(),
}, t => [uniqueIndex('bot_invoice_lesson').on(t.owner,t.lessonId), uniqueIndex('bot_invoice_charge').on(t.chargeId)]);
export const botPolling = sqliteTable('bot_polling', {
 id: text('id').primaryKey(), offset: integer('offset').notNull().default(0), lease: integer('lease').notNull().default(0),
});
export const demoChats = sqliteTable('demo_chats',{
 id:text('id').primaryKey(), chat:text('chat').notNull(), name:text('name').notNull(), confirmed:integer('confirmed').notNull().default(0), lastSend:integer('last_send').notNull().default(0), created:integer('created').notNull(),
});
export const demoDispatches = sqliteTable('demo_dispatches',{
 id:text('id').primaryKey(), status:text('status').notNull(), created:integer('created').notNull(),
});
