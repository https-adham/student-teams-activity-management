import { z } from "zod";

export const activitySchema = z
  .object({
    title: z.string().trim().min(3, "اكتب عنواناً من 3 أحرف على الأقل"),
    category_id: z.string().uuid("اختر تصنيف النشاط"),
    description: z.string().trim().min(10, "أضف وصفاً مختصراً للنشاط"),
    objectives: z.string().trim().min(3, "أضف أهداف النشاط"),
    activity_date: z.string().min(1, "حدد تاريخ النشاط"),
    location: z.string().trim().min(2, "حدد مكان النشاط"),
    start_time: z.string().min(1, "حدد وقت البداية"),
    end_time: z.string().min(1, "حدد وقت النهاية"),
    participants_count: z.number().int().min(0, "أدخل عدداً صحيحاً"),
    target_audience: z.string().trim().min(2, "حدد الفئة المستهدفة"),
    organizers: z.string().trim().min(2, "أدخل أسماء المنظمين"),
    outcomes: z.string().trim().min(3, "أضف نتائج النشاط"),
    achievements: z.string(),
    challenges: z.string(),
    recommendations: z.string(),
    additional_notes: z.string(),
  })
  .refine((value) => value.end_time > value.start_time, {
    message: "يجب أن يكون وقت النهاية بعد وقت البداية",
    path: ["end_time"],
  });
