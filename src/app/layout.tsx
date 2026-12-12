import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "نشاطي | إدارة أنشطة الفرق الطلابية",
  description:
    "منصة كلية الهندسة بجامعة المنصورة لإدارة ومتابعة وتوثيق أنشطة الفرق الطلابية.",
  applicationName: "نشاطي",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
