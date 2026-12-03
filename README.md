# BusinessPulse AI

**Turn Sales Data Into Smarter Business Decisions**

A production-ready full-stack AI-powered business analytics platform that helps small businesses understand their sales performance by uploading Excel or CSV files. The platform processes actual sales data, displays real-time analytics dashboards, and uses Google's Gemini API to generate actionable business insights and recommendations.

---

## 🚀 Features

### For Business Owners
- **Upload Sales Data**: Drag and drop CSV, XLS, or XLSX files
- **Automatic Column Mapping**: Intelligently detects and maps your columns
- **Real-Time Analytics Dashboard**:
  - Revenue, profit, orders, and average order value
  - Revenue trends (daily, weekly, monthly)
  - Category and regional breakdowns
  - Product performance rankings
  - Customer analytics
- **AI-Powered Insights** (Google Gemini):
  - Business performance analysis
  - Actionable recommendations
  - Conversational AI chat assistant
- **PDF Business Reports**: One-click downloadable reports with AI insights
- **Upload History**: View and manage all uploaded datasets

### For Admins
- **Admin Dashboard**: Platform-wide statistics
- **User Management**: View and manage registered users
- **Dataset Management**: Monitor all uploads across the platform
- **Activity Logs**: Track platform activity in real-time

---

## 🛠️ Technology Stack

### Frontend
- **React 18** with **TypeScript**
- **Vite** for blazing-fast development
- **Tailwind CSS** for modern UI design
- **React Router** for navigation
- **Recharts** for data visualisation
- **Axios** for API communication
- **Lucide React** for icons

### Backend
- **Python 3.11+**
- **FastAPI** for high-performance REST APIs
- **SQLAlchemy** ORM with **PostgreSQL** / **SQLite**
- **Pandas** for data processing and analytics
- **Pydantic** for data validation
- **JWT** authentication with **bcrypt** password hashing
- **ReportLab** for PDF generation

### AI
- **Google Gemini API** (`gemini-1.5-flash`)
- Official `google-genai` Python SDK

### Database
- **PostgreSQL 15** (production)
- **SQLite** (local development)

### Deployment
- **Docker** & **Docker Compose**
- Ready for **AWS App Runner**, **EC2**, or **ECS**
- **AWS RDS PostgreSQL** support
- **AWS S3** for file storage (optional)
- **AWS CloudWatch** for logs

---

## 📂 Project Structure

```
AWS HACKATHON/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── routes/        # API endpoints (auth, uploads, analytics, AI, admin)
│   │   │   └── deps.py        # Authentication dependencies
│   │   ├── core/
│   │   │   ├── config.py      # Settings and environment management
│   │   │   └── security.py    # JWT, password hashing
│   │   ├── db/
│   │   │   └── base.py        # Database session and engine
│   │   ├── models/            # SQLAlchemy models (User, Dataset, Sale, AIInsight, Activity)
│   │   ├── schemas/           # Pydantic request/response models
│   │   ├── services/          # Business logic (analytics, upload, gemini, reports)
│   │   └── main.py            # FastAPI app entry point
│   ├── alembic/               # Database migrations (optional)
│   ├── uploads/               # Uploaded files storage
│   ├── requirements.txt       # Python dependencies
│   ├── .env                   # Environment variables
│   └── businesspulse.db       # SQLite database (dev)
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/        # Sidebar, Topbar, DashboardLayout
│   │   │   └── ui/            # Reusable UI components (KPICard, LoadingSpinner, etc.)
│   │   ├── pages/             # All application pages
│   │   ├── pages/admin/       # Admin-only pages
│   │   ├── hooks/             # useAuth custom hook
│   │   ├── services/          # API service (axios instance)
│   │   ├── types/             # TypeScript type definitions
│   │   ├── utils/             # Format helpers
│   │   ├── App.tsx            # Main app with routing
│   │   └── main.tsx           # React entry point
│   ├── public/                # Static assets
│   ├── index.html             # HTML entry
│   ├── package.json           # Node dependencies
│   ├── tailwind.config.js     # Tailwind configuration
│   └── .env                   # Frontend environment variables
│
├── sample_data/
│   ├── generate_sample.py     # Script to generate demo data
│   ├── sample_sales.csv       # 800 synthetic sales records
│   └── sample_sales.xlsx      # Same data in Excel format
│
├── Dockerfile                 # Production multi-stage Docker build
├── docker-compose.yml         # Full stack deployment
├── .gitignore
└── README.md
```

---

## ⚙️ Installation & Setup

### Prerequisites
- **Python 3.11+**
- **Node.js 20+** and **npm**
- **PostgreSQL 15** (optional for production)

### 1. Clone the Repository
```bash
cd ~/Desktop
git clone <your-repo-url> "AWS HACKATHON"
cd "AWS HACKATHON"
```

### 2. Backend Setup

#### Install Python Dependencies
```bash
cd backend
pip install -r requirements.txt
```

#### Configure Environment
```bash
cp .env.example .env
# Edit .env and set:
# - APP_SECRET_KEY (long random string)
# - GEMINI_API_KEY (get from https://ai.google.dev)
# - DATABASE_URL (default: sqlite:///./businesspulse.db)
```

#### Initialize Database
```bash
python -c "from app.db.base import Base, engine; Base.metadata.create_all(bind=engine); print('DB initialized')"
```

#### Start Backend
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Backend will be available at: **http://localhost:8000**

API Docs: **http://localhost:8000/docs**

### 3. Frontend Setup

```bash
cd ../frontend
npm install
```

#### Configure Environment
```bash
cp .env.example .env
# Edit .env:
VITE_API_URL=http://localhost:8000
```

#### Start Frontend
```bash
npm run dev
```

Frontend will be available at: **http://localhost:5173**

---

## 🧪 Testing the Application

### 1. Register a User
- Navigate to **http://localhost:5173**
- Click **Get Started** or **Register**
- Create an account

### 2. Download Sample Data
- On the **Upload Data** page, download `sample_sales.csv` or `sample_sales.xlsx`
- These contain 800 synthetic sales records

### 3. Upload the File
- Drag and drop or select the sample file
- Click **Process File**
- Preview the imported data

### 4. Explore the Dashboard
- View KPIs: revenue, profit, orders, average order value
- Check revenue trends and category breakdowns
- Navigate to **Sales Analytics**, **Products**, **Customers**

### 5. Generate AI Insights
- Go to **AI Insights**
- Select **Business Insights** or **Recommendations**
- Click **Generate AI Insights** (requires GEMINI_API_KEY)

### 6. Chat with AI
- Go to **AI Assistant**
- Ask questions like:
  - "Which product generated the highest revenue?"
  - "Why did my sales decline?"
  - "Which category needs improvement?"

### 7. Generate a PDF Report
- Go to **Reports**
- Optionally set a date range
- Click **Download PDF Report**

### 8. Admin Features (if logged in as admin)
- Default admin: `admin@businesspulse.dev` / `ChangeMe123!`
- Access **Admin Panel** from the sidebar
- View platform stats, manage users, monitor datasets

---

## 🔐 Authentication & Security

- **JWT-based authentication** with HTTP-only bearer tokens
- **Bcrypt password hashing**
- **Role-based access control**: `owner` and `admin`
- **User data isolation**: Each business owner sees only their own data
- **Environment-based secrets**: Never hardcode API keys
- **SQL injection protection** via SQLAlchemy ORM
- **CORS configured** for allowed origins

---

## 🤖 AI Integration (Google Gemini)

