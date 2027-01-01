(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const config = window.FARMPILOT_CONFIG || {};
  let supabaseClient,
    sessionUser,
    farms = [],
    activeFarm = null,
    currentView = "dashboard",
    chart = null,
    authMode = "login",
    modalTable = "",
    editingId = null;
  const titles = {
    dashboard: "Overview",
    flocks: "Flocks",
    inventory: "Inventory",
    production: "Egg production",
    sales: "Sales",
    expenses: "Expenses",
    reports: "Reports",
  };
  const schemas = {
    flocks: {
      title: "Flock",
      fields: [
        ["name", "Batch name", "text", true],
        ["type", "Bird type", "select", true, ["Broiler", "Layer"]],
        ["initial_count", "Initial birds", "number", true],
        ["current_count", "Current birds", "number", true],
        ["arrival_date", "Arrival date", "date", true],
        [
          "status",
          "Status",
          "select",
          true,
          ["Active", "Completed", "Archived"],
        ],
      ],
      columns: [
        "name",
        "type",
        "initial_count",
        "current_count",
        "arrival_date",
        "status",
      ],
    },
    inventory: {
      title: "Inventory item",
      fields: [
        ["item_name", "Item name", "text", true],
        [
          "category",
          "Category",
          "select",
          true,
          ["Feed", "Medicine", "Vaccine", "Packaging", "Equipment", "Other"],
        ],
        ["quantity", "Quantity", "number", true],
        ["unit", "Unit", "text", true],
        ["low_stock_level", "Low stock alert level", "number", false],
      ],
      columns: ["item_name", "category", "quantity", "unit", "low_stock_level"],
    },
    production: {
      title: "Egg production record",
      fields: [
        ["flock_id", "Layer flock", "flock", true],
        ["record_date", "Collection date", "date", true],
        ["good_eggs", "Good eggs", "number", true],
        ["damaged_eggs", "Damaged eggs", "number", true],
        ["notes", "Notes", "textarea", false],
      ],
      columns: [
        "record_date",
        "flock_id",
        "good_eggs",
        "damaged_eggs",
        "notes",
      ],
    },
    sales: {
      title: "Sale",
      fields: [
        ["sale_date", "Sale date", "date", true],
        ["product", "Product / description", "text", true],
        ["quantity", "Quantity", "number", true],
        ["unit_price", "Unit price (₦)", "number", true],
        [
          "payment_status",
          "Payment status",
          "select",
          true,
          ["Paid", "Pending", "Partial"],
        ],
        ["notes", "Notes", "textarea", false],
      ],
      columns: [
        "sale_date",
        "product",
        "quantity",
        "unit_price",
        "total",
        "payment_status",
      ],
    },
    expenses: {
      title: "Expense",
      fields: [
        ["expense_date", "Expense date", "date", true],
        [
          "category",
          "Category",
          "select",
          true,
          [
            "Feed",
            "Labour",
            "Veterinary",
            "Utilities",
            "Transport",
            "Equipment",
            "Other",
          ],
        ],
        ["description", "Description", "text", true],
        ["amount", "Amount (₦)", "number", true],
        ["notes", "Notes", "textarea", false],
      ],
      columns: ["expense_date", "category", "description", "amount", "notes"],
    },
  };
  function money(n) {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      maximumFractionDigits: 0,
    }).format(Number(n) || 0);
  }
  function dateNow() {
    const d = new Date();
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }
  function escapeHTML(v) {
    return String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  }
  function notify(msg, error = false) {
    const el = $("#notice");
    el.textContent = msg;
    el.classList.toggle("error", error);
    el.classList.remove("hidden");
    setTimeout(() => el.classList.add("hidden"), 5000);
  }
  function validConfig() {
    return (
      config.SUPABASE_URL?.startsWith("https://") &&
      !config.SUPABASE_URL.includes("YOUR-PROJECT") &&
      config.SUPABASE_ANON_KEY &&
      !config.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE")
    );
  }
  function showAuth() {
    $("#authScreen").classList.remove("hidden");
    $("#appShell").classList.add("hidden");
  }
  function showApp() {
    $("#authScreen").classList.add("hidden");
    $("#appShell").classList.remove("hidden");
  }
  function setAuthMode(mode) {
    authMode = mode;
    $("#authTitle").textContent =
      mode === "login" ? "Welcome back" : "Create your account";
    $("#authSubtitle").textContent =
      mode === "login"
        ? "Sign in to manage your poultry operation."
        : "Create an account to set up your farm workspace.";
    $("#authSubmit").textContent =
      mode === "login" ? "Sign in" : "Create account";
    $("#switchText").textContent =
      mode === "login" ? "New to FarmPilot?" : "Already have an account?";
    $("#switchMode").textContent =
      mode === "login" ? "Create account" : "Sign in";
    $("#nameField").classList.toggle("hidden", mode === "login");
    $("#fullName").required = mode === "signup";
    $("#authMessage").textContent = "";
  }
  async function authSubmit(e) {
    e.preventDefault();
    if (!validConfig()) {
      $("#authMessage").textContent =
        "Add your Supabase URL and publishable/anon key in app/js/config.js first.";
      return;
    }
    const email = $("#email").value.trim(),
      password = $("#password").value;
    $("#authSubmit").disabled = true;
    try {
      let result;
      if (authMode === "login")
        result = await supabaseClient.auth.signInWithPassword({
          email,
          password,
        });
      else
        result = await supabaseClient.auth.signUp({
          email,
          password,
          options: { data: { full_name: $("#fullName").value.trim() } },
        });
      if (result.error) throw result.error;
      if (authMode === "signup" && !result.data.session) {
        $("#authMessage").textContent =
          "Account created. Check your email to confirm the address, then sign in.";
        return;
      }
      sessionUser = result.data.us;
      er;
      await bootApp();
    } catch (err) {
      $("#authMessage").textContent = err.message || "Authentication failed.";
    } finally {
      $("#authSubmit").disabled = false;
    }
  }
  async function loadFarms() {
    const { data, error } = await supabaseClient
      .from("farms")
      .select("id,name,location,operation_type")
      .order("created_at");
    if (error) throw error;
    farms = data || [];
    if (!farms.length) {
      await createFarmFlow();
      return;
    }
    activeFarm = farms[0];
    renderFarmSelect();
  }
  function renderFarmSelect() {
    const s = $("#farmSelect");
    s.innerHTML = farms
      .map(
        (f) =>
          `<option value="${f.id}" ${f.id === activeFarm?.id ? "selected" : ""}>${escapeHTML(f.name)}</option>`,
      )
      .join("");
  }
  async function createFarmFlow() {
    const name = prompt("Welcome to FarmPilot! Enter your farm name:");
    if (!name || !name.trim()) {
      activeFarm = null;
      renderFarmSelect();
      notify(
        "Your account is ready. Add a farm when you are ready to begin.",
        true,
      );
      return;
    }
    const { data, error } = await supabaseClient
      .from("farms")
      .insert({ name: name.trim(), operation_type: "Mixed" })
      .select()
      .single();
    if (error) throw error;
    farms.push(data);
    activeFarm = data;
    renderFarmSelect();
  }
  async function addFarm() {
    const name = prompt("Name of the new farm/location:");
    if (!name?.trim()) return;
    const { data, error } = await supabaseClient
      .from("farms")
      .insert({ name: name.trim(), operation_type: "Mixed" })
      .select()
      .single();
    if (error) {
      notify(error.message, true);
      return;
    }
    farms.push(data);
    activeFarm = data;
    renderFarmSelect();
    renderView();
    notify("Farm added.");
  }
  async function bootApp() {
    showApp();
    $("#userEmail").textContent = sessionUser.email || "FarmPilot user";
    $("#userInitial").textContent = (sessionUser.email || "U")[0].toUpperCase();
    $("#dateLabel").textContent = new Date().toLocaleDateString("en-NG", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    await loadFarms();
    await renderView();
  }
  async function switchFarm() {
    activeFarm = farms.find((f) => f.id === $("#farmSelect").value) || null;
    await renderView();
  }
  function navSetup() {
    $$("#sideNav [data-view]").forEach((b) =>
      b.addEventListener("click", () => {
        currentView = b.dataset.view;
        $("#sidebar").classList.remove("open");
        renderView();
      }),
    );
  }
  async function fetchRows(table, limit = 200) {
    if (!activeFarm) return [];
    let q = supabaseClient
      .from(table)
      .select("*")
      .eq("farm_id", activeFarm.id)
      .order(
        table === "flocks"
          ? "created_at"
          : table === "inventory"
            ? "created_at"
            : table === "egg_production"
              ? "record_date"
              : table === "sales"
                ? "sale_date"
                : table === "expenses"
                  ? "expense_date"
                  : "created_at",
        { ascending: false },
      )
      .limit(limit);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  }
  function pageHead(title, desc, action = "") {
    return `<div class="page-heading">
    <div><h3>${title}</h3><p>${desc}</p>
    </div>${action}</div>`;
  }
  function stat(label, value, foot) {
    return `<article class="stat-card">
    <small>${label}</small>
    <strong>${value}</strong>
    <span>${foot}</span>
    </article>`;
  }
  async function renderDashboard() {
    const [flocks, stock, production, sales, expenses] = await Promise.all([
      fetchRows("flocks"),
      fetchRows("inventory"),
      fetchRows("egg_production"),
      fetchRows("sales"),
      fetchRows("expenses"),
    ]);
    const birds = flocks
      .filter((f) => f.status === "Active")
      .reduce((a, f) => a + Number(f.current_count || 0), 0);
    const eggs = production.reduce((a, r) => a + Number(r.good_eggs || 0), 0);
    const revenue = sales.reduce((a, r) => a + Number(r.total || 0), 0);
    const cost = expenses.reduce((a, r) => a + Number(r.amount || 0), 0);
    $("#viewRoot").innerHTML =
      pageHead(
        escapeHTML(activeFarm.name) + " overview",
        "A quick snapshot of your farm records.",
        `<button class="primary" data-add="flocks">＋ Add flock</button>`,
      ) +
      `<div class="stats-grid">
      ${stat(
        "Active birds",
        birds.toLocaleString("en-NG"),
        flocks.length + " flock records",
      )}
        ${stat(
          "Eggs recorded",
          eggs.toLocaleString("en-NG"),
          "All loaded production entries",
        )}
        ${stat("Recorded sales", money(revenue), "Sales in loaded records")}
        ${stat("Recorded expenses", money(cost), "Expenses in loaded records")}
        </div>
        <div class="dashboard-grid">

        <section class="panel">
        <h4>Sales & expenses overview</h4>
        <div class="chart-box">
        <canvas id="overviewChart" aria-label="Sales and expenses chart">
        </canvas>
        </div>
        </section>

        <section class="panel">
        <h4>Quick actions</h4>
        <div class="quick-grid">

        <button class="quick-link" data-add="flocks">
        <b>🐣 Add a flock</b><small>Register a new batch</small>
        </button>

        <button class="quick-link" data-add="inventory">
        <b>🌾 Add inventory</b><small>Record stock received</small>
        </button>

        <button class="quick-link" data-add="production">
        <b>🥚 Log egg collection</b>
        <small>Record today's eggs</small>
        </button>

        <button class="quick-link" data-add="expenses">
        <b>₦ Record expense</b>
        <small>Track farm spending</small>
        </button>
        </div>
        </section>
        </div>`;

    if (chart) chart.destroy();
    const ctx = $("#overviewChart");
    if (ctx)
      chart = new Chart(ctx, {
        type: "bar",
        data: {
          labels: ["Sales", "Expenses"],
          datasets: [
            {
              label: "Amount (₦)",
              data: [revenue, cost],
              backgroundColor: ["#22c55e", "#f59e0b"],
              borderRadius: 7,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true } },
        },
      });

    bindAddButtons();
  }

  function displayCell(row, col) {
    let v = row[col];
    if (col === "flock_id")
      return escapeHTML(flockNames[row.flock_id] || "Flock");
    if (col === "total" || col === "unit_price" || col === "amount")
      return money(v);
    if (col === "status" || col === "payment_status")
      return `<span class="badge ${v === "Pending" ? "warn" : ""}">
    ${escapeHTML(v)}</span>`;
    return escapeHTML(v ?? "—");
  }
  let flockNames = {};
  async function renderTable(view) {
    const cfg = schemas[view],
      table = view === "production" ? "egg_production" : view;
    const rows = await fetchRows(table);
    if (view === "production") {
      const fl = await fetchRows("flocks");
      flockNames = Object.fromEntries(fl.map((x) => [x.id, x.name]));
    }
    const add = `<button class="primary" data-add="${view}">＋ Add 
    ${cfg.title.toLowerCase()}</button>`;
    $("#viewRoot").innerHTML =
      pageHead(
        cfg.title + " records",
        "Add, review and maintain records for " + activeFarm.name + ".",
        add,
      ) +
      `<div class="toolbar"><input id="tableSearch" type="search" placeholder="Search records..." aria-label="Search records"><button class="secondary" id="exportCsv">Export CSV</button></div><div class="table-wrap"><table class="data-table"><thead><tr>${cfg.columns.map((c) => `<th>${c.replaceAll("_", " ")}</th>`).join("")}<th>Action</th></tr></thead><tbody id="tableBody">${rows.length ? rows.map((r) => `<tr>${cfg.columns.map((c) => `<td>${displayCell(r, c)}</td>`).join("")}<td><button class="link-btn" data-delete="${r.id}" data-table="${table}">Delete</button></td></tr>`).join("") : `<tr><td colspan="${cfg.columns.length + 1}" class="empty-state">No records yet. Add your first record to get started.</td></tr>`}</tbody></table></div>`;
    $("#tableSearch").addEventListener("input", (e) =>
      $$(`#tableBody tr`).forEach(
        (tr) =>
          (tr.style.display = tr.textContent
            .toLowerCase()
            .includes(e.target.value.toLowerCase())
            ? ""
            : "none"),
      ),
    );
    $("#exportCsv").addEventListener("click", () =>
      exportCSV(rows, cfg.columns, view),
    );
    $$("[data-delete]").forEach((b) =>
      b.addEventListener("click", () =>
        deleteRecord(b.dataset.table, b.dataset.delete),
      ),
    );
    bindAddButtons();
  }
  async function renderReports() {
    const [sales, expenses, production] = await Promise.all([
      fetchRows("sales", 1000),
      fetchRows("expenses", 1000),
      fetchRows("egg_production", 1000),
    ]);
    const rev = sales.reduce((s, r) => s + Number(r.total || 0), 0),
      cost = expenses.reduce((s, r) => s + Number(r.amount || 0), 0),
      eggs = production.reduce((s, r) => s + Number(r.good_eggs || 0), 0);
    $("#viewRoot").innerHTML =
      pageHead(
        "Farm reports",
        "Summary of up to 1,000 recent records per category.",
      ) +
      `<div class="stats-grid">${stat("Recorded revenue", money(rev), "From loaded sales")}${stat("Recorded expenses", money(cost), "From loaded expenses")}${stat("Net recorded", money(rev - cost), "Revenue less recorded expenses")}${stat("Good eggs", eggs.toLocaleString("en-NG"), "From loaded production records")}</div><div class="panel"><h4>Export your records</h4><p class="muted">Download the current farm's recent records as CSV files for your own analysis.</p><div class="report-actions"><button class="secondary" id="salesCsv">Export sales</button><button class="secondary" id="expensesCsv">Export expenses</button><button class="secondary" id="productionCsv">Export egg production</button></div><p class="tiny muted">Report figures are based on the most recent 1,000 records returned per category. For large farms, use database reporting/aggregation before relying on totals for accounting.</p></div>`;
    $("#salesCsv").onclick = () =>
      exportCSV(sales, Object.keys(sales[0] || {}), "sales");
    $("#expensesCsv").onclick = () =>
      exportCSV(expenses, Object.keys(expenses[0] || {}), "expenses");
    $("#productionCsv").onclick = () =>
      exportCSV(production, Object.keys(production[0] || {}), "egg-production");
  }
  async function renderView() {
    if (!activeFarm) {
      $("#viewRoot").innerHTML = pageHead(
        "Set up your farm",
        "Create a farm to begin.",
      );
      return;
    }
    $("#pageTitle").textContent = titles[currentView];
    $("#viewRoot").innerHTML =
      '<div class="panel empty-state">Loading your farm records…</div>';
    try {
      if (currentView === "dashboard") await renderDashboard();
      else if (currentView === "reports") await renderReports();
      else await renderTable(currentView);
    } catch (err) {
      $("#viewRoot").innerHTML =
        `<div class="panel empty-state">Could not load records: ${escapeHTML(err.message)}<br><br>Check your Supabase setup and database SQL.</div>`;
    }
  }
  function bindAddButtons() {
    $$("[data-add]").forEach((b) =>
      b.addEventListener("click", () => openModal(b.dataset.add)),
    );
  }



async function loadLayerFlocks(selectElement) {
    if (!selectElement || !activeFarm) {
        throw new Error("No active farm or flock selector found.");
    }

    selectElement.disabled = true;
    selectElement.innerHTML =
        '<option value="">Loading layer flocks...</option>';

    try {
        const flocks = await fetchRows("flocks");

        const layerFlocks = flocks.filter((flock) =>
            String(flock.type).trim().toLowerCase() === "layer" &&
            String(flock.status).trim().toLowerCase() === "active"
        );

        if (!layerFlocks.length) {
            selectElement.innerHTML =
                '<option value="">No active layer flocks found</option>';

            return;
        }

        selectElement.innerHTML =
            '<option value="">Choose a layer flock</option>' +
            layerFlocks.map((flock) => `
                <option value="${escapeHTML(flock.id)}">
                    ${escapeHTML(flock.name)}
                </option>
            `).join("");

    } catch (error) {
        console.error("Could not load layer flocks:", error);

        selectElement.innerHTML =
            '<option value="">Unable to load layer flocks</option>';

        throw error;

    } finally {
        selectElement.disabled = false;
    }
}



  async function openModal(view) {
    modalTable = view === "production" ? "egg_production" : view;

    editingId = null;

    const cfg = schemas[view];

    if (!cfg) {
      notify("Invalid form configuration.", true);
      return;
    }

    $("#modalTitle").textContent = "Add " + cfg.title;

    const html = cfg.fields
      .map(([key, label, type, required, options]) => {
        let control;

        if (type === "select") {
          control = `
                    <select name="${key}" ${required ? "required" : ""}>
                        <option value="">Choose an option</option>
                        ${(options || [])
                          .map(
                            (option) =>
                              `<option value="${escapeHTML(option)}">
                                ${escapeHTML(option)}
                            </option>`,
                          )
                          .join("")}
                    </select>
                `;
        } else if (type === "flock") {
          control = `
                    <select name="${key}" required disabled>
                        <option value="">Loading layer flocks...</option>
                    </select>
                `;
        } else if (type === "textarea") {
          control = `
                    <textarea
                        name="${key}"
                        ${required ? "required" : ""}
                    ></textarea>
                `;
        } else {
          control = `
                    <input
                        name="${key}"
                        type="${type}"
                        ${required ? "required" : ""}
                        ${type === "number" ? 'min="0" step="any"' : ""}
                        ${type === "date" ? `value="${dateNow()}"` : ""}
                    >
                `;
        }

        return `
                <div class="${type === "textarea" ? "wide" : ""}">
                    <label>${escapeHTML(label)}</label>
                    ${control}
                </div>
            `;
      })
      .join("");

    $("#formFields").innerHTML = html;

    $("#modal").classList.remove("hidden");

    if (view === "production") {
      const flockSelect = $('#formFields [name="flock_id"]');

      try {
        await loadLayerFlocks(flockSelect);
      } catch (error) {
        notify(
          "Unable to load layer flocks. Check your farm records and Supabase permissions.",
          true,
        );
      }
    }
  }

  function closeModal() {
    $("#modal").classList.add("hidden");
  }
  async function saveForm(e) {
    e.preventDefault();
    const form = new FormData(e.target),
      data = { farm_id: activeFarm.id };
    for (const [k, v] of form.entries()) {
      const el = e.target.elements[k];
      data[k] = el.type === "number" ? Number(v) : (v.trim?.() ?? v);
    }
    if (modalTable === "sales") {
    } // total is generated by PostgreSQL; do not send it.
    try {
      const { error } = await supabaseClient.from(modalTable).insert(data);
      if (error) throw error;
      closeModal();
      notify("Record saved.");
      await renderView();
    } catch (err) {
      notify(err.message, true);
    }
  }
  async function deleteRecord(table, id) {
    if (!confirm("Delete this record? This cannot be undone.")) return;
    const { error } = await supabaseClient
      .from(table)
      .delete()
      .eq("id", id)
      .eq("farm_id", activeFarm.id);
    if (error) {
      notify(error.message, true);
      return;
    }
    notify("Record deleted.");
    renderView();
  }
  loadLayerFlocks
  function exportCSV(rows, cols, name) {
    if (!cols?.length) {
      notify("No records to export.", true);
      return;
    }
    const csv = [
      cols.join(","),
      ...rows.map((r) =>
        cols
          .map((c) => '"' + String(r[c] ?? "").replaceAll('"', '""') + '"')
          .join(","),
      ),
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `farmpilot-${name}-${dateNow()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  async function signOut() {
    await supabaseClient.auth.signOut();
    sessionUser = null;
    showAuth();
  }
  function toggleTheme() {
    document.body.classList.toggle("dark");
    localStorage.setItem(
      "farmpilot-theme",
      document.body.classList.contains("dark") ? "dark" : "light",
    );
  }
  async function init() {
    if (localStorage.getItem("farmpilot-theme") === "dark")
      document.body.classList.add("dark");
    setAuthMode(
      new URLSearchParams(location.search).get("mode") === "signup"
        ? "signup"
        : "login",
    );
    $("#authForm").addEventListener("submit", authSubmit);
    $("#switchMode").addEventListener("click", () =>
      setAuthMode(authMode === "login" ? "signup" : "login"),
    );
    $("#closeModal").onclick = closeModal;
    $("#cancelModal").onclick = closeModal;
    $("#recordForm").addEventListener("submit", saveForm);
    $("#farmSelect").addEventListener("change", switchFarm);
    $("#addFarmBtn").onclick = addFarm;
    $("#logoutBtn").onclick = signOut;
    $("#themeBtn").onclick = toggleTheme;
    $("#topThemeBtn").onclick = toggleTheme;
    $("#mobileMenu").onclick = () => $("#sidebar").classList.toggle("open");
    navSetup();
    if (!validConfig()) {
      showAuth();
      $("#authMessage").textContent =
        "Setup required: configure app/js/config.js and run supabase/schema.sql in your Supabase SQL Editor.";
      return;
    }
    supabaseClient = window.supabase.createClient(
      config.SUPABASE_URL,
      config.SUPABASE_ANON_KEY,
    );
    const {
      data: { session },
    } = await supabaseClient.auth.getSession();
    if (session) {
      sessionUser = session.user;
      try {
        await bootApp();
      } catch (err) {
        notify(err.message, true);
      }
    }
    supabaseClient.auth.onAuthStateChange((_event, session) => {
      setTimeout(async () => {
        if (session && !sessionUser) {
          sessionUser = session.user;
          try {
            await bootApp();
          } catch (err) {
            notify(err.message, true);
          }
        } else if (!session) {
          sessionUser = null;
          farms = [];
          activeFarm = null;
          showAuth();
        }
      }, 0);
    });
  }
  document.addEventListener("DOMContentLoaded", init);
})();
