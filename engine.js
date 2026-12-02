/**
 * SaralEMI Engine v2.0
 * - Multi-user accounts (Borrowers & Lenders with Lender Codes)
 * - Many-to-many linking between Lenders and Borrowers (explicit link only)
 * - Add / Pay Off / Remove loans per borrower
 * - Lender ability to update loan status, EMI, or remaining balance
 * - 6-month EMI strategy & cash-flow projections
 */

const STORAGE_KEY_V2 = 'saral_emi_v2_state';

const SEED_STATE = {
  users: [
    {
      id: 'u_ravi',
      name: 'Ravi Kumar',
      email: 'ravi@demo.com',
      password: '123',
      role: 'borrower',
      monthlySalary: 26000,
      monthlyExpenses: 14000,
      bufferBalance: 3500,
      linkedLenderIds: ['u_bank1'],
      loans: [
        {
          id: 'ln_101',
          title: 'Vegetable Stall Expansion',
          lenderId: 'u_bank1',
          originalPrincipal: 45000,
          remainingPrincipal: 32000,
          monthlyEmi: 4000,
          status: 'ACTIVE'
        },
        {
          id: 'ln_102',
          title: 'Two-Wheeler Delivery Loan',
          lenderId: null,
          originalPrincipal: 20000,
          remainingPrincipal: 0,
          monthlyEmi: 2500,
          status: 'PAID OFF'
        }
      ],
      history: [
        {
          month: 'Month 1',
          salary: 31000,
          expenses: 15000,
          surplus: 16000,
          targetEmi: 4000,
          bufferChange: 6000,
          paid: 4000,
          bufferAfter: 6000,
          note: 'Peak month: +₹6,000 added to buffer'
        },
        {
          month: 'Month 2',
          salary: 16500,
          expenses: 15000,
          surplus: 1500,
          targetEmi: 4000,
          bufferChange: -2500,
          paid: 4000,
          bufferAfter: 3500,
          note: 'Slow month: buffer covered ₹2,500 gap'
        }
      ]
    },
    {
      id: 'u_bank1',
      name: 'Janata Microfinance Bank',
      email: 'janata@demo.com',
      password: '123',
      role: 'lender',
      lenderCode: 'JANATA-01'
    },
    {
      id: 'u_bank2',
      name: 'Apex Rural Credit Co-op',
      email: 'apex@demo.com',
      password: '123',
      role: 'lender',
      lenderCode: 'APEX-02'
    }
  ]
};

class SaralEngine {
  constructor() {
    this.state = this.loadState();
  }

  loadState() {
    const raw = localStorage.getItem(STORAGE_KEY_V2);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch (err) {
        console.warn('Resetting corrupted state');
      }
    }
    const copy = structuredClone(SEED_STATE);
    this.saveState(copy);
    return copy;
  }

  saveState(next = this.state) {
    localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(next));
  }

  getUserById(id) {
    return this.state.users.find((u) => u.id === id) || null;
  }

  getLenders() {
    return this.state.users.filter((u) => u.role === 'lender');
  }

  getBorrowers() {
    return this.state.users.filter((u) => u.role === 'borrower');
  }

  login(email, password, role) {
    const clean = email.trim().toLowerCase();
    return (
      this.state.users.find(
        (u) => u.email.toLowerCase() === clean && u.password === password && u.role === role
      ) || null
    );
  }

  register({
    name,
    email,
    password,
    role,
    lenderCode,
    monthlySalary,
    monthlyExpenses,
    firstLoanAmount,
    firstLoanEmi,
    initialLenderCode
  }) {
    const cleanEmail = email.trim().toLowerCase();
    if (this.state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error('This email already exists. Please use Existing Login.');
    }

    if (role === 'lender') {
      const code = (lenderCode || '').trim().toUpperCase();
      if (!code) {
        throw new Error('Please enter a Lender Network Code (e.g., METRO-09).');
      }
      if (this.state.users.some((u) => u.role === 'lender' && u.lenderCode === code)) {
        throw new Error('That Lender Code is already taken. Pick another code.');
      }
      const lenderUser = {
        id: 'u_' + Date.now(),
        name: name.trim(),
        email: cleanEmail,
        password,
        role: 'lender',
        lenderCode: code
      };
      this.state.users.push(lenderUser);
      this.saveState();
      return lenderUser;
    }

    // Borrower account
    const linkedLenderIds = [];
    let linkedLenderIdForLoan = null;
    if (initialLenderCode && initialLenderCode.trim()) {
      const matched = this.findLenderByCodeOrName(initialLenderCode.trim());
      if (matched) {
        linkedLenderIds.push(matched.id);
        linkedLenderIdForLoan = matched.id;
      }
    }

    const loanAmt = Math.max(0, Number(firstLoanAmount) || 0);
    const loanEmi = Math.max(0, Number(firstLoanEmi) || 0);
    const loans =
      loanAmt > 0
        ? [
            {
              id: 'ln_' + Date.now(),
              title: 'Initial Micro Loan',
              lenderId: linkedLenderIdForLoan,
              originalPrincipal: loanAmt,
              remainingPrincipal: loanAmt,
              monthlyEmi: loanEmi,
              status: 'ACTIVE'
            }
          ]
        : [];

    const borrowerUser = {
      id: 'u_' + Date.now(),
      name: name.trim(),
      email: cleanEmail,
      password,
      role: 'borrower',
      monthlySalary: Math.max(0, Number(monthlySalary) || 0),
      monthlyExpenses: Math.max(0, Number(monthlyExpenses) || 0),
      bufferBalance: 0,
      linkedLenderIds,
      loans,
      history: []
    };

    this.state.users.push(borrowerUser);
    this.saveState();
    return borrowerUser;
  }

  findLenderByCodeOrName(query) {
    const q = query.trim().toLowerCase();
    return this.getLenders().find(
      (l) => l.lenderCode.toLowerCase() === q || l.name.toLowerCase() === q
    );
  }

  linkBorrowerToLender(borrowerId, codeOrName) {
    const borrower = this.getUserById(borrowerId);
    if (!borrower) throw new Error('Borrower not found.');

    const lender = this.findLenderByCodeOrName(codeOrName);
    if (!lender) {
      throw new Error('No lender found with that Code or Name. Check available lender codes below.');
    }

    if (!borrower.linkedLenderIds.includes(lender.id)) {
      borrower.linkedLenderIds.push(lender.id);
      this.saveState();
    }
    return lender;
  }

  unlinkBorrowerFromLender(borrowerId, lenderId) {
    const borrower = this.getUserById(borrowerId);
    if (!borrower) return;
    borrower.linkedLenderIds = borrower.linkedLenderIds.filter((id) => id !== lenderId);
    // Unassign lender from borrower's loans if unlinked
    borrower.loans.forEach((loan) => {
      if (loan.lenderId === lenderId) loan.lenderId = null;
    });
    this.saveState();
  }

  getTotalActiveEmi(borrower) {
    return borrower.loans
      .filter((l) => l.status === 'ACTIVE' && l.remainingPrincipal > 0)
      .reduce((sum, l) => sum + Number(l.monthlyEmi || 0), 0);
  }

  getTotalRemainingDebt(borrower) {
    return borrower.loans
      .filter((l) => l.status !== 'PAID OFF')
      .reduce((sum, l) => sum + Number(l.remainingPrincipal || 0), 0);
  }

  addLoan(borrowerId, { title, lenderId, originalPrincipal, monthlyEmi }) {
    const borrower = this.getUserById(borrowerId);
    if (!borrower) return;

    const principal = Math.max(100, Number(originalPrincipal));
    const emi = Math.max(100, Number(monthlyEmi));

    borrower.loans.push({
      id: 'ln_' + Date.now(),
      title: title.trim() || 'New Loan',
      lenderId: lenderId || null,
      originalPrincipal: principal,
      remainingPrincipal: principal,
      monthlyEmi: emi,
      status: 'ACTIVE'
    });

    if (lenderId && !borrower.linkedLenderIds.includes(lenderId)) {
      borrower.linkedLenderIds.push(lenderId);
    }

    this.saveState();
    return borrower;
  }

  payOffLoan(borrowerId, loanId) {
    const borrower = this.getUserById(borrowerId);
    if (!borrower) return;

    const loan = borrower.loans.find((l) => l.id === loanId);
    if (!loan) return;

    // If borrower has enough buffer to pay off remaining balance, offer/use buffer or mark paid
    if (borrower.bufferBalance >= loan.remainingPrincipal) {
      borrower.bufferBalance -= loan.remainingPrincipal;
    }
    loan.remainingPrincipal = 0;
    loan.status = 'PAID OFF';
    this.saveState();
    return borrower;
  }

  removeLoan(borrowerId, loanId) {
    const borrower = this.getUserById(borrowerId);
    if (!borrower) return;
    borrower.loans = borrower.loans.filter((l) => l.id !== loanId);
    this.saveState();
    return borrower;
  }

  // Lender side controls on a borrower's loan
  lenderUpdateLoan(borrowerId, loanId, { status, remainingPrincipal, monthlyEmi }) {
    const borrower = this.getUserById(borrowerId);
    if (!borrower) return;
    const loan = borrower.loans.find((l) => l.id === loanId);
    if (!loan) return;

    loan.remainingPrincipal = Math.max(0, Number(remainingPrincipal));
    loan.monthlyEmi = Math.max(0, Number(monthlyEmi));
    loan.status = loan.remainingPrincipal === 0 ? 'PAID OFF' : status;

    this.saveState();
    return borrower;
  }

  previewMonth(borrower, salary, expenses, targetEmi) {
    const surplus = salary - expenses;
    const currentBuffer = borrower.bufferBalance;
    let bufferChange = 0;
    let paid = 0;
    let note = '';

    if (targetEmi <= 0) {
      bufferChange = surplus > 0 ? Math.round(surplus * 0.5) : 0;
      paid = 0;
      note =
        bufferChange > 0
          ? `No active EMI! +₹${bufferChange.toLocaleString('en-IN')} added to your Safety Buffer.`
          : 'No active EMI this month.';
    } else if (surplus > targetEmi) {
      const extra = surplus - targetEmi;
      bufferChange = Math.round(extra * 0.5);
      paid = targetEmi;
      note = `Surplus exceeds EMI by ₹${extra.toLocaleString('en-IN')}. +₹${bufferChange.toLocaleString('en-IN')} saved to Buffer; you keep the rest.`;
    } else if (surplus === targetEmi) {
      bufferChange = 0;
      paid = targetEmi;
      note = 'Surplus matches EMI exactly. Buffer stays unchanged.';
    } else {
      const cash = Math.max(0, surplus);
      const gap = targetEmi - cash;
      if (currentBuffer >= gap) {
        bufferChange = -gap;
        paid = targetEmi;
        note = `Shortfall of ₹${gap.toLocaleString('en-IN')} covered automatically by Safety Buffer! Zero missed payment.`;
      } else {
        bufferChange = -currentBuffer;
        paid = cash + currentBuffer;
        note = `Buffer used (₹${currentBuffer.toLocaleString('en-IN')}). ₹${paid.toLocaleString('en-IN')} paid; ₹${(targetEmi - paid).toLocaleString('en-IN')} deferred without penalty.`;
      }
    }

    return {
      surplus,
      bufferChange,
      paid,
      nextBuffer: Math.max(0, currentBuffer + bufferChange),
      note
    };
  }

  commitMonth(borrowerId, { monthLabel, salary, expenses, targetEmi }) {
    const borrower = this.getUserById(borrowerId);
    if (!borrower) return null;

    const calc = this.previewMonth(borrower, salary, expenses, targetEmi);
    borrower.monthlySalary = salary;
    borrower.monthlyExpenses = expenses;
    borrower.bufferBalance = calc.nextBuffer;

    // Distribute actual paid amount across ACTIVE loans proportionally/sequentially
    let remainingPayment = calc.paid;
    for (const loan of borrower.loans) {
      if (loan.status === 'ACTIVE' && loan.remainingPrincipal > 0 && remainingPayment > 0) {
        const payAmt = Math.min(loan.remainingPrincipal, loan.monthlyEmi, remainingPayment);
        loan.remainingPrincipal -= payAmt;
        remainingPayment -= payAmt;
        if (loan.remainingPrincipal === 0) {
          loan.status = 'PAID OFF';
        }
      }
    }

    borrower.history.push({
      month: monthLabel,
      salary,
      expenses,
      surplus: calc.surplus,
      targetEmi,
      bufferChange: calc.bufferChange,
      paid: calc.paid,
      bufferAfter: borrower.bufferBalance,
      note: calc.note
    });

    this.saveState();
    return borrower;
  }

  /**
   * 6-Month EMI Payment Strategy & Projections
   * scenario: 'steady' | 'boost' (+20% salary) | 'dip' (-25% salary)
   */
  projectSixMonths(borrower, scenario = 'steady') {
    const mult = scenario === 'boost' ? 1.2 : scenario === 'dip' ? 0.75 : 1.0;
    const projSalary = Math.round(borrower.monthlySalary * mult);
    const expenses = borrower.monthlyExpenses;
    const surplus = projSalary - expenses;

    let simBuffer = borrower.bufferBalance;
    let simDebt = this.getTotalRemainingDebt(borrower);
    const baseEmi = this.getTotalActiveEmi(borrower);

    const rows = [];
    for (let i = 1; i <= 6; i++) {
      const emiDue = simDebt > 0 ? Math.min(baseEmi, simDebt) : 0;
      let delta = 0;
      let covered = 0;

      if (emiDue <= 0) {
        delta = surplus > 0 ? Math.round(surplus * 0.5) : 0;
        covered = 0;
      } else if (surplus > emiDue) {
        delta = Math.round((surplus - emiDue) * 0.5);
        covered = emiDue;
      } else if (surplus === emiDue) {
        delta = 0;
        covered = emiDue;
      } else {
        const cash = Math.max(0, surplus);
        const gap = emiDue - cash;
        if (simBuffer >= gap) {
          delta = -gap;
          covered = emiDue;
        } else {
          delta = -simBuffer;
          covered = cash + simBuffer;
        }
      }

      simBuffer = Math.max(0, simBuffer + delta);
      simDebt = Math.max(0, simDebt - covered);

      rows.push({
        label: `Month +${i}`,
        salary: projSalary,
        surplus,
        emiCovered: covered,
        buffer: simBuffer,
        debtLeft: simDebt
      });
    }

    const finalRow = rows[rows.length - 1];
    const debtCleared = finalRow.debtLeft === 0;
    const takeaway = debtCleared
      ? `Under "${scenario.toUpperCase()}" (${inrPlain(projSalary)}/mo salary), all active debt is projected to be PAID OFF within 6 months with ₹${finalRow.buffer.toLocaleString('en-IN')} left in your Safety Buffer.`
      : `Under "${scenario.toUpperCase()}" (${inrPlain(projSalary)}/mo salary), your Safety Buffer reaches ₹${finalRow.buffer.toLocaleString('en-IN')} and remaining debt drops to ₹${finalRow.debtLeft.toLocaleString('en-IN')} after 6 months.`;

    return { rows, takeaway };
  }
}

function inrPlain(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN');
}

window.saralEngine = new SaralEngine();