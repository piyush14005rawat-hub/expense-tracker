const BACKEND_URL = window.CONFIG?.API_URL || "http://localhost:8081";
const API       = `${BACKEND_URL}/expense`;
const ANALYTICS = `${BACKEND_URL}/expense/analytics`;

let lineChart = null, barChart = null, donutChart = null;

// ── CLOCK ──────────────────────────────────────────────────────────────────
function updateClock() {
    const now = new Date();
    document.getElementById("navTime").innerText =
        now.toLocaleTimeString('en-IN', { hour12: false }) + " IST";
}
setInterval(updateClock, 1000);
updateClock();

// ── INIT ───────────────────────────────────────────────────────────────────
window.onload = () => {
    // Check if user is logged in
    if (!localStorage.getItem('expenseOS_logged_in')) {
        window.location.href = 'login.html';
        return;
    }
    
    // Update navbar with username
    const username = localStorage.getItem('expenseOS_username') || 'User';
    document.getElementById('navUser').innerText = username.toUpperCase();
    
    renderSalaryUI(0);
    loadAll();
};

// ── LOGOUT ─────────────────────────────────────────────────────────────────
function logout() {
    localStorage.removeItem('expenseOS_logged_in');
    localStorage.removeItem('expenseOS_username');
    window.location.href = 'login.html';
}

// ── SALARY ─────────────────────────────────────────────────────────────────
function getSalary() { return parseFloat(localStorage.getItem("monthly_salary")) || 0; }

function setSalary() {
    const val = parseFloat(document.getElementById("salaryInput").value);
    if (!val || val <= 0) return;
    localStorage.setItem("monthly_salary", val);
    document.getElementById("salaryInput").value = "";
    loadAll();
}

function changeSalary() {
    document.getElementById("salaryInfo").style.display = "none";
    document.getElementById("salarySet").style.display  = "flex";
    document.getElementById("btnChangeSalary").style.display = "none";
    document.getElementById("salaryBanner").style.display    = "none";
}

