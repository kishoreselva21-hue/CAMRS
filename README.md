
#SaralEMI / CAMRS — Cash-Flow Adaptive Microfinance Repayment System

A lightweight, zero-backend web application demonstrating a Cash-Flow Adaptive Microfinance Repayment System. Designed for micro-entrepreneurs, street vendors, and seasonal workers with fluctuating incomes, the platform replaces rigid fixed-EMI penalties with a Dynamic Safety Buffer Pool, multi-lender network linking, full loan lifecycle tracking, and 6-month cash-flow projections.

Core Features

Dual Role Authentication (Sign In & Sign Up): Create new Borrower or Lender accounts locally or log in with pre-seeded demo credentials.

Dynamic Safety Buffer Engine: Automatically saves 50% of excess surplus during high-earning months into a Buffer Pool Reserve and draws down from that reserve during low-income months to cover EMI shortfalls without triggering defaults.

Many-to-Many Lender ↔ Borrower Linking: Lenders generate unique network codes (e.g., JANATA-01, APEX-02). Borrowers link to one or multiple lenders via code, while lenders track and manage linked loans in real time.

Full Loan Lifecycle Management: Add multiple loans, mark loans as PAID OFF (automatically freeing up monthly EMI obligations), pause/update loan terms from the lender side, or remove completed loans.

6-Month EMI Strategy & Projections: Interactive forward projection across Steady, Festival (+20% Boost), and Monsoon (-25% Dip) scenarios using Chart.js.

Project Structure

CAMRS/
├── index.html   # Dual-portal UI (Auth, Borrower Dashboard, Lender Risk Dashboard)
├── styles.css   # Responsive fintech styling, cards, tables, and status badges
├── engine.js    # localStorage persistence, buffer math, loan states & 6M projections
├── app.js       # Event listeners, live calculation previews & Chart.js rendering
└── README.md    # Project documentation and setup guide


How the Buffer Math Works

For any billing cycle $t$:

Net Cash-Flow Surplus:


$$\text{Surplus}_t = \text{Inflow}_t - \text{Outflow}_t$$

Safe EMI Benchmark: Recommended total monthly EMI is benchmarked at 40% of monthly income ($0.40 \times \text{Inflow}_t$).

Dynamic Buffer Rules (against Target EMI $E_t$ and prior buffer $B_{t-1}$):

Good Month ($\text{Surplus}_t > E_t$): 50% of extra cash above $E_t$ is added to the Safety Buffer ($\Delta B_t = +0.50 \times (\text{Surplus}_t - E_t)$); the borrower keeps the remaining 50%.

Exact Match ($\text{Surplus}_t = E_t$): Full EMI is paid; buffer remains unchanged.

Slow Month ($\text{Surplus}_t < E_t$): The shortfall ($\text{Gap}_t = E_t - \max(0, \text{Surplus}_t)$) is automatically paid out of the Safety Buffer ($\Delta B_t = -\min(B_{t-1}, \text{Gap}_t)$) so the borrower avoids default.

Running Locally on Windows (CMD)

No Node.js build tools or external databases are required—everything runs locally via Python's built-in HTTP server and browser localStorage.

Open Command Prompt (cmd) inside your project folder (C:\Users\MSI\Desktop\CAMRS).

Start the local server:

python -m http.server 8000


Open your browser and navigate to:

http://localhost:8000


Press Ctrl + C in CMD when you want to stop the server.

Pre-Seeded Demo Accounts

Role

Name

Email / Login ID

Password

Lender Code

Borrower

Ravi Kumar

ravi@demo.com

123

Linked to JANATA-01

Lender 1

Janata Microfinance Bank

janata@demo.com

123

JANATA-01

Lender 2

Apex Rural Credit Co-op

apex@demo.com

123

APEX-02

(Tip: To reset all saved accounts and transactions back to the initial demo state, open Browser DevTools (F12) → Application → Local Storage → delete saral_emi_v2_state and refresh.)
