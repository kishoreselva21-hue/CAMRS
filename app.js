/**
 * SaralEMI UI Controller
 */

let activeSessionUserId = null;
let selectedRole = 'borrower';
let activeScenario = 'steady';
let historyChart = null;
let projectionChart = null;

const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

document.addEventListener('DOMContentLoaded', () => {
  bindAuthEvents();
  bindBorrowerEvents();
  bindLenderEvents();
});

/* ==================== AUTHENTICATION ==================== */
function bindAuthEvents() {
  const btnLogin = document.getElementById('btn-mode-login');
  const btnRegister = document.getElementById('btn-mode-register');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  const cardBorrower = document.getElementById('role-card-borrower');
  const cardLender = document.getElementById('role-card-lender');
  const borrowerSetup = document.getElementById('borrower-setup-fields');
  const lenderSetup = document.getElementById('lender-setup-fields');

  const syncRoleCards = () => {
    cardBorrower.classList.toggle('active', selectedRole === 'borrower');
    cardLender.classList.toggle('active', selectedRole === 'lender');
    borrowerSetup.classList.toggle('hidden', selectedRole !== 'borrower');
    lenderSetup.classList.toggle('hidden', selectedRole !== 'lender');
    document.getElementById('reg-name-label').textContent =
      selectedRole === 'lender' ? 'Bank / Lender Organization Name' : 'Your Full Name';
  };

  btnLogin.addEventListener('click', () => {
    btnLogin.classList.add('active');
    btnRegister.classList.remove('active');
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
  });

  btnRegister.addEventListener('click', () => {
    btnRegister.classList.add('active');
    btnLogin.classList.remove('active');
    registerForm.classList.remove('hidden');
    loginForm.classList.add('hidden');
    syncRoleCards();
  });

  cardBorrower.addEventListener('click', () => {
    selectedRole = 'borrower';
    syncRoleCards();
  });

  cardLender.addEventListener('click', () => {
    selectedRole = 'lender';
    syncRoleCards();
  });

  const regSal = document.getElementById('reg-salary');
  regSal.addEventListener('input', () => {
    const cap = Math.round((Number(regSal.value) || 0) * 0.4);
    document.getElementById('reg-emi-hint').textContent = `Safe total EMI cap (40% of salary): ${fmt(cap)}/mo`;
  });

  // Quick demo presets
  document.getElementById('fill-demo-borrower').addEventListener('click', () => {
    selectedRole = 'borrower';
    syncRoleCards();
    document.getElementById('login-email').value = 'ravi@demo.com';
    document.getElementById('login-password').value = '123';
  });

  document.getElementById('fill-demo-lender-1').addEventListener('click', () => {
    selectedRole = 'lender';
    syncRoleCards();
    document.getElementById('login-email').value = 'janata@demo.com';
    document.getElementById('login-password').value = '123';
  });

  document.getElementById('fill-demo-lender-2').addEventListener('click', () => {
    selectedRole = 'lender';
    syncRoleCards();
    document.getElementById('login-email').value = 'apex@demo.com';
    document.getElementById('login-password').value = '123';
  });

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const pass = document.getElementById('login-password').value;
    const user = window.saralEngine.login(email, pass, selectedRole);
    if (!user) {
      alert('Invalid login credentials for the selected role.');
      return;
    }
    openSession(user.id);
  });

  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      const created = window.saralEngine.register({
        name: document.getElementById('reg-name').value,
        email: document.getElementById('reg-email').value,
        password: document.getElementById('reg-password').value,
        role: selectedRole,
        lenderCode: document.getElementById('reg-lender-code').value,
        monthlySalary: document.getElementById('reg-salary').value,
        monthlyExpenses: document.getElementById('reg-expenses').value,
        firstLoanAmount: document.getElementById('reg-loan').value,
        firstLoanEmi: document.getElementById('reg-emi').value,
        initialLenderCode: document.getElementById('reg-lender-code-input').value
      });
      registerForm.reset();
      openSession(created.id);
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('btn-logout').addEventListener('click', () => {
    activeSessionUserId = null;
    document.getElementById('app-wrapper').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
  });
}

function openSession(userId) {
  activeSessionUserId = userId;
  const user = window.saralEngine.getUserById(userId);
  if (!user) return;

  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-wrapper').classList.remove('hidden');
  document.getElementById('nav-user-greeting').textContent = `Hi, ${user.name}`;

  const codePill = document.getElementById('nav-lender-code');
  if (user.role === 'borrower') {
    document.getElementById('nav-role-tag').textContent = 'Borrower Account';
    codePill.classList.add('hidden');
    document.getElementById('borrower-dashboard').classList.remove('hidden');
    document.getElementById('lender-dashboard').classList.add('hidden');
    renderBorrowerDashboard();
  } else {
    document.getElementById('nav-role-tag').textContent = 'Lender Account';
    codePill.textContent = `Code: ${user.lenderCode}`;
    codePill.classList.remove('hidden');
    document.getElementById('lender-dashboard').classList.remove('hidden');
    document.getElementById('borrower-dashboard').classList.add('hidden');
    renderLenderDashboard();
  }
}

/* ==================== BORROWER EVENTS & RENDERING ==================== */
function bindBorrowerEvents() {
  const salInp = document.getElementById('inp-salary');
  const expInp = document.getElementById('inp-expenses');
  const emiInp = document.getElementById('inp-emi');

  const refreshLiveCalc = () => {
    const borrower = window.saralEngine.getUserById(activeSessionUserId);
    if (!borrower || borrower.role !== 'borrower') return;
    const prev = window.saralEngine.previewMonth(
      borrower,
      Number(salInp.value) || 0,
      Number(expInp.value) || 0,
      Number(emiInp.value) || 0
    );
    document.getElementById('calc-surplus').textContent = fmt(prev.surplus);
    const sign = prev.bufferChange > 0 ? '+' : '';
    document.getElementById('calc-buffer-change').textContent = `${sign}${fmt(prev.bufferChange)}`;
    document.getElementById('calc-plain-message').textContent = prev.note;
  };

  salInp.addEventListener('input', refreshLiveCalc);
  expInp.addEventListener('input', refreshLiveCalc);
  emiInp.addEventListener('input', refreshLiveCalc);

  document.getElementById('monthly-entry-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const borrower = window.saralEngine.getUserById(activeSessionUserId);
    const nextIdx = borrower.history.length + 1;
    window.saralEngine.commitMonth(borrower.id, {
      monthLabel: document.getElementById('inp-month').value.trim() || `Month ${nextIdx}`,
      salary: Number(salInp.value),
      expenses: Number(expInp.value),
      targetEmi: Number(emiInp.value)
    });
    renderBorrowerDashboard();
  });

  // Link to lender via code/name
  document.getElementById('link-lender-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('inp-lender-lookup');
    try {
      window.saralEngine.linkBorrowerToLender(activeSessionUserId, input.value);
      input.value = '';
      renderBorrowerDashboard();
    } catch (err) {
      alert(err.message);
    }
  });

  // Add new loan
  document.getElementById('add-loan-form').addEventListener('submit', (e) => {
    e.preventDefault();
    window.saralEngine.addLoan(activeSessionUserId, {
      title: document.getElementById('loan-title').value,
      lenderId: document.getElementById('loan-lender-select').value || null,
      originalPrincipal: document.getElementById('loan-principal').value,
      monthlyEmi: document.getElementById('loan-emi').value
    });
    document.getElementById('loan-title').value = '';
    renderBorrowerDashboard();
  });

  // 6-Month scenario buttons
  document.querySelectorAll('.scenario-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.scenario-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeScenario = btn.dataset.scenario;
      const borrower = window.saralEngine.getUserById(activeSessionUserId);
      renderSixMonthStrategy(borrower);
    });
  });
}

function renderBorrowerDashboard() {
  const b = window.saralEngine.getUserById(activeSessionUserId);
  if (!b) return;

  const activeEmi = window.saralEngine.getTotalActiveEmi(b);
  const activeDebt = window.saralEngine.getTotalRemainingDebt(b);
  const activeCount = b.loans.filter((l) => l.status !== 'PAID OFF').length;
  const paidCount = b.loans.filter((l) => l.status === 'PAID OFF').length;
  const estSurplus = b.monthlySalary - b.monthlyExpenses;
  const safeCap = Math.round(b.monthlySalary * 0.4);

  document.getElementById('b-heading').textContent = `Welcome, ${b.name}`;

  // Summary cards
  document.getElementById('card-buffer').textContent = fmt(b.bufferBalance);
  const covMonths = activeEmi > 0 ? (b.bufferBalance / activeEmi).toFixed(1) : '∞';
  document.getElementById('card-buffer-months').textContent =
    activeEmi > 0 ? `Covers ${covMonths} months of active EMI` : 'No active EMI burden right now';

  document.getElementById('card-active-debt').textContent = fmt(activeDebt);
  document.getElementById('card-loan-counts').textContent = `${activeCount} active • ${paidCount} paid off`;

  document.getElementById('card-total-emi').textContent = fmt(activeEmi);
  document.getElementById('card-safe-emi').textContent = `Safe cap (40%): ${fmt(safeCap)}/mo`;

  document.getElementById('card-est-surplus').textContent = fmt(estSurplus);
  document.getElementById('card-surplus-note').textContent =
    `${fmt(b.monthlySalary)} salary − ${fmt(b.monthlyExpenses)} expenses`;

  // Form defaults
  document.getElementById('inp-month').value = `Month ${b.history.length + 1}`;
  document.getElementById('inp-salary').value = b.monthlySalary;
  document.getElementById('inp-expenses').value = b.monthlyExpenses;
  document.getElementById('inp-emi').value = activeEmi;
  document.getElementById('inp-salary').dispatchEvent(new Event('input'));

  // Available lenders hint + linked lenders list + loan lender dropdown
  const allLenders = window.saralEngine.getLenders();
  document.getElementById('available-lenders-hint').innerHTML = allLenders.length
    ? 'Available Lender Codes: ' +
      allLenders.map((l) => `<strong>${l.lenderCode}</strong> (${l.name})`).join(' • ')
    : 'No lender accounts registered yet.';

  const lenderSelect = document.getElementById('loan-lender-select');
  lenderSelect.innerHTML =
    '<option value="">Personal / Unlinked</option>' +
    b.linkedLenderIds
      .map((lid) => {
        const l = window.saralEngine.getUserById(lid);
        return l ? `<option value="${l.id}">${l.name} (${l.lenderCode})</option>` : '';
      })
      .join('');

  const linkedBox = document.getElementById('linked-lenders-list');
  if (!b.linkedLenderIds.length) {
    linkedBox.innerHTML = `<div class="linked-item"><span>No lenders linked yet. Enter a Lender Code above to connect.</span></div>`;
  } else {
    linkedBox.innerHTML = b.linkedLenderIds
      .map((lid) => {
        const l = window.saralEngine.getUserById(lid);
        if (!l) return '';
        const debtWithLender = b.loans
          .filter((ln) => ln.lenderId === l.id && ln.status !== 'PAID OFF')
          .reduce((s, ln) => s + ln.remainingPrincipal, 0);
        return `
          <div class="linked-item">
            <div>
              <strong>${l.name}</strong> <span class="code-pill">${l.lenderCode}</span><br>
              <small style="color:#64748b;">Debt with lender: ${fmt(debtWithLender)}</small>
            </div>
            <button type="button" class="btn-danger-mini" onclick="handleUnlink('${l.id}')">Unlink</button>
          </div>
        `;
      })
      .join('');
  }

  // Loans table
  const loansBody = document.getElementById('borrower-loans-body');
  if (!b.loans.length) {
    loansBody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#64748b;padding:20px;">No loans in your account. Use "+ Add New Loan to Account" above to add one.</td></tr>`;
  } else {
    loansBody.innerHTML = b.loans
      .map((loan) => {
        const lender = loan.lenderId ? window.saralEngine.getUserById(loan.lenderId) : null;
        const badgeClass =
          loan.status === 'PAID OFF'
            ? 'badge-paid'
            : loan.status === 'PAUSED'
            ? 'badge-paused'
            : 'badge-active';
        return `
          <tr>
            <td><strong>${loan.title}</strong></td>
            <td>${lender ? `${lender.name} (${lender.lenderCode})` : 'Unlinked'}</td>
            <td>${fmt(loan.originalPrincipal)}</td>
            <td><strong>${fmt(loan.remainingPrincipal)}</strong></td>
            <td>${loan.status === 'PAID OFF' ? '₹0' : fmt(loan.monthlyEmi)}</td>
            <td><span class="badge ${badgeClass}">${loan.status}</span></td>
            <td>
              <div class="action-group">
                ${
                  loan.status !== 'PAID OFF'
                    ? `<button type="button" class="btn-mini" onclick="handlePayOffLoan('${loan.id}')">Mark Paid Off</button>`
                    : ''
                }
                <button type="button" class="btn-danger-mini" onclick="handleRemoveLoan('${loan.id}')">Remove</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  renderHistoryChart(b.history);
  renderSixMonthStrategy(b);
  renderHistoryTable(b.history);
}

window.handleUnlink = (lenderId) => {
  window.saralEngine.unlinkBorrowerFromLender(activeSessionUserId, lenderId);
  renderBorrowerDashboard();
};

window.handlePayOffLoan = (loanId) => {
  window.saralEngine.payOffLoan(activeSessionUserId, loanId);
  renderBorrowerDashboard();
};

window.handleRemoveLoan = (loanId) => {
  window.saralEngine.removeLoan(activeSessionUserId, loanId);
  renderBorrowerDashboard();
};

function renderSixMonthStrategy(borrower) {
  const { rows, takeaway } = window.saralEngine.projectSixMonths(borrower, activeScenario);
  document.getElementById('strategy-takeaway').textContent = takeaway;

  const tbody = document.getElementById('six-month-table-body');
  tbody.innerHTML = rows
    .map(
      (r) => `
      <tr>
        <td><strong>${r.label}</strong></td>
        <td>${fmt(r.salary)}</td>
        <td>${fmt(r.surplus)}</td>
        <td>${fmt(r.emiCovered)}</td>
        <td><strong>${fmt(r.buffer)}</strong></td>
        <td>${fmt(r.debtLeft)}</td>
      </tr>
    `
    )
    .join('');

  const ctx = document.getElementById('sixMonthProjectionChart').getContext('2d');
  if (projectionChart) projectionChart.destroy();

  projectionChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: rows.map((r) => r.label),
      datasets: [
        {
          label: 'Projected Buffer (₹)',
          data: rows.map((r) => r.buffer),
          borderColor: '#059669',
          backgroundColor: 'rgba(5, 150, 105, 0.14)',
          fill: true,
          tension: 0.3,
          borderWidth: 3
        },
        {
          label: 'Projected Debt Left (₹)',
          data: rows.map((r) => r.debtLeft),
          borderColor: '#2563eb',
          backgroundColor: 'transparent',
          tension: 0.3,
          borderWidth: 2.5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { beginAtZero: true } }
    }
  });
}

function renderHistoryChart(history) {
  const ctx = document.getElementById('borrowerHistoryChart').getContext('2d');
  if (historyChart) historyChart.destroy();

  historyChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: history.length ? history.map((h) => h.month) : ['Start'],
      datasets: [
        {
          label: 'Surplus (₹)',
          data: history.length ? history.map((h) => h.surplus) : [0],
          backgroundColor: 'rgba(37, 99, 235, 0.25)',
          borderColor: '#2563eb',
          borderWidth: 2,
          borderRadius: 6
        },
        {
          label: 'Buffer Reserve (₹)',
          data: history.length ? history.map((h) => h.bufferAfter) : [0],
          type: 'line',
          borderColor: '#059669',
          backgroundColor: '#059669',
          borderWidth: 3,
          tension: 0.3
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { beginAtZero: true } }
    }
  });
}

function renderHistoryTable(history) {
  const tbody = document.getElementById('borrower-history-body');
  if (!history.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:#64748b;padding:20px;">No monthly records yet.</td></tr>`;
    return;
  }
  tbody.innerHTML = [...history]
    .reverse()
    .map((h) => {
      const sign = h.bufferChange > 0 ? '+' : '';
      return `
        <tr>
          <td><strong>${h.month}</strong></td>
          <td>${fmt(h.salary)}</td>
          <td>${fmt(h.expenses)}</td>
          <td><strong>${fmt(h.surplus)}</strong></td>
          <td>${fmt(h.targetEmi)}</td>
          <td><strong>${sign}${fmt(h.bufferChange)}</strong></td>
          <td>${fmt(h.paid)}</td>
          <td><strong>${fmt(h.bufferAfter)}</strong></td>
          <td>${h.note}</td>
        </tr>
      `;
    })
    .join('');
}

/* ==================== LENDER DASHBOARD ==================== */
function bindLenderEvents() {
  // Handled dynamically via inline controls for clean multi-borrower updates
}

function renderLenderDashboard() {
  const lender = window.saralEngine.getUserById(activeSessionUserId);
  if (!lender) return;

  document.getElementById('l-heading').textContent = lender.name;
  document.getElementById('l-subheading').textContent =
    `Share Lender Code "${lender.lenderCode}" with borrowers so they can link to your portfolio.`;
  document.getElementById('l-code-badge').textContent = `Lender Code: ${lender.lenderCode}`;

  const allBorrowers = window.saralEngine.getBorrowers();
  const linkedBorrowers = allBorrowers.filter(
    (b) => b.linkedLenderIds.includes(lender.id) || b.loans.some((ln) => ln.lenderId === lender.id)
  );

  const linkedRows = [];
  let totalLinkedDebt = 0;
  let paidLoansCount = 0;

  linkedBorrowers.forEach((b) => {
    const bLoans = b.loans.filter((ln) => ln.lenderId === lender.id || b.linkedLenderIds.includes(lender.id));
    if (!bLoans.length) {
      linkedRows.push({ borrower: b, loan: null });
    } else {
      bLoans.forEach((ln) => {
        if (ln.status === 'PAID OFF') paidLoansCount += 1;
        else totalLinkedDebt += Number(ln.remainingPrincipal || 0);
        linkedRows.push({ borrower: b, loan: ln });
      });
    }
  });

  const totalBuffer = linkedBorrowers.reduce((s, b) => s + b.bufferBalance, 0);

  document.getElementById('l-linked-borrowers').textContent = linkedBorrowers.length;
  document.getElementById('l-linked-debt').textContent = fmt(totalLinkedDebt);
  document.getElementById('l-linked-buffer').textContent = fmt(totalBuffer);
  document.getElementById('l-paid-loans').textContent = paidLoansCount;

  const tbody = document.getElementById('lender-loans-body');
  if (!linkedRows.length) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#64748b;padding:24px;">No borrowers linked to <strong>${lender.lenderCode}</strong> yet. Create or log into a borrower account and link using code <strong>${lender.lenderCode}</strong>.</td></tr>`;
    return;
  }

  tbody.innerHTML = linkedRows
    .map(({ borrower, loan }) => {
      if (!loan) {
        return `
          <tr>
            <td><strong>${borrower.name}</strong><br><small style="color:#64748b;">${borrower.email}</small></td>
            <td><em>No loan yet</em></td>
            <td>${fmt(borrower.monthlySalary)}</td>
            <td>₹0</td>
            <td>₹0</td>
            <td><strong>${fmt(borrower.bufferBalance)}</strong></td>
            <td><span class="badge badge-active">LINKED</span></td>
            <td>—</td>
          </tr>
        `;
      }

      const badgeClass =
        loan.status === 'PAID OFF'
          ? 'badge-paid'
          : loan.status === 'PAUSED'
          ? 'badge-paused'
          : 'badge-active';

      return `
        <tr>
          <td><strong>${borrower.name}</strong><br><small style="color:#64748b;">${borrower.email}</small></td>
          <td><strong>${loan.title}</strong></td>
          <td>${fmt(borrower.monthlySalary)}</td>
          <td><input type="number" style="width:105px;padding:5px 7px;" id="rem-${borrower.id}-${loan.id}" value="${loan.remainingPrincipal}" min="0" step="500" /></td>
          <td><input type="number" style="width:90px;padding:5px 7px;" id="emi-${borrower.id}-${loan.id}" value="${loan.monthlyEmi}" min="0" step="100" /></td>
          <td><strong>${fmt(borrower.bufferBalance)}</strong></td>
          <td>
            <select style="width:115px;padding:5px 7px;" id="st-${borrower.id}-${loan.id}">
              <option value="ACTIVE" ${loan.status === 'ACTIVE' ? 'selected' : ''}>ACTIVE</option>
              <option value="PAUSED" ${loan.status === 'PAUSED' ? 'selected' : ''}>PAUSED</option>
              <option value="PAID OFF" ${loan.status === 'PAID OFF' ? 'selected' : ''}>PAID OFF</option>
            </select>
            <span class="badge ${badgeClass}" style="margin-left:4px;">${loan.status}</span>
          </td>
          <td>
            <button type="button" class="btn-mini" onclick="handleLenderSave('${borrower.id}', '${loan.id}')">Save Update</button>
          </td>
        </tr>
      `;
    })
    .join('');
}

window.handleLenderSave = (borrowerId, loanId) => {
  const remainingPrincipal = document.getElementById(`rem-${borrowerId}-${loanId}`).value;
  const monthlyEmi = document.getElementById(`emi-${borrowerId}-${loanId}`).value;
  const status = document.getElementById(`st-${borrowerId}-${loanId}`).value;

  window.saralEngine.lenderUpdateLoan(borrowerId, loanId, {
    status,
    remainingPrincipal,
    monthlyEmi
  });
  renderLenderDashboard();
};