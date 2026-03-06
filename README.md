# BidWise – AI Estimating Platform for Trade Contractors

> *Turn blueprints into bids. Instantly.*

BidWise automates quantity takeoffs and proposal generation for HVAC, electrical, and plumbing contractors, saving estimators 90+ minutes per project.

---

## Architecture

```
bidwise/
├── backend/          # FastAPI (Python) – REST API, AI processing
│   ├── app/
│   │   ├── api/       # Endpoints: auth, projects, subscriptions
│   │   ├── core/      # Config, security (JWT), database
│   │   ├── models/    # SQLAlchemy ORM models
│   │   ├── schemas/   # Pydantic request/response schemas
│   │   └── services/  # Business logic: takeoff, pricing, proposal, ML
│   ├── tests/
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/         # React + Tailwind CSS
│   ├── src/
│   │   ├── components/ # Layout, Upload, TakeoffTable, BlueprintViewer…
│   │   ├── hooks/      # useAuth
│   │   ├── pages/      # Home, Dashboard, ProjectPage, Pricing, Settings
│   │   └── utils/      # api.js (Axios client)
│   └── package.json
├── docker-compose.yml
└── README.md
```

## Tech Stack

| Layer      | Technology                              |
|------------|-----------------------------------------|
| Frontend   | React 18, Tailwind CSS, React Router v6 |
| Backend    | FastAPI, SQLAlchemy, Alembic            |
| Database   | Supabase (PostgreSQL)                   |
| AI/Vision  | YOLOv8 (mock → real), OpenAI GPT-4o     |
| Storage    | AWS S3 (local mock in dev)              |
| Payments   | Stripe Subscriptions + Webhooks         |
| PDF        | ReportLab                               |
| Hosting    | Vercel (frontend) + Render/EC2 (backend)|

---

## Quick Start (Local Development)

### Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL (or use Docker Compose below)

### Option A: Docker Compose (Recommended)

```bash
# Clone repo
git clone <repo-url> && cd bidwise

# Copy env files
cp backend/.env.example backend/.env
# Edit backend/.env with your credentials

cp frontend/.env.example frontend/.env.local

# Start all services
docker-compose up --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs

---

### Option B: Manual Setup

#### Backend

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Copy and configure environment
cp .env.example .env
# Edit .env – at minimum set DATABASE_URL

# Run development server
uvicorn app.main:app --reload --port 8000
```

**Minimum required .env values for local dev (without external services):**
```
DATABASE_URL=postgresql://bidwise:bidwise_dev@localhost:5432/bidwise
ENVIRONMENT=development
DEBUG=true
SECRET_KEY=any-dev-secret-key-here
```

> Note: When `DATABASE_URL` is empty, `Base.metadata.create_all` is skipped.
> AWS S3 and Stripe are optional — mocks are used when not configured.

#### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Copy and configure environment
cp .env.example .env.local

# Start dev server
npm start
```

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `SECRET_KEY` | ✅ | JWT signing secret (32+ chars) |
| `OPENAI_API_KEY` | For proposals | GPT-4 API key |
| `AWS_ACCESS_KEY_ID` | For storage | S3 credentials |
| `AWS_SECRET_ACCESS_KEY` | For storage | S3 secret |
| `S3_BUCKET_NAME` | For storage | S3 bucket name |
| `STRIPE_SECRET_KEY` | For payments | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | For payments | Stripe webhook secret |
| `STRIPE_STARTER_PRICE_ID` | For payments | Stripe price ID |
| `STRIPE_PRO_PRICE_ID` | For payments | Stripe price ID |
| `STRIPE_AGENCY_PRICE_ID` | For payments | Stripe price ID |
| `SUPABASE_URL` | Optional | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Supabase service role key |

### Frontend (`frontend/.env.local`)

| Variable | Description |
|----------|-------------|
| `REACT_APP_API_URL` | Backend API URL (default: `http://localhost:8000/api/v1`) |

---

## API Reference

Full interactive docs at `http://localhost:8000/docs`

### Key Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/auth/register` | Register new user |
| `POST` | `/api/v1/auth/login` | Login, get JWT |
| `GET` | `/api/v1/auth/me` | Get current user |
| `GET` | `/api/v1/projects` | List user's projects |
| `POST` | `/api/v1/projects` | Create project |
| `POST` | `/api/v1/projects/{id}/upload` | Upload PDF blueprint |
| `POST` | `/api/v1/projects/{id}/takeoff` | Run AI object detection |
| `PATCH` | `/api/v1/projects/{id}/items/{item_id}` | Edit takeoff item |
| `POST` | `/api/v1/projects/{id}/estimate` | Calculate cost estimate |
| `POST` | `/api/v1/projects/{id}/proposal` | Generate PDF proposal |
| `POST` | `/api/v1/subscriptions/checkout/{tier}` | Stripe checkout |
| `POST` | `/api/v1/subscriptions/webhook` | Stripe webhook |
| `GET` | `/health` | Health check |

---

## Running Tests

```bash
cd backend
pip install pytest pytest-asyncio httpx
pytest tests/ -v
```

---

## AI Model

The YOLO detection is currently **mocked** for development. To use the real model:

1. Train a YOLOv8 model on annotated blueprint data:
   ```bash
   pip install ultralytics
   yolo train data=blueprints.yaml model=yolov8n.pt epochs=100
   ```

2. Replace `mock_detect()` in `backend/app/services/ml/model.py`:
   ```python
   from ultralytics import YOLO
   model = YOLO("models/bidwise_yolov8.pt")
   results = model(image_path)
   # Parse results...
   ```

Detection classes: `duct_rectangular`, `duct_round`, `diffuser`, `grille`, `air_handler`, `exhaust_fan`, `thermostat`, `damper` (HVAC) + electrical and plumbing equivalents.

---

## Deployment

### Frontend → Vercel

```bash
cd frontend
npm run build
vercel --prod
```

Set env var `REACT_APP_API_URL` in Vercel dashboard.

### Backend → Render

1. Connect GitHub repo to Render
2. Set build command: `pip install -r requirements.txt`
3. Set start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Add all environment variables in Render dashboard

### Stripe Webhook

```bash
stripe listen --forward-to localhost:8000/api/v1/subscriptions/webhook
```

In production, configure the webhook URL in Stripe Dashboard.

---

## Subscription Tiers

| Tier | Price | Projects/mo | Pages/project |
|------|-------|-------------|---------------|
| Free | $0 | 3 | 5 |
| Starter | $49 | 20 | 20 |
| Pro | $149 | 100 | 50 |
| Agency | $399 | ∞ | 100 |

---

## License

MIT
