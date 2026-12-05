# Freight RFQs

A small FastAPI and React app for collecting freight quotes. A buyer creates a request for quotation (RFQ), suppliers submit prices, and the auction can extend when a qualifying quote comes in near closing time.

## Live demo

- [Freight RFQs](https://british-auction-rfq-gamma.vercel.app/)
- [API docs](https://british-auction-rfq-p1ju.onrender.com/docs)

The app runs on Vercel, with FastAPI on Render and PostgreSQL on Neon. The backend can take about a minute to wake up after inactivity.

## Try the Delhi–Bengaluru demo locally

From the project root, start the backend with a separate SQLite demo database. The seed script replaces the contents of that database each time you run it.

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL=sqlite:///./rfq-demo.db
python seed_data.py
uvicorn app.main:app --reload
```

In another terminal, start the frontend from the project root.

```bash
cd frontend
npm ci
npm run dev
```

1. Open [the app](http://localhost:5173) and switch to **Supplier View**.
2. Open `RFQ-DEL-BLR-404` and click **Start last-minute demo**. The best quote starts at ₹54,000.
3. Submit a ₹55,000 quote from a new supplier. The lowest bidder stays the same and the deadline stays put.
4. Submit a revised ₹53,000 quote under the same supplier name. That supplier becomes L1 and the deadline moves by five minutes. The activity log shows why.

For these totals, enter the full amount as freight charges and set the origin and destination charges to zero.

## How bidding works

The ranking uses each supplier’s lowest quote. When prices tie, the earlier quote wins. The buyer chooses what can extend the auction near closing time: any quote, any change in supplier ranking, or a change in the lowest bidder (L1). The buyer also sets a latest closing time, so extensions stop at a known cutoff.

Buyer and Supplier are demo views. There are no separate accounts. The backend evaluates bids and deadlines. The frontend polls for updates.

## Code and tests

- `backend/app/auction_engine.py` ranks quotes and applies the extension rules.
- `backend/app/main.py` saves RFQs, bids, and activity logs.
- `frontend/src/components` contains the auction list, detail screen, and forms.

From `backend`, install the test dependencies with `./venv/bin/python -m pip install -r requirements-dev.txt`, then run `./venv/bin/python -m pytest -q`. The tests use a temporary SQLite database. See [the design notes](HLD.md) and [the database schema](SCHEMA_DESIGN.md) for more detail.
