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

## Data
The SQLite database is created at `backend/expos.db` and seeded automatically on first API startup. Restarting the backend preserves created RFQs and messages.
