# ExpOS marketplace

Use [MARKETPLACE.md](MARKETPLACE.md) for Supabase setup, deployment, tests and the current application. The historical investor demo notes below apply only to the original standalone prototype. Demo credentials do not work in this app.

---

# ExpOS

ExpOS is an investor-demo global trade intelligence and B2B marketplace. All users, businesses, trade metrics and market activity are fictional and labeled as synthetic.

## Prerequisites
- Windows 10/11
- Python 3.11 or newer
- Node.js 20 or newer

## Setup
```bat
setup.bat
```

Or manually:
```bat
python -m venv .venv
.venv\Scripts\activate
pip install -r backend\requirements.txt
cd frontend
npm install
cd ..
```

## Start
```bat
start.bat
```

- Website: http://localhost:5173
- API: http://localhost:8000
- Swagger: http://localhost:8000/docs

## Demo accounts
| Role | Email | Password |
|---|---|---|
| Buyer | buyer@expos.demo | buyer123 |
| Supplier | supplier@expos.demo | supplier123 |
| Administrator | admin@expos.demo | admin123 |

## Vercel demo

Run these commands from the repository root so Vercel includes both the frontend and the FastAPI function.

```powershell
npx.cmd --yes vercel@69.10.0 login
npx.cmd --yes vercel@69.10.0 deploy --yes
```

Check the preview by signing in as the demo buyer and refreshing a dashboard page. To publish, run `npx.cmd --yes vercel@69.10.0 deploy --prod --yes` from the same directory.

On Vercel each Python process seeds its own temporary SQLite database and generates a signing key by default. Requests reaching another process can lose changes or require another login. Use synthetic data only. The demo includes public administrator credentials. For persistent use, migrate to a shared database, configure a stable private JWT_SECRET, and restrict access to demo accounts.

## Data
The SQLite database is created at `backend/expos.db` and seeded automatically on first API startup. Restarting the backend preserves created RFQs and messages.
