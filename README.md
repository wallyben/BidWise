# BidWise — AI Estimating Agent for Trade Contractors

> **Turn blueprints into bids. Instantly.**

BidWise automates quantity takeoffs, material pricing, and professional proposal generation for HVAC, electrical, and plumbing contractors. Save estimators 90 minutes per project.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Tailwind CSS, hosted on Vercel |
| Backend | Python 3.11 + FastAPI, hosted on Render / AWS EC2 |
| Database | Supabase (PostgreSQL) |
| AI — Vision | YOLOv8 (mock → fine-tune on blueprint dataset) |
| AI — Text | OpenAI GPT-4o |
| Storage | AWS S3 |
| Payments | Stripe Subscriptions |

---

## Project Structure

```
bidwise/
├── backend/
│   ├── app/
│   │   ├── api/endpoints/   # auth.py, projects.py, billing.py
│   │   ├── core/            # config, security, database
│   │   ├── schemas/         # Pydantic models
│   │   └── services/        # takeoff, pricing, proposal, storage, ml/
│   ├── tests/
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/      # BlueprintUpload, TakeoffTable, EstimatePanel, ProposalPanel
│   │   ├── pages/           # Home, Login, Register, Dashboard, Project, Pricing
│   │   ├── hooks/           # useAuth
│   │   └── utils/           # api.js, format.js
│   ├── Dockerfile
│   └── vercel.json
├── supabase/
│   └── schema.sql
└── docker-compose.yml
```

---

## Quick Start (Local Development)

### Prerequisites
- Python 3.11+
- Node.js 20+
- Supabase project
- AWS S3 bucket
- OpenAI API key
- Stripe account (optional for testing)

### 1. Database Setup

Run `supabase/schema.sql` in your Supabase SQL editor to create all tables.

### 2. Backend

```bash
cd backend

# Install dependencies
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your Supabase, S3, OpenAI, and Stripe credentials

# Start the API server
uvicorn app.main:app --reload --port 8000
```

API docs available at: http://localhost:8000/docs

### 3. Frontend

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
cp .env.example .env.local
# Edit .env.local (REACT_APP_API_URL defaults to /api/v1 via proxy)

# Start the dev server
npm start
```

App available at: http://localhost:3000

### 4. Run Tests

```bash
cd backend
pytest -v
```

---

## Docker (Production)

```bash
# Build and start both services
docker-compose up --build

# Backend: http://localhost:8000
# Frontend: http://localhost:3000
```

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register a new user |
| POST | `/api/v1/auth/login` | Login, receive JWT |
| GET | `/api/v1/auth/me` | Get current user |
| POST | `/api/v1/projects/` | Create project |
| GET | `/api/v1/projects/` | List user projects |
| GET | `/api/v1/projects/{id}` | Get project |
| DELETE | `/api/v1/projects/{id}` | Delete project |
| POST | `/api/v1/projects/{id}/upload` | Upload blueprint PDF/image |
| POST | `/api/v1/projects/{id}/takeoff` | Run AI takeoff |
| POST | `/api/v1/projects/{id}/estimate` | Compute cost estimate |
| POST | `/api/v1/projects/{id}/proposal` | Generate PDF proposal |
| POST | `/api/v1/billing/checkout` | Create Stripe Checkout session |
| POST | `/api/v1/billing/webhook` | Stripe webhook handler |

---

## Subscription Tiers

| Plan | Price | Features |
|------|-------|----------|
| Free | $0 | 3 projects/month, basic takeoff |
| Starter | $49/mo | 10 projects, PDF proposals |
| Pro | $149/mo | Unlimited, live supplier pricing |
| Agency | $399/mo | Team accounts, white-label, API |

---

## Deployment

### Backend → Render

1. Connect your GitHub repo to Render.
2. Set environment variables from `.env.example`.
3. Build command: `pip install -r requirements.txt`
4. Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`

### Frontend → Vercel

1. Connect your GitHub repo to Vercel.
2. Set `REACT_APP_API_URL` to your Render backend URL.
3. Vercel auto-detects Create React App and deploys.

### Stripe Webhooks

1. In Stripe Dashboard → Webhooks, add your backend URL: `https://your-backend.render.com/api/v1/billing/webhook`
2. Subscribe to events: `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`
3. Copy the webhook signing secret → `STRIPE_WEBHOOK_SECRET` env var.

---

## Replacing the Mock AI Model

The YOLO model is currently mocked in `backend/app/services/ml/model.py`.

To use a real trained model:

```python
# In backend/app/services/ml/model.py
from ultralytics import YOLO

_model = YOLO("weights/bidwise_yolov8.pt")

def run_inference(image: Image.Image, page: int = 0) -> List[dict]:
    results = _model(image)
    detections = []
    for box in results[0].boxes:
        detections.append({
            "id": str(uuid.uuid4()),
            "label": _model.names[int(box.cls)],
            "confidence": float(box.conf),
            "bbox": box.xyxyn[0].tolist(),  # normalised [x1,y1,x2,y2]
            "page": page,
        })
    return detections
```

See `ml-training/` (coming soon) for dataset preparation and training scripts.

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description |
|----------|-------------|
| `SECRET_KEY` | JWT signing key |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_KEY` | Supabase service role key |
| `AWS_ACCESS_KEY_ID` | AWS credentials |
| `AWS_SECRET_ACCESS_KEY` | AWS credentials |
| `S3_BUCKET` | S3 bucket name |
| `OPENAI_API_KEY` | OpenAI API key |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `STRIPE_STARTER_PRICE_ID` | Stripe price ID for Starter plan |
| `STRIPE_PRO_PRICE_ID` | Stripe price ID for Pro plan |
| `STRIPE_AGENCY_PRICE_ID` | Stripe price ID for Agency plan |

### Frontend (`frontend/.env.local`)

| Variable | Description |
|----------|-------------|
| `REACT_APP_API_URL` | Backend API base URL |
| `REACT_APP_STRIPE_STARTER_PRICE_ID` | For client-side Stripe redirect |
| `REACT_APP_STRIPE_PRO_PRICE_ID` | For client-side Stripe redirect |
| `REACT_APP_STRIPE_AGENCY_PRICE_ID` | For client-side Stripe redirect |

---

## License

MIT — see [LICENSE](LICENSE)
