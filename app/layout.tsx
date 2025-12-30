import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tuấn Store - Mua sắm thông minh với AI",
  description: "Ứng dụng mua sắm thực phẩm với trợ lý AI gợi ý món ăn",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}