function renderSalaryUI(totalSpent) {
    const salary = getSalary();
    const info   = document.getElementById("salaryInfo");
    const set    = document.getElementById("salarySet");
    const btn    = document.getElementById("btnChangeSalary");
    const banner = document.getElementById("salaryBanner");

    if (!salary) {
        info.style.display   = "none";
        set.style.display    = "flex";
        btn.style.display    = "none";
        banner.style.display = "none";
        return;
    }

    const remaining   = salary - totalSpent;
    const pct         = Math.min((totalSpent / salary) * 100, 100);
    const now         = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysLeft    = daysInMonth - now.getDate();
    const bar         = document.getElementById("salaryBar");

    document.getElementById("salaryDisplay").innerText   = "₹" + salary.toLocaleString('en-IN');
    document.getElementById("salarySpent").innerText     = "₹" + Math.round(totalSpent).toLocaleString('en-IN');
    document.getElementById("salaryRemaining").innerText = "₹" + Math.abs(Math.round(remaining)).toLocaleString('en-IN') + (remaining < 0 ? " over" : "");
    document.getElementById("salaryPct").innerText       = Math.round(pct) + "% used";
    document.getElementById("salaryDaysLeft").innerText  = daysLeft + " days left";

    bar.style.width = pct + "%";
    if (pct >= 90)      bar.style.background = "linear-gradient(90deg,#f43f5e,#fb7185)";
    else if (pct >= 70) bar.style.background = "linear-gradient(90deg,#f59e0b,#fcd34d)";
    else                bar.style.background = "linear-gradient(90deg,#10b981,#34d399)";

    const remEl = document.getElementById("salaryRemaining");
    remEl.style.color = remaining < 0 ? "var(--red)" : pct >= 70 ? "var(--yellow)" : "var(--green)";

    info.style.display = "flex";
    set.style.display  = "none";
    btn.style.display  = "block";

    // warning banner
    banner.className = "";
    if (remaining < 0) {
        banner.style.display = "flex";
        banner.className = "critical";
        banner.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> BUDGET EXCEEDED — You have overspent by ₹${Math.abs(Math.round(remaining)).toLocaleString('en-IN')}. Immediate review required.`;
    } else if (pct >= 90) {
        banner.style.display = "flex";
        banner.className = "danger";
        banner.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> CRITICAL — Only ₹${Math.round(remaining).toLocaleString('en-IN')} remaining (${Math.round(pct)}% used). ${daysLeft} days left this month.`;
    } else if (pct >= 70) {
        banner.style.display = "flex";
        banner.className = "warn";
        banner.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> WARNING — ${Math.round(pct)}% of monthly budget used. ₹${Math.round(remaining).toLocaleString('en-IN')} left for ${daysLeft} days.`;
    } else {
        banner.style.display = "none";
    }
}

// ── LOAD ALL ───────────────────────────────────────────────────────────────
function loadAll() {
    Promise.all([
        fetch(API).then(r => r.json()),
        fetch(ANALYTICS).then(r => r.json())
    ]).then(([expRes, anaRes]) => {
        const expenses  = Array.isArray(expRes) ? expRes : (expRes.data || []);
        const analytics = anaRes.data || null;
        const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
        renderSalaryUI(totalSpent);
        renderStats(analytics);
        renderInsights(analytics, expenses);
        renderCharts(analytics, expenses);
        renderTable(expenses, analytics);
        localStorage.setItem('recent_expenses', JSON.stringify(expenses));
        renderAISuggestions(expenses, analytics);
    }).catch(err => {
        console.error("loadAll error:", err);
        fetch(API).then(r => r.json()).then(res => {
            const expenses = Array.isArray(res) ? res : (res.data || []);
            const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
            renderSalaryUI(totalSpent);
            renderStats(null);
            renderTable(expenses, null);
        });
    });
}

// ── ANIMATED COUNTER ───────────────────────────────────────────────────────
function animateCount(elId, target) {
    const el = document.getElementById(elId);
    const duration = 800;
    const start = performance.now();
    const from = parseFloat(el.innerText.replace(/[^0-9.]/g, "")) || 0;
    function step(now) {
        const p = Math.min((now - start) / duration, 1);
        const ease = 1 - Math.pow(1 - p, 3);
        el.innerText = Math.round(from + (target - from) * ease).toLocaleString('en-IN');
        if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
}

// ── STATS ──────────────────────────────────────────────────────────────────
function renderStats(a) {
    if (!a) return;
    animateCount("s-total", a.total);
    animateCount("s-count", a.count);
    animateCount("s-avg",   Math.round(a.average));
    animateCount("s-high",  a.highest);
    document.getElementById("s-high-label").innerText =
        a.spikeExpenses && a.spikeExpenses.length > 0
            ? `${a.spikeExpenses.length} spike(s) detected`
            : "No spikes detected";
}

// ── AI INSIGHTS ────────────────────────────────────────────────────────────
function renderInsights(a, expenses) {
    const card = document.getElementById("insightCard");
    const container = document.getElementById("insightItems");
    if (!a || expenses.length === 0) { card.style.display = "none"; return; }

    card.style.display = "block";
    const items = [];

    if (a.categoryBreakdown) {
        const topCat = Object.entries(a.categoryBreakdown)[0];
        if (topCat) items.push({ cls:"info", icon:"fa-solid fa-fire",
            text:`Highest spend category: <strong>${topCat[0]}</strong> — ₹${Math.round(topCat[1]).toLocaleString('en-IN')}` });
    }

    if (a.spikeExpenses && a.spikeExpenses.length > 0) {
        items.push({ cls:"warn", icon:"fa-solid fa-triangle-exclamation",
            text:`Overspend alert: <strong>${a.spikeExpenses.join(", ")}</strong> exceeded spike threshold of ₹${Math.round(a.spikeThreshold).toLocaleString('en-IN')}` });
    } else {
        items.push({ cls:"good", icon:"fa-solid fa-circle-check",
            text:`All expenses within normal range. Spike threshold: ₹${Math.round(a.spikeThreshold).toLocaleString('en-IN')}` });
    }

    const salary = getSalary();
    if (salary > 0) {
        const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
        const remaining  = salary - totalSpent;
        const pct        = (totalSpent / salary) * 100;
        items.push({ cls: remaining < 0 ? "warn" : pct >= 70 ? "warn" : "good",
            icon: "fa-solid fa-sack-dollar",
            text: remaining < 0
                ? `Budget exceeded by ₹${Math.abs(Math.round(remaining)).toLocaleString('en-IN')}`
                : `₹${Math.round(remaining).toLocaleString('en-IN')} remaining from ₹${salary.toLocaleString('en-IN')} salary (${Math.round(pct)}% used)` });
    }

    const ratio = a.highest / a.average;
    if (ratio > 2) items.push({ cls:"warn", icon:"fa-solid fa-chart-line",
        text:`Peak expense is <strong>${ratio.toFixed(1)}×</strong> the average — consider reviewing high-value entries` });

    container.innerHTML = items.map(i =>
        `<div class="insight-item ${i.cls}"><i class="${i.icon}"></i><span>${i.text}</span></div>`
    ).join("");
}

// ── CHARTS ─────────────────────────────────────────────────────────────────
function renderCharts(a, expenses) {
    const grid  = document.getElementById("chartsGrid");
    const label = document.getElementById("chartLabel");
    if (!a || expenses.length === 0) { grid.style.display="none"; label.style.display="none"; return; }
    grid.style.display = "grid"; label.style.display = "flex";

    const threshold = a.spikeThreshold;
    const labels    = expenses.map(e => e.title.length > 12 ? e.title.slice(0,12)+"…" : e.title);
    const amounts   = expenses.map(e => e.amount);
    const ptColors  = amounts.map(v => v > threshold ? "#f43f5e" : "#6366f1");
    const ptRadius  = amounts.map(v => v > threshold ? 7 : 4);

    if (lineChart) lineChart.destroy();
    lineChart = new Chart(document.getElementById("lineChart"), {
        type: "line",
        data: { labels, datasets: [
            { label:"Amount ₹", data:amounts, borderColor:"#6366f1",
              backgroundColor:"rgba(99,102,241,0.07)", borderWidth:2,
              pointBackgroundColor:ptColors, pointBorderColor:ptColors,
              pointRadius:ptRadius, pointHoverRadius:9, fill:true, tension:0.45 },
            { label:"Spike Threshold", data:Array(expenses.length).fill(threshold),
              borderColor:"rgba(244,63,94,0.45)", borderWidth:1.5,
              borderDash:[6,4], pointRadius:0, fill:false }
        ]},
        options: chartOptions()
    });

    if (!a.categoryBreakdown) return;
    const catLabels = Object.keys(a.categoryBreakdown);
    const catValues = Object.values(a.categoryBreakdown);
    const palette   = ["#6366f1","#22d3ee","#10b981","#f59e0b","#f43f5e","#a78bfa","#fb923c","#38bdf8"];

    if (barChart) barChart.destroy();
    barChart = new Chart(document.getElementById("barChart"), {
        type: "bar",
        data: { labels:catLabels, datasets:[{
            label:"Total ₹", data:catValues,
            backgroundColor:palette.slice(0,catLabels.length).map(c=>c+"cc"),
            borderColor:palette.slice(0,catLabels.length), borderWidth:1, borderRadius:6
        }]},
        options: chartOptions()
    });

    if (donutChart) donutChart.destroy();
    donutChart = new Chart(document.getElementById("donutChart"), {
        type: "doughnut",
        data: { labels:catLabels, datasets:[{
            data:catValues, backgroundColor:palette.slice(0,catLabels.length),
            borderColor:"#111827", borderWidth:3, hoverOffset:10
        }]},
        options: { responsive:true, cutout:"70%", plugins:{
            legend:{ position:"bottom", labels:{ color:"#6b7280", font:{size:10}, padding:12, boxWidth:10 }},
            tooltip: darkTooltip()
        }}
    });
}

function chartOptions() {
    return { responsive:true, plugins:{
        legend:{ labels:{ color:"#6b7280", font:{size:10}, boxWidth:10 }},
        tooltip: darkTooltip()
    }, scales:{
        x:{ ticks:{ color:"#4b5563", font:{size:10} }, grid:{ color:"#1f2937" }},
        y:{ ticks:{ color:"#4b5563", font:{size:10}, callback: v=>"₹"+v.toLocaleString('en-IN') }, grid:{ color:"#1f2937" }}
    }};
}

function darkTooltip() {
    return { backgroundColor:"#0d1117", borderColor:"#1f2937", borderWidth:1,
        titleColor:"#f1f5f9", bodyColor:"#9ca3af",
        callbacks:{ label: ctx=>` ₹${(ctx.parsed.y??ctx.parsed).toLocaleString('en-IN')}` }};
}

// ── TABLE ──────────────────────────────────────────────────────────────────
function renderTable(expenses, analytics) {
    const tbody = document.getElementById("expenseTable");
    document.getElementById("recordCount").innerText = expenses.length + " entries";

    if (expenses.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state">
            <i class="fa-solid fa-satellite-dish"></i>
            <p>No data streams detected. Deploy an entry above.</p>
        </div></td></tr>`;
        return;
    }

    const threshold = analytics ? analytics.spikeThreshold : Infinity;
    tbody.innerHTML = expenses.map(e => {
        const spike = e.amount > threshold;
        const ts = e.createdAt
            ? new Date(e.createdAt).toLocaleString('en-IN', { dateStyle:'medium', timeStyle:'short' })
            : "—";
        return `
        <tr class="${spike ? 'spike-row' : ''}">
            <td class="mono" style="color:var(--muted);font-size:0.75rem">#${e.id}</td>
            <td>${e.title}${spike ? '<span class="spike-tag"><i class="fa-solid fa-arrow-trend-up"></i>SPIKE</span>' : ''}</td>
            <td class="mono ${spike ? 'amount-spike' : ''}">₹${e.amount.toLocaleString('en-IN')}</td>
            <td><span class="cat-badge">${e.category}</span></td>
            <td style="color:var(--muted);font-size:0.8rem">${e.note || '—'}</td>
            <td class="mono" style="color:var(--muted);font-size:0.75rem">${ts}</td>
            <td>
                <button class="btn-edit" onclick="openEdit(${e.id},'${escHtml(e.title)}',${e.amount},'${escHtml(e.category)}','${escHtml(e.note||'')}')">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button class="btn-del" onclick="deleteExpense(${e.id})">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </td>
        </tr>`;
    }).join("");
}

