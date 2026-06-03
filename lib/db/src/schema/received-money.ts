import { pgTable, serial, numeric, text, timestamp, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const receivedMoneyTable = pgTable("received_money", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  description: text("description").notNull(),
  fromPerson: text("from_person"),
  date: date("date").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertReceivedMoneySchema = createInsertSchema(receivedMoneyTable).omit({ id: true, createdAt: true });
export type InsertReceivedMoney = z.infer<typeof insertReceivedMoneySchema>;
export type ReceivedMoney = typeof receivedMoneyTable.$inferSelect;
