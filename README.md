# GroceryAI - Ứng dụng Mua Sắm Thông Minh

Ứng dụng web mua sắm thực phẩm với AI hỗ trợ, được xây dựng bằng Next.js, React, TypeScript và SQL Server.

## 📁 Cấu trúc Project

```
Cho_Xanh/
├── app/                    # Next.js App Router (pages & API routes)
│   ├── api/               # API endpoints
│   └── ...                # Frontend pages
├── frontend/              # Frontend components
│   └── components/        # React components
├── backend/               # Backend code
│   ├── lib/              # Backend utilities (auth, db, etc.)
│   └── scripts/          # Database scripts (SQL & Node.js)
├── docs/                  # Tài liệu hướng dẫn
├── scripts/              # PowerShell scripts tiện ích
├── tests/                # Test files
└── ...                    # Config files
```

## 🚀 Quick Start

Xem file `docs/QUICKSTART.md` để bắt đầu.

## 📚 Tài liệu

Tất cả tài liệu được lưu trong thư mục `docs/`:
- `QUICKSTART.md` - Hướng dẫn bắt đầu nhanh
- `SETUP-AUTH.md` - Hướng dẫn setup authentication
- `TROUBLESHOOTING.md` - Xử lý lỗi
- `QUICK-FIX-ADMIN.md` - Tạo admin user
- `POWERSHELL-API-GUIDE.md` - Hướng dẫn gọi API trong PowerShell
- `FIX-POWERSHELL.md` - Sửa lỗi PowerShell

## 🛠️ Scripts

Các script tiện ích trong thư mục `scripts/`:
- `run-dev.ps1` - Chạy development server
- `check-db.ps1` - Kiểm tra kết nối database
- `seed-api.ps1` - Seed dữ liệu qua API

## 📦 Cài đặt

```bash
npm install
```

## 🏃 Chạy ứng dụng

```bash
npm run dev
```

Hoặc sử dụng script:
```powershell
.\scripts\run-dev.ps1
```

Mở browser: http://localhost:3000

## 🔧 Cấu hình

1. Copy `env.example` thành `.env`
2. Điền thông tin cấu hình trong `.env`
3. Xem `docs/QUICKSTART.md` để biết chi tiết

## 📝 License

Private project