function escHtml(s) { return String(s).replace(/'/g, "\\'"); }

// ── ADD ────────────────────────────────────────────────────────────────────
function addExpense() {
    const title    = document.getElementById("f-title").value.trim();
    const amount   = document.getElementById("f-amount").value;
    const category = document.getElementById("f-category").value.trim();
    const note     = document.getElementById("f-note").value.trim();
    if (!title || !amount || !category) return;
    fetch(API, { method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({ title, amount, category, note })
    }).then(() => {
        ["f-title","f-amount","f-category","f-note"].forEach(id => document.getElementById(id).value = "");
        loadAll();
    });
}

// ── DELETE ─────────────────────────────────────────────────────────────────
function deleteExpense(id) {
    fetch(`${API}/${id}`, { method:"DELETE" }).then(() => loadAll());
}

// ── EDIT MODAL ─────────────────────────────────────────────────────────────
function openEdit(id, title, amount, category, note) {
    document.getElementById("edit-id").value       = id;
    document.getElementById("edit-title").value    = title;
    document.getElementById("edit-amount").value   = amount;
    document.getElementById("edit-category").value = category;
    document.getElementById("edit-note").value     = note;
    document.getElementById("editModal").classList.add("open");
}

function closeModal() { document.getElementById("editModal").classList.remove("open"); }

function saveEdit() {
    const id       = document.getElementById("edit-id").value;
    const title    = document.getElementById("edit-title").value.trim();
    const amount   = document.getElementById("edit-amount").value;
    const category = document.getElementById("edit-category").value.trim();
    const note     = document.getElementById("edit-note").value.trim();
    fetch(`${API}/${id}`, { method:"PUT", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({ title, amount, category, note })
    }).then(() => { closeModal(); loadAll(); });
}

document.getElementById("editModal").addEventListener("click", function(e) {
    if (e.target === this) closeModal();
});

// ── AI ASSISTANT ───────────────────────────────────────────────────────────
function generateAISuggestions(expenses, analytics, salary) {
    const suggestions = [];
    const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
    
    if (salary > 0) {
        const remaining = salary - totalSpent;
        const pct = (totalSpent / salary) * 100;
        const now = new Date();
        const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
        const dailyBudget = remaining / Math.max(daysLeft, 1);
        
        if (pct >= 90) {
            suggestions.push({
                type: 'alert',
                icon: 'fa-solid fa-triangle-exclamation',
                text: `URGENT: You've used ${Math.round(pct)}% of your budget. Consider postponing non-essential purchases.`
            });
        } else if (pct >= 70) {
            suggestions.push({
                type: 'warning',
                icon: 'fa-solid fa-exclamation-circle',
                text: `You have ₹${Math.round(dailyBudget).toLocaleString('en-IN')} per day for the remaining ${daysLeft} days. Track daily spending closely.`
            });
        } else {
            suggestions.push({
                type: 'tip',
                icon: 'fa-solid fa-lightbulb',
                text: `Good job! You're at ${Math.round(pct)}% of budget. Consider saving ₹${Math.round(dailyBudget * 0.2).toLocaleString('en-IN')} daily for emergencies.`
            });
        }
    }
    
    if (analytics && analytics.categoryBreakdown) {
        const topCategory = Object.entries(analytics.categoryBreakdown)[0];
        if (topCategory) {
            const [category, amount] = topCategory;
            const categoryPct = (amount / totalSpent) * 100;
            if (categoryPct > 40) {
                suggestions.push({
                    type: 'warning',
                    icon: 'fa-solid fa-chart-pie',
                    text: `${category} accounts for ${Math.round(categoryPct)}% of spending. Consider setting a category limit.`
                });
            }
        }
    }
    
    if (analytics && analytics.spikeExpenses && analytics.spikeExpenses.length > 0) {
        suggestions.push({
            type: 'alert',
            icon: 'fa-solid fa-arrow-trend-up',
            text: `${analytics.spikeExpenses.length} expense spike(s) detected. Review: ${analytics.spikeExpenses.join(', ')}`
        });
    }
    
    const tips = [
        "Try the 50/30/20 rule: 50% needs, 30% wants, 20% savings",
        "Set up automatic transfers to savings on payday",
        "Use the 24-hour rule for purchases over ₹1000",
        "Track your coffee/food delivery expenses — they add up quickly",
        "Consider bulk buying for frequently used items",
        "Review and cancel unused subscriptions monthly"
    ];
    
    if (suggestions.length < 3) {
        const randomTip = tips[Math.floor(Math.random() * tips.length)];
        suggestions.push({
            type: 'tip',
            icon: 'fa-solid fa-star',
            text: `Tip: ${randomTip}`
        });
    }
    
    return suggestions;
}

function renderAISuggestions(expenses, analytics) {
    const salary = getSalary();
    const suggestions = generateAISuggestions(expenses, analytics, salary);
    const container = document.getElementById('aiSuggestions');
    
    container.innerHTML = suggestions.map(s => `
        <div class="suggestion-item ${s.type}">
            <i class="${s.icon}"></i>
            <span>${s.text}</span>
        </div>
    `).join('');
}

function toggleAIChat() {
    const chat = document.getElementById('aiChat');
    const btn = document.querySelector('.btn-ai-chat');
    
    if (chat.style.display === 'none') {
        chat.style.display = 'block';
        btn.innerHTML = '<i class="fa-solid fa-times"></i> Close';
    } else {
        chat.style.display = 'none';
        btn.innerHTML = '<i class="fa-solid fa-comment"></i> Chat';
    }
}

function handleChatEnter(event) {
    if (event.key === 'Enter') {
        sendMessage();
    }
}

function sendMessage() {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    if (!message) return;
    
    addChatMessage(message, 'user');
    input.value = '';
    
    setTimeout(() => {
        const response = generateAIResponse(message);
        addChatMessage(response, 'ai');
    }, 1000);
}

function addChatMessage(message, sender) {
    const container = document.getElementById('chatMessages');
    const isAI = sender === 'ai';
    
    const messageDiv = document.createElement('div');
    messageDiv.className = isAI ? 'ai-message' : 'user-message';
    messageDiv.innerHTML = `
        <div class="message-avatar">
            <i class="fa-solid fa-${isAI ? 'robot' : 'user'}"></i>
        </div>
        <div class="message-content">${message}</div>
    `;
    
    container.appendChild(messageDiv);
    container.scrollTop = container.scrollHeight;
}

function generateAIResponse(userMessage) {
    const msg = userMessage.toLowerCase();
    const expenses = JSON.parse(localStorage.getItem('recent_expenses') || '[]');
    const salary = getSalary();
    const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
    
    if (msg.includes('budget') || msg.includes('money') || msg.includes('spend')) {
        if (salary > 0) {
            const remaining = salary - totalSpent;
            const pct = (totalSpent / salary) * 100;
            return `You've spent ₹${totalSpent.toLocaleString('en-IN')} (${Math.round(pct)}%) of your ₹${salary.toLocaleString('en-IN')} budget. You have ₹${Math.round(remaining).toLocaleString('en-IN')} remaining this month.`;
        } else {
            return "I'd recommend setting a monthly budget first. This helps track your spending and avoid overspending. What's your monthly income?";
        }
    }
    
    if (msg.includes('save') || msg.includes('saving')) {
        return "Here are some saving tips: 1) Follow the 50/30/20 rule, 2) Automate your savings, 3) Cut unnecessary subscriptions, 4) Cook at home more often, 5) Use the 24-hour rule for big purchases.";
    }
    
    if (msg.includes('category') || msg.includes('food') || msg.includes('travel')) {
        return "Track spending by category to identify patterns. Food and entertainment often have the most room for optimization. Try setting weekly limits for discretionary categories.";
    }
    
    if (msg.includes('tip') || msg.includes('advice') || msg.includes('help')) {
        const tips = [
            "Set up automatic bill payments to avoid late fees and build good credit.",
            "Use cashback credit cards for regular purchases, but pay them off monthly.",
            "Create an emergency fund covering 3-6 months of expenses.",
            "Review your expenses weekly to stay aware of spending patterns.",
            "Consider the cost-per-use when buying expensive items."
        ];
        return tips[Math.floor(Math.random() * tips.length)];
    }
    
    if (msg.includes('emergency') || msg.includes('fund')) {
        return "An emergency fund should cover 3-6 months of essential expenses. Start with ₹1000/month and gradually increase. Keep it in a separate savings account for easy access.";
    }
    
    const responses = [
        "I can help you with budgeting, saving tips, expense analysis, and financial planning. What would you like to know?",
        "Try asking me about your spending patterns, budget optimization, or saving strategies!",
        "I'm here to help optimize your finances. Ask me about categories, budgets, or saving tips."
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
}