### Setup
1. Get a Gemini API key from [Google AI Studio](https://ai.google.dev)
2. Add to `backend/.env`:
   ```
   GEMINI_API_KEY=your-key-here
   GEMINI_MODEL=gemini-1.5-flash
   ```

### Features
- **Business Insights**: Analyses KPIs, trends, products, regions, and generates a structured report
- **Recommendations**: Provides 6 actionable recommendations based on actual data
- **AI Chat**: Answers natural language questions about your sales data

### Safety
- API key is **never exposed to the frontend**
- Gemini receives only aggregated, anonymized metrics
- No customer PII is sent to Gemini
- Clear distinction between measured facts and AI inferences

---

## 📊 Sample Data

The included sample dataset contains:
- **800 sales records**
- **5 product categories** (Electronics, Clothing, Home & Garden, Books, Health & Beauty)
- **33 unique products**
- **25 customers**
- **5 regions**
- **Date range**: January 2023 – June 2024
- **Total Revenue**: ~$88K
- **Total Profit**: ~$54K

Generated with realistic seasonal trends, price variations, and regional biases.

---

## 🐳 Docker Deployment

### Local Development with Docker Compose

```bash
# Build and start all services
docker-compose up --build

# Backend: http://localhost:8000
# Frontend: http://localhost:5173
# PostgreSQL: localhost:5432
```

### Production Build

```bash
# Build production Docker image
docker build -t businesspulse-ai:latest .

# Run with environment variables
docker run -d \
  -p 8000:8000 \
  -e DATABASE_URL=postgresql://user:pass@db-host:5432/businesspulse \
  -e GEMINI_API_KEY=your-key \
  -e APP_SECRET_KEY=your-secret \
  businesspulse-ai:latest
```

---

## ☁️ AWS Deployment

### Option 1: AWS App Runner (Easiest)

1. Push Docker image to **Amazon ECR**
2. Create an **App Runner** service from the ECR image
3. Set environment variables in App Runner console
4. Connect to **AWS RDS PostgreSQL** for the database
5. (Optional) Use **AWS S3** for file storage

### Option 2: AWS ECS + Fargate

1. Push image to ECR
2. Create an **ECS Task Definition** with the image
3. Create an **ECS Service** using Fargate
4. Configure **Application Load Balancer**
5. Set up **RDS PostgreSQL** and **S3**

### Option 3: AWS EC2

1. Launch an **EC2 instance** (Ubuntu 22.04 recommended)
2. Install Docker and Docker Compose
3. Clone the repository and configure `.env`
4. Run `docker-compose up -d`
5. Use **Nginx** as a reverse proxy
6. Configure **CloudWatch** for logs

### Environment Variables for Production

```bash
DATABASE_URL=postgresql://user:password@rds-endpoint:5432/businesspulse
APP_SECRET_KEY=<long-random-string>
GEMINI_API_KEY=<your-gemini-key>
GEMINI_MODEL=gemini-1.5-flash
ALLOWED_ORIGINS=https://yourdomain.com
FILE_STORAGE=s3  # optional
AWS_S3_BUCKET=your-bucket
AWS_ACCESS_KEY_ID=<access-key>
AWS_SECRET_ACCESS_KEY=<secret-key>
AWS_REGION=us-east-1
```

---

## 📈 Analytics Engine

All metrics are calculated from real database records using **Pandas** and **SQL**:

- **Total Revenue**: Sum of all sale revenue
- **Total Profit**: Sum of all profit values
- **Profit Margin**: (Total Profit / Total Revenue) × 100
- **Average Order Value**: Total Revenue / Number of Orders
- **Revenue Growth**: Period-over-period comparison
- **Product Rankings**: Grouped by product, sorted by revenue
- **Category Breakdown**: Aggregated by category
- **Region Performance**: Aggregated by region
- **Customer Analytics**: Top customers by total revenue

**No fake data**. If a metric cannot be calculated (e.g., profit when cost is missing), it shows "N/A".

---

## 🛡️ Security Best Practices

- API keys stored in environment variables, not in code
- `.env` files excluded from Git
- Passwords hashed with bcrypt
- JWT tokens with expiration
- User-scoped database queries prevent data leakage
- Admin role checks on sensitive routes
- File upload validation (type, size, content)
- CORS properly configured
- SQL injection protection via ORM

---

## 🧩 Key API Endpoints

### Authentication
- `POST /api/auth/register` – Register a new user
- `POST /api/auth/login` – Login and receive JWT
- `GET /api/auth/me` – Get current user

### Uploads
- `POST /api/uploads` – Upload and process a file
- `GET /api/uploads` – List user's datasets
- `GET /api/uploads/{id}/preview` – Preview dataset
- `DELETE /api/uploads/{id}` – Delete dataset

### Dashboard
- `GET /api/dashboard/summary` – KPI summary
- `GET /api/dashboard/revenue-trend` – Revenue over time
- `GET /api/dashboard/category-breakdown` – Sales by category

### Analytics
- `GET /api/analytics/sales` – Sales overview
- `GET /api/analytics/products` – Product performance
- `GET /api/analytics/customers` – Customer rankings
- `GET /api/analytics/regions` – Regional breakdown

### AI
- `POST /api/ai/analyze` – Generate AI insights
- `POST /api/ai/chat` – Ask a question
- `GET /api/ai/insights` – View saved insights

### Reports
- `GET /api/reports/pdf` – Download PDF report

### Admin
- `GET /api/admin/stats` – Platform statistics
- `GET /api/admin/users` – List all users
- `DELETE /api/admin/users/{id}` – Delete user
- `GET /api/admin/datasets` – List all datasets

---

## 🧰 Troubleshooting

### Backend won't start
- Check Python version: `python --version` (must be 3.11+)
- Verify dependencies: `pip install -r requirements.txt`
- Check database connection in `.env`

### Frontend build fails
- Check Node version: `node --version` (must be 20+)
- Delete `node_modules` and `package-lock.json`, then `npm install`

### AI insights return error
- Verify `GEMINI_API_KEY` is set in `backend/.env`
- Test the key: `curl -H "x-goog-api-key: YOUR_KEY" https://generativelanguage.googleapis.com/v1beta/models`
- Check Gemini API quota and billing

### Database errors
- SQLite: Delete `businesspulse.db` and recreate tables
- PostgreSQL: Check connection string format and database exists

### CORS errors
- Add frontend URL to `ALLOWED_ORIGINS` in `backend/.env`
- Restart backend after changing CORS settings

---

## 🚦 Development Roadmap

### Completed ✅
- User authentication and authorization
- File upload with column mapping
- Real-time analytics dashboard
- AI insights and chat
- PDF report generation
- Admin panel
- Sample data generation
- Docker deployment

### Future Enhancements 🔮
- Multi-dataset comparison
- Scheduled email reports
- Real-time data streaming
- Advanced filters (date range, custom queries)
- Mobile app (React Native)
- Multi-language support
- Forecasting and predictive analytics
- Integration with Shopify, WooCommerce, Stripe
- Team collaboration features

---

## 🤝 Contributing

This is a hackathon project, but contributions are welcome!

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the **MIT License**.

---

## 👨‍💻 Author

Built for the **AWS Hackathon** by **[Your Name]**

If you find this project useful, please ⭐ star the repository!

---

## 🙏 Acknowledgments

- **Google Gemini** for AI capabilities
- **FastAPI** and **React** communities
- **AWS** for cloud infrastructure
- **Tailwind CSS** for beautiful styling
- **Recharts** for data visualisation

---

## 📞 Support

For questions or issues:
- Open a GitHub issue
- Email: your-email@example.com

---

**Happy analysing!** 🚀📊
