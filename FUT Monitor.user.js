// ==UserScript==
// @name         FUT Monitor
// @version      2.3
// @description  FUT Monitor + Tools (Player selector, Price setter, Wait presets)
// @match        *://*.ea.com/*web-app*
// @updateURL    https://github.com/alexandruprodann/fut-monitor/raw/refs/heads/main/FUT%20Monitor-2.2.user.js
// @downloadURL  https://github.com/alexandruprodann/fut-monitor/raw/refs/heads/main/FUT%20Monitor-2.2.user.js
// @run-at       document-idle
// ==/UserScript==

(function () {
  // ===== GLOBAL STYLES =====
  const style = document.createElement("style");
  style.textContent = `
@keyframes selectPulse {
  0% { transform: scale(1); opacity: 1; }
  50% { transform: scale(0.92); opacity: 0.8; }
  100% { transform: scale(1); opacity: 1; }
}

/* remove arrows from number inputs we mark with no-arrows */
input.no-arrows::-webkit-outer-spin-button,
input.no-arrows::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
input.no-arrows {
  -moz-appearance: textfield;
}
`;
  document.head.appendChild(style);

  // Load modern font
  const fontLink = document.createElement("link");
  fontLink.href = "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600&display=swap";
  fontLink.rel = "stylesheet";
  document.head.appendChild(fontLink);

  // ===== GLOBAL STATE =====
  const settings = {
    refreshRateSec: Number(localStorage.getItem("fut_refreshRateSec")) || 15,
  };

  const soldSelector = 'ul.itemList li.listFUTItem.has-auction-data.won';

  let lastCount = 0;
  let running = false;
  let interval = null;

  let panelBox = null;
  let monitorView = null;
  let toolsView = null;
  let headerTitle = null;
  let settingsBtn = null;
  let closeBtn = null;
  let backBtn = null;
  let logBox = null;

  const MONITOR_WIDTH = 300;
  const MONITOR_HEIGHT = 280;
  const TOOLS_WIDTH = 350;
  const TOOLS_HEIGHT = 380;

  // ===== HELPERS =====
  function getTime24() {
    const now = new Date();
    return (
      String(now.getHours()).padStart(2, "0") + ":" +
      String(now.getMinutes()).padStart(2, "0") + ":" +
      String(now.getSeconds()).padStart(2, "0")
    );
  }

  function addLog(text, highlight = false) {
    if (!logBox) return;
    const atBottom =
      logBox.scrollTop + logBox.clientHeight >= logBox.scrollHeight - 5;

    const entry = document.createElement("div");
    entry.textContent = `[${getTime24()}] ${text}`;
    entry.style.marginBottom = "4px";

    if (highlight) {
      entry.style.color = "lime";
      entry.style.fontWeight = "bold";
    }

    logBox.appendChild(entry);
    if (atBottom) logBox.scrollTop = logBox.scrollHeight;
  }

  function monitorTick() {
    const count = document.querySelectorAll(soldSelector).length;
    const diff = count - lastCount;

    if (diff > 0) addLog(`Sold: ${count} (+${diff})`, true);
    else addLog(`Sold: ${count}`);

    lastCount = count;
  }

  function startMonitorLoop() {
    if (interval) clearInterval(interval);
    interval = setInterval(monitorTick, settings.refreshRateSec * 1000);
  }

  // Smart detection for Wait Time inputs (handles both toggle ON/OFF cases)
  function getWaitTimeInputs() {
    const all = document.querySelectorAll(".inputs .ut-number-input-control");

    // Only wait-time inputs
    if (all.length === 2) {
      return { minInput: all[0], maxInput: all[1] };
    }

    // Price + Wait time: [0,1] = price, [2,3] = wait
    if (all.length >= 4) {
      return { minInput: all[2], maxInput: all[3] };
    }

    return null;
  }

  function ensurePanelInViewport() {
    if (!panelBox) return;
    const rect = panelBox.getBoundingClientRect();

    let left = rect.left;
    let top = rect.top;
    const width = rect.width;
    const height = rect.height;

    const margin = 10;

    if (left + width > window.innerWidth - margin) {
      left = window.innerWidth - width - margin;
    }
    if (top + height > window.innerHeight - margin) {
      top = window.innerHeight - height - margin;
    }
    if (left < margin) {
      left = margin;
    }
    if (top < margin) {
      top = margin;
    }

    panelBox.style.left = `${left}px`;
    panelBox.style.top = `${top}px`;
    panelBox.style.right = "auto";
    panelBox.style.bottom = "auto";
  }

  function switchToMonitor() {
    if (!panelBox) return;
    headerTitle.textContent = "FUT Monitor 🚀";
    settingsBtn.style.display = "";
    closeBtn.style.display = "";
    backBtn.style.display = "none";

    toolsView.style.display = "none";
    monitorView.style.display = "flex";

    panelBox.style.width = MONITOR_WIDTH + "px";
    panelBox.style.height = MONITOR_HEIGHT + "px";

    // after transition, clamp position
    setTimeout(ensurePanelInViewport, 220);
  }

  function switchToTools() {
    if (!panelBox) return;
    headerTitle.textContent = "FUT Tools ⚙️";
    settingsBtn.style.display = "none";
    closeBtn.style.display = "none";
    backBtn.style.display = "";

    monitorView.style.display = "none";
    toolsView.style.display = "flex";

    panelBox.style.width = TOOLS_WIDTH + "px";
    panelBox.style.height = TOOLS_HEIGHT + "px";

    setTimeout(ensurePanelInViewport, 220);
  }

  // ===== FLOATING OPEN BUTTON (for monitor) =====
  const opener = document.createElement("div");
  opener.textContent = "🚀";
  Object.assign(opener.style, {
    position: "fixed",
    bottom: "20px",
    right: "20px",
    width: "38px",
    height: "38px",
    background: "rgba(0,0,0,0.85)",
    color: "white",
    fontSize: "20px",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    zIndex: "999999",
    userSelect: "none",
    boxShadow: "0 0 8px rgba(0,0,0,0.5)",
    fontFamily: "Inter, Roboto, 'Segoe UI', Arial, sans-serif",
  });
  document.body.appendChild(opener);

  // ==============================
  // MAIN PANEL (Monitor + Tools "pages")
  // ==============================
  function openPanel() {
    if (panelBox) {
      panelBox.style.display = "flex";
      switchToMonitor();
      return;
    }

    const box = document.createElement("div");
    panelBox = box;

    Object.assign(box.style, {
      position: "fixed",
      bottom: "30px",
      right: "30px",
      width: MONITOR_WIDTH + "px",
      height: MONITOR_HEIGHT + "px",
      background: "rgba(0,0,0,0.85)",
      color: "white",
      borderRadius: "10px",
      zIndex: "999999",
      fontFamily: "Inter, Roboto, 'Segoe UI', Arial, sans-serif",
      display: "flex",
      flexDirection: "column",
      boxShadow: "0 4px 14px rgba(0,0,0,0.5)",
      overflow: "hidden",
      transition: "width 0.2s ease, height 0.2s ease",
    });

    document.body.appendChild(box);

    // HEADER
    const header = document.createElement("div");
    Object.assign(header.style, {
      background: "rgba(255,255,255,0.12)",
      padding: "8px 12px",
      cursor: "move",
      userSelect: "none",
      fontWeight: "bold",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
    });

    headerTitle = document.createElement("span");
    headerTitle.textContent = "FUT Monitor 🚀";

    const controls = document.createElement("div");
    controls.style.display = "flex";
    controls.style.gap = "8px";

    settingsBtn = document.createElement("span");
    settingsBtn.textContent = "⚙️";
    settingsBtn.style.cursor = "pointer";

    backBtn = document.createElement("span");
    backBtn.textContent = "↩";
    Object.assign(backBtn.style, {
      cursor: "pointer",
      display: "none",
    });

    closeBtn = document.createElement("span");
    closeBtn.textContent = "✖";
    closeBtn.style.cursor = "pointer";

    controls.append(settingsBtn, backBtn, closeBtn);
    header.append(headerTitle, controls);
    box.appendChild(header);

    // CONTENT AREA
    const content = document.createElement("div");
    Object.assign(content.style, {
      flex: "1",
      display: "flex",
      flexDirection: "column",
      position: "relative",
      overflow: "hidden",
      padding: "0",
    });
    box.appendChild(content);

    // MONITOR VIEW
    monitorView = document.createElement("div");
    Object.assign(monitorView.style, {
      position: "absolute",
      top: "0",
      bottom: "0",
      left: "0",
      right: "0",
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
    });
    content.appendChild(monitorView);

    // LOG
    const log = document.createElement("div");
    Object.assign(log.style, {
      flex: "1",
      overflowY: "auto",
      padding: "8px 12px",
      fontSize: "13px",
    });
    monitorView.appendChild(log);
    logBox = log;

    // FOOTER — Start / Stop
    const footer = document.createElement("div");
    Object.assign(footer.style, {
      background: "rgba(255,255,255,0.12)",
      padding: "8px",
      display: "flex",
      justifyContent: "center",
    });
    monitorView.appendChild(footer);

    const toggleBtn = document.createElement("button");
    toggleBtn.textContent = "Start";
    Object.assign(toggleBtn.style, {
      cursor: "pointer",
      background: "rgba(0,0,0,0.4)",
      color: "white",
      border: "1px solid rgba(255,255,255,0.4)",
      padding: "6px 14px",
      borderRadius: "6px",
      fontSize: "14px",
    });
    footer.appendChild(toggleBtn);

    toggleBtn.onclick = () => {
      if (!running) {
        running = true;
        toggleBtn.textContent = "Stop";
        addLog("Monitor started 🟢");
        monitorTick();
        startMonitorLoop();
      } else {
        running = false;
        toggleBtn.textContent = "Start";
        addLog("Monitor stopped 🔴");
        if (interval) clearInterval(interval);
      }
    };

    // TOOLS VIEW
    toolsView = document.createElement("div");
    Object.assign(toolsView.style, {
      flex: "1",
      display: "none",
      flexDirection: "column",
      overflowY: "auto"
    });
    content.appendChild(toolsView);

    buildToolsContent(toolsView);

    // DRAGGING
    let drag = false, ox = 0, oy = 0;
    header.addEventListener("mousedown", (e) => {
      drag = true;
      const rect = box.getBoundingClientRect();
      ox = e.clientX - rect.left;
      oy = e.clientY - rect.top;
    });
    document.addEventListener("mousemove", (e) => {
      if (!drag) return;
      box.style.left = `${e.clientX - ox}px`;
      box.style.top = `${e.clientY - oy}px`;
      box.style.right = "auto";
      box.style.bottom = "auto";
    });
    document.addEventListener("mouseup", () => (drag = false));

    // HEADER BUTTONS
    settingsBtn.onclick = () => switchToTools();
    backBtn.onclick = () => switchToMonitor();

    closeBtn.onclick = () => {
      // Only available in Monitor mode
      if (running) {
        clearInterval(interval);
        running = false;
      }
      box.remove();
      panelBox = null;
      logBox = null;
      opener.style.display = "flex";
    };

    // Start in monitor mode
    switchToMonitor();
  }

  // ==============================
  // BUILD TOOLS CONTENT
  // ==============================
  function buildToolsContent(root) {
    const content = document.createElement("div");
    Object.assign(content.style, {
      flex: "1",
      padding: "10px 12px",
      display: "flex",
      flexDirection: "column",
      gap: "12px",
      fontSize: "13px",
      overflowY: "auto",
    });
    root.appendChild(content);

    // ===== SECTION: PLAYER SELECTOR =====
    const playerSection = document.createElement("div");

    const playerTitle = document.createElement("div");
    playerTitle.textContent = "Player selector";
    Object.assign(playerTitle.style, {
      marginBottom: "4px",
      fontWeight: "600",
      fontSize: "13px",
      opacity: 0.9,
    });

    const playerRow = document.createElement("div");
    Object.assign(playerRow.style, {
      display: "flex",
      alignItems: "center",
      gap: "6px",
    });

    const playerSelect = document.createElement("select");
    Object.assign(playerSelect.style, {
      flex: "1",
      padding: "6px",
      borderRadius: "6px",
      background: "rgba(30,30,30,0.9)",
      border: "1px solid #555",
      color: "white",
      cursor: "pointer",
      appearance: "none",
    });

    function updatePlayerDropdown() {
      const cells = document.querySelectorAll(
        'div.tabulator-cell[tabulator-field="item"]'
      );
      const names = new Set();
      cells.forEach((c) => {
        const name = c.textContent.trim();
        if (name.length > 0) names.add(name);
      });

      const sorted = [...names].sort((a, b) => a.localeCompare(b));

      playerSelect.innerHTML = "";
      sorted.forEach((name) => {
        const opt = document.createElement("option");
        opt.value = name;
        opt.textContent = name;
        playerSelect.appendChild(opt);
      });
    }

    const refreshBtn = document.createElement("span");
    refreshBtn.textContent = "⟲";
    Object.assign(refreshBtn.style, {
      cursor: "pointer",
      fontSize: "18px",
      transition: "transform 0.4s ease",
    });

    let rotation = 0;
    refreshBtn.onclick = () => {
      rotation -= 360;
      refreshBtn.style.transform = `rotate(${rotation}deg)`;
      updatePlayerDropdown();
    };

    playerRow.append(playerSelect, refreshBtn);

    const selectBtn = document.createElement("button");
    selectBtn.textContent = "🔎 Select";
    Object.assign(selectBtn.style, {
      padding: "6px 10px",
      borderRadius: "6px",
      background: "rgba(255,255,255,0.1)",
      color: "white",
      cursor: "pointer",
      border: "1px solid #666",
      marginTop: "6px",
      width: "100%",
    });

    selectBtn.onclick = () => {
      const target = playerSelect.value.trim().toLowerCase();
      if (!target) return;

      selectBtn.disabled = true;
      selectBtn.style.opacity = "0.6";
      selectBtn.style.cursor = "default";
      selectBtn.style.animation = "selectPulse 0.35s ease";

      const cells = document.querySelectorAll(
        'div.tabulator-cell[tabulator-field="item"]'
      );

      let matched = 0;
      cells.forEach((cell) => {
        if (cell.textContent.trim().toLowerCase() === target) {
          cell.click();
          matched++;
        }
      });

      addLog(`Selected ${matched} items of ${playerSelect.value}`);

      setTimeout(() => {
        selectBtn.disabled = false;
        selectBtn.style.opacity = "1";
        selectBtn.style.cursor = "pointer";
        selectBtn.style.animation = "";
      }, 350);
    };

    playerSection.append(playerTitle, playerRow, selectBtn);
    content.appendChild(playerSection);

    // ===== SECTION: BULK PRICE SETTER =====
    const priceSection = document.createElement("div");

    const priceTitle = document.createElement("div");
    priceTitle.textContent = "Bulk price setter (FC Enhancer)";
    Object.assign(priceTitle.style, {
      marginTop: "4px",
      marginBottom: "4px",
      fontWeight: "600",
      fontSize: "13px",
      opacity: 0.9,
    });

    const priceRow = document.createElement("div");
    Object.assign(priceRow.style, {
      display: "flex",
      alignItems: "center",
      gap: "6px",
    });

    const minusBtn = document.createElement("button");
    minusBtn.textContent = "−";
    Object.assign(minusBtn.style, {
      width: "32px",
      height: "32px",
      borderRadius: "6px",
      border: "1px solid #444",
      background: "rgba(255,255,255,0.08)",
      color: "white",
      fontSize: "18px",
      cursor: "pointer",
    });

    const priceInput = document.createElement("input");
    priceInput.classList.add("no-arrows");
    Object.assign(priceInput, {
      type: "text",
      placeholder: "e.g. 1200",
    });
    Object.assign(priceInput.style, {
      flex: "1",
      padding: "6px",
      borderRadius: "6px",
      background: "rgba(30,30,30,0.9)",
      border: "1px solid #555",
      color: "white",
      fontSize: "14px",
      textAlign: "center",
    });
    priceInput.oninput = () => {
      priceInput.value = priceInput.value.replace(/\D/g, "");
    };


    // GETSTEP FUNCTION FOR +/- BUTTONS
     function getStepFutMonitor(price) {
         if (price < 10000) return 100;
         if (price < 50000) return 250;
         if (price < 100000) return 500;
         return 1000;
     }

    const plusBtn = document.createElement("button");
    plusBtn.textContent = "+";
    Object.assign(plusBtn.style, {
      width: "32px",
      height: "32px",
      borderRadius: "6px",
      border: "1px solid #444",
      background: "rgba(255,255,255,0.08)",
      color: "white",
      fontSize: "18px",
      cursor: "pointer",
    });

    minusBtn.onclick = () => {
      let val = Number(priceInput.value) || 0;
      const step = getStepFutMonitor(val)
      val = Math.max(0, val - step);
      priceInput.value = val || "";
    };

    plusBtn.onclick = () => {
      let val = Number(priceInput.value) || 0;
      const step = getStepFutMonitor(val)
      val += step;
      priceInput.value = val;
    };

    priceRow.append(minusBtn, priceInput, plusBtn);

    const setPriceBtn = document.createElement("button");
    setPriceBtn.textContent = "Set price";
    Object.assign(setPriceBtn.style, {
      padding: "6px 10px",
      borderRadius: "6px",
      background: "rgba(255,255,255,0.1)",
      color: "white",
      cursor: "pointer",
      border: "1px solid #666",
      marginTop: "6px",
      width: "100%",
    });



    setPriceBtn.onclick = () => {

      // Determine price step based on EA tier system
     function getStep(price) {
         if (price <= 10000) return 100;
         if (price <= 50000) return 250;
         if (price <= 100000) return 500;
         return 1000;
     }

      const desired = Number(priceInput.value);
      if (!desired || desired < 200) {
        addLog("Invalid price entered.", false);
        return;
      }

      // --- SAFE FIXED PRICE TOGGLE (your working version) ---
      const toggleRow = document.querySelector("div[class='panelActionRow'] div[class='ut-toggle-cell-view']");
      const toggleControl = toggleRow?.querySelector(".ut-toggle-control");

      if (toggleControl) {
        const isOn = toggleControl.classList.contains("toggled");

        // Only toggle ON if it is currently OFF
        if (!isOn) {
          toggleRow.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
          toggleRow.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));

          addLog("Enabled 'List at Fixed Price' toggle.", false);
        }
      }

      setPriceBtn.disabled = true;
      setPriceBtn.style.opacity = "0.6";
      setPriceBtn.style.cursor = "default";
      setPriceBtn.style.animation = "selectPulse 0.35s ease";

      const panel = document.querySelector(".pop-up-table");
      if (!panel) {
        addLog("Price panel not found.", false);
        setTimeout(() => {
          setPriceBtn.disabled = false;
          setPriceBtn.style.opacity = "1";
          setPriceBtn.style.cursor = "pointer";
          setPriceBtn.style.animation = "";
        }, 350);
        return;
      }

      const inputs = panel.querySelectorAll("input[placeholder='Any']");
      if (inputs.length < 2) {
        addLog("Price inputs not found.", false);
        setTimeout(() => {
          setPriceBtn.disabled = false;
          setPriceBtn.style.opacity = "1";
          setPriceBtn.style.cursor = "pointer";
          setPriceBtn.style.animation = "";
        }, 350);
        return;
      }

      const startInput = inputs[0];
      const buyNowInput = inputs[1];

      const step = getStep(desired);
      const startPrice = Math.max(desired - step, 0);


      // FC Enhancer quirk: set BuyNow (index 1) first, then Start (index 0)
      buyNowInput.value = desired;
      ["input", "change"].forEach((evt) => {
        buyNowInput.dispatchEvent(new Event(evt, { bubbles: true }));
      });

      startInput.value = startPrice;
      ["input", "change"].forEach((evt) => {
        startInput.dispatchEvent(new Event(evt, { bubbles: true }));
      });

      addLog(
        `Set Price → Buy Now: ${desired}`,
      );

      setTimeout(() => {
        setPriceBtn.disabled = false;
        setPriceBtn.style.opacity = "1";
        setPriceBtn.style.cursor = "pointer";
        setPriceBtn.style.animation = "";
      }, 350);
    };

    priceSection.append(priceTitle, priceRow, setPriceBtn);
    content.appendChild(priceSection);

    // ===== SECTION: WAIT TIME PRESETS =====
    const waitSection = document.createElement("div");

    const waitTitle = document.createElement("div");
    waitTitle.textContent = "Wait Time";
    Object.assign(waitTitle.style, {
      marginTop: "10px",
      marginBottom: "6px",
      fontWeight: "600",
      fontSize: "14px",
      opacity: "0.9",
    });

    const waitRow = document.createElement("div");
    Object.assign(waitRow.style, {
      display: "flex",
      flexWrap: "wrap",
      gap: "6px",
      marginBottom: "4px",
    });

    const presets = [
      { min: 15, max: 20 },
      { min: 15, max: 25 },
      { min: 20, max: 25 },
      { min: 12, max: 15 },
    ];

    presets.forEach((p) => {
      const btn = document.createElement("button");
      btn.textContent = `${p.min} - ${p.max}`;
      Object.assign(btn.style, {
        padding: "6px 10px",
        borderRadius: "6px",
        background: "rgba(255,255,255,0.1)",
        border: "1px solid #666",
        color: "white",
        cursor: "pointer",
        fontSize: "13px",
        flex: "1 0 45%",
        textAlign: "center",
      });

      btn.onclick = () => {
        const w = getWaitTimeInputs();
        if (!w) {
          addLog("Wait time inputs not found.", false);
          return;
        }

        const { minInput, maxInput } = w;

        // FC Enhancer double-bug workaround:
        // 1) Set MAX first (avoids MIN=8 bug)
        maxInput.value = p.max;
        ["input", "change"].forEach((evt) =>
          maxInput.dispatchEvent(new Event(evt, { bubbles: true }))
        );

        // 2) Set MIN
        minInput.value = p.min;
        ["input", "change"].forEach((evt) =>
          minInput.dispatchEvent(new Event(evt, { bubbles: true }))
        );

        // 3) Set MAX again (avoids clamping to old MIN)
        maxInput.value = p.max;
        ["input", "change"].forEach((evt) =>
          maxInput.dispatchEvent(new Event(evt, { bubbles: true }))
        );

        addLog(`Set Wait Time → ${p.min} to ${p.max} seconds`);
      };

      waitRow.appendChild(btn);
    });

    waitSection.append(waitTitle, waitRow);
    content.appendChild(waitSection);

    // ===== SECTION: GENERAL SETTINGS =====
    const generalSection = document.createElement("div");

    const generalTitle = document.createElement("div");
    generalTitle.textContent = "General";
    Object.assign(generalTitle.style, {
      marginTop: "10px",
      marginBottom: "6px",
      fontWeight: "600",
      fontSize: "13px",
      opacity: 0.9,
    });

    const rateRow = document.createElement("div");
    Object.assign(rateRow.style, {
      display: "flex",
      alignItems: "center",
      gap: "6px",
    });

    const rateLabel = document.createElement("span");
    rateLabel.textContent = "Refresh (sec):";
    Object.assign(rateLabel.style, {
      minWidth: "90px",
    });

    const rateInput = document.createElement("input");
    Object.assign(rateInput, {
      type: "number",
      min: "5",
      max: "600",
      value: settings.refreshRateSec,
    });
    Object.assign(rateInput.style, {
      flex: "1",
      padding: "4px 6px",
      borderRadius: "6px",
      border: "1px solid #555",
      background: "rgba(30,30,30,0.9)",
      color: "white",
      outline: "none",
    });

    rateInput.onchange = () => {
      const val = Number(rateInput.value);
      if (val >= 5 && val <= 600) {
        settings.refreshRateSec = val;
        localStorage.setItem("fut_refreshRateSec", val);
        if (running) {
          startMonitorLoop();
        }
        addLog(`Monitor refresh set to ${val}s`);
      }
    };

    rateRow.append(rateLabel, rateInput);

    const clearBtn = document.createElement("button");
    clearBtn.textContent = "Clear logs";
    Object.assign(clearBtn.style, {
      padding: "6px 10px",
      borderRadius: "6px",
      background: "rgba(255,255,255,0.1)",
      color: "white",
      cursor: "pointer",
      border: "1px solid #666",
      marginTop: "6px",
      width: "100%",
    });
    clearBtn.onclick = () => {
      if (logBox) logBox.innerHTML = "";
    };

    generalSection.append(generalTitle, rateRow, clearBtn);
    content.appendChild(generalSection);
  }

  // OPEN PANEL FROM FLOATING BUTTON
  opener.onclick = () => {
    opener.style.display = "none";
    openPanel();
  };
})();
