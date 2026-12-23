import {
  BrowserProvider,
  Contract,
  ZeroAddress,
  formatUnits,
  isAddress,
  parseUnits
} from "https://cdn.jsdelivr.net/npm/ethers@6.13.5/dist/ethers.min.js";
import { CLT_CONFIG } from "./config.js";

const NETWORKS = {
  31337: {
    chainId: 31337,
    chainIdHex: "0x7a69",
    name: "Hardhat Local",
    rpcUrls: ["http://127.0.0.1:8545"],
    nativeCurrency: { name: "Hardhat ETH", symbol: "ETH", decimals: 18 },
    explorerBase: "",
    defaultDemoSink: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
  },
  11155111: {
    chainId: 11155111,
    chainIdHex: "0xaa36a7",
    name: "Ethereum Sepolia",
    rpcUrls: ["https://rpc.sepolia.org"],
    nativeCurrency: { name: "Sepolia ETH", symbol: "ETH", decimals: 18 },
    explorerBase: "https://sepolia.etherscan.io",
    defaultDemoSink: "0x000000000000000000000000000000000000dEaD"
  }
};

const MAX_HISTORY_ITEMS = 15;
const HISTORY_KEY_PREFIX = "clt_tx_history_v1_";

const state = {
  provider: null,
  signer: null,
  account: null,
  chainId: null,
  contract: null,
  contractAddress: "",
  decimals: 18,
  symbol: "CLT",
  busy: false,
  pendingRedemption: null
};

const el = {
  networkPill: document.getElementById("networkPill"),
  networkDot: document.getElementById("networkDot"),
  networkLabel: document.getElementById("networkLabel"),
  switchLocalBtn: document.getElementById("switchLocalBtn"),
  switchSepoliaBtn: document.getElementById("switchSepoliaBtn"),
  connectBtn: document.getElementById("connectBtn"),
  guardBanner: document.getElementById("guardBanner"),
  guardTitle: document.getElementById("guardTitle"),
  guardMessage: document.getElementById("guardMessage"),
  guardActions: document.getElementById("guardActions"),
  lastSyncText: document.getElementById("lastSyncText"),
  refreshBtn: document.getElementById("refreshBtn"),
  tokenIdentityValue: document.getElementById("tokenIdentityValue"),
  tokenDecimalsValue: document.getElementById("tokenDecimalsValue"),
  totalSupplyValue: document.getElementById("totalSupplyValue"),
  balanceValue: document.getElementById("balanceValue"),
  connectedAccountValue: document.getElementById("connectedAccountValue"),
  contractAddressValue: document.getElementById("contractAddressValue"),
  copyContractBtn: document.getElementById("copyContractBtn"),
  contractExplorerLink: document.getElementById("contractExplorerLink"),
  txBanner: document.getElementById("txBanner"),
  txStatusBadge: document.getElementById("txStatusBadge"),
  txStatusTitle: document.getElementById("txStatusTitle"),
  txStatusMessage: document.getElementById("txStatusMessage"),
  txHashRow: document.getElementById("txHashRow"),
  txHashText: document.getElementById("txHashText"),
  txExplorerLink: document.getElementById("txExplorerLink"),
  transferForm: document.getElementById("transferForm"),
  transferTo: document.getElementById("transferTo"),
  transferAmount: document.getElementById("transferAmount"),
  approveForm: document.getElementById("approveForm"),
  approveSpender: document.getElementById("approveSpender"),
  approveAmount: document.getElementById("approveAmount"),
  revokeBtn: document.getElementById("revokeBtn"),
  transferFromForm: document.getElementById("transferFromForm"),
  fromOwner: document.getElementById("fromOwner"),
  fromTo: document.getElementById("fromTo"),
  fromAmount: document.getElementById("fromAmount"),
  allowanceCheckForm: document.getElementById("allowanceCheckForm"),
  checkOwner: document.getElementById("checkOwner"),
  checkSpender: document.getElementById("checkSpender"),
  useMyAddressBtn: document.getElementById("useMyAddressBtn"),
  allowanceResultValue: document.getElementById("allowanceResultValue"),
  historyList: document.getElementById("historyList"),
  clearHistoryBtn: document.getElementById("clearHistoryBtn"),
  redeemModal: document.getElementById("redeemModal"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  cancelModalBtn: document.getElementById("cancelModalBtn"),
  redeemConfirmForm: document.getElementById("redeemConfirmForm"),
  modalSubtitle: document.getElementById("modalSubtitle"),
  modalTierName: document.getElementById("modalTierName"),
  modalTierAmount: document.getElementById("modalTierAmount"),
  redeemSinkAddress: document.getElementById("redeemSinkAddress"),
  confirmRedeemBtn: document.getElementById("confirmRedeemBtn")
};

function shortAddress(addr) {
  if (!addr || addr.length < 10) return addr || "";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function formatToken(rawAmount, decimals = state.decimals) {
  const formatted = formatUnits(rawAmount, decimals);
  const [whole, frac = ""] = formatted.split(".");
  const trimmedFrac = frac.slice(0, 4).replace(/0+$/, "");
  const wholeFormatted = Number(whole).toLocaleString("en-US");
  return trimmedFrac ? `${wholeFormatted}.${trimmedFrac}` : wholeFormatted;
}

function resolveContractAddress(chainId) {
  if (!chainId) return "";
  if (Number(CLT_CONFIG.chainId) === Number(chainId) && isAddress(CLT_CONFIG.address)) {
    return CLT_CONFIG.address;
  }
  const mapped = CLT_CONFIG.deployments?.[String(chainId)];
  if (mapped && isAddress(mapped)) {
    return mapped;
  }
  return "";
}

function getExplorerTxUrl(chainId, hash) {
  const net = NETWORKS[Number(chainId)];
  if (!net || !net.explorerBase || !hash) return "";
  return `${net.explorerBase}/tx/${hash}`;
}

function getExplorerAddressUrl(chainId, addr) {
  const net = NETWORKS[Number(chainId)];
  if (!net || !net.explorerBase || !addr) return "";
  return `${net.explorerBase}/address/${addr}`;
}

function setInteractiveEnabled(enabled) {
  const guarded = document.querySelectorAll("[data-requires-contract]");
  guarded.forEach((node) => {
    node.disabled = !enabled || state.busy;
  });
  el.refreshBtn.disabled = !enabled || state.busy;
}

function showGuardBanner(title, message, actions = []) {
  el.guardTitle.textContent = title;
  el.guardMessage.textContent = message;
  el.guardActions.innerHTML = "";
  actions.forEach(({ label, onClick, variant = "btn-plum" }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `btn btn-sm ${variant}`;
    btn.textContent = label;
    btn.addEventListener("click", onClick);
    el.guardActions.appendChild(btn);
  });
  el.guardBanner.classList.remove("hidden");
}

function hideGuardBanner() {
  el.guardBanner.classList.add("hidden");
  el.guardActions.innerHTML = "";
}

function updateTxBanner({ status, title, message, hash = "", chainId = state.chainId }) {
  el.txBanner.classList.remove("hidden");
  el.txStatusBadge.className = "badge";
  if (status === "pending") {
    el.txStatusBadge.classList.add("badge-pending");
    el.txStatusBadge.textContent = "PENDING";
  } else if (status === "confirmed") {
    el.txStatusBadge.classList.add("badge-confirmed");
    el.txStatusBadge.textContent = "CONFIRMED";
  } else {
    el.txStatusBadge.classList.add("badge-failed");
    el.txStatusBadge.textContent = "ERROR";
  }

  el.txStatusTitle.textContent = title;
  el.txStatusMessage.textContent = message;

  if (hash) {
    el.txHashText.textContent = hash;
    el.txHashRow.classList.remove("hidden");
    const explorerUrl = getExplorerTxUrl(chainId, hash);
    if (explorerUrl) {
      el.txExplorerLink.href = explorerUrl;
      el.txExplorerLink.classList.remove("hidden");
    } else {
      el.txExplorerLink.classList.add("hidden");
    }
  } else {
    el.txHashRow.classList.add("hidden");
    el.txExplorerLink.classList.add("hidden");
  }
}

function getHistoryStorageKey(chainId) {
  return `${HISTORY_KEY_PREFIX}${chainId || "default"}`;
}

function loadHistory(chainId = state.chainId) {
  try {
    const raw = localStorage.getItem(getHistoryStorageKey(chainId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(items, chainId = state.chainId) {
  try {
    localStorage.setItem(
      getHistoryStorageKey(chainId),
      JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS))
    );
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}

function upsertHistoryEntry(entry) {
  const items = loadHistory(entry.chainId);
  const existingIdx = items.findIndex((item) => item.id === entry.id);
  if (existingIdx >= 0) {
    items[existingIdx] = { ...items[existingIdx], ...entry };
  } else {
    items.unshift(entry);
  }
  saveHistory(items, entry.chainId);
  renderHistory(entry.chainId);
}

function renderHistory(chainId = state.chainId) {
  const items = loadHistory(chainId);
  if (!items.length) {
    el.historyList.innerHTML =
      '<p class="muted empty-state">No transactions recorded on this network in local storage yet.</p>';
    return;
  }

  el.historyList.innerHTML = "";
  items.forEach((item) => {
    const row = document.createElement("div");
    row.className = "history-item";

    const main = document.createElement("div");
    main.className = "history-main";

    const titleLine = document.createElement("div");
    titleLine.className = "history-title";

    const badge = document.createElement("span");
    badge.className = `badge ${
      item.status === "confirmed"
        ? "badge-confirmed"
        : item.status === "pending"
          ? "badge-pending"
          : "badge-failed"
    }`;
    badge.textContent = item.status.toUpperCase();

    const actionStrong = document.createElement("strong");
    actionStrong.textContent = item.action;

    const timeSpan = document.createElement("span");
    timeSpan.className = "history-meta";
    timeSpan.textContent = new Date(item.timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });

    titleLine.append(badge, actionStrong, timeSpan);

    const summaryP = document.createElement("p");
    summaryP.className = "history-meta mono-wrap";
    summaryP.textContent = item.summary;

    main.append(titleLine, summaryP);
    row.appendChild(main);

    if (item.hash) {
      const explorerUrl = getExplorerTxUrl(item.chainId, item.hash);
      if (explorerUrl) {
        const link = document.createElement("a");
        link.className = "btn btn-outline-plum btn-sm";
        link.href = explorerUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = `Tx ${shortAddress(item.hash)} (Etherscan)`;
        row.appendChild(link);
      } else {
        const hashSpan = document.createElement("span");
        hashSpan.className = "history-meta mono-wrap";
        hashSpan.textContent = shortAddress(item.hash);
        row.appendChild(hashSpan);
      }
    }

    el.historyList.appendChild(row);
  });
}

function validateAddressInput(rawValue, label) {
  const value = (rawValue || "").trim();
  if (!isAddress(value)) {
    throw new Error(`${label} must be a valid 0x Ethereum address.`);
  }
  if (value.toLowerCase() === ZeroAddress) {
    throw new Error(`${label} cannot be the 0x0000...0000 zero address.`);
  }
  return value;
}

function validatePositiveAmountInput(rawValue, label = "Amount") {
  const value = (rawValue || "").trim();
  if (!/^\d+(\.\d{1,18})?$/.test(value)) {
    throw new Error(`${label} must be a positive number with up to 18 decimals.`);
  }
  const parsed = parseUnits(value, state.decimals);
  if (parsed <= 0n) {
    throw new Error(`${label} must be greater than 0 CLT.`);
  }
  return { raw: value, wei: parsed };
}

function formatContractError(error) {
  if (!error) return "Transaction failed.";

  if (
    error.code === "ACTION_REJECTED" ||
    error.code === 4001 ||
    error?.info?.error?.code === 4001
  ) {
    return "MetaMask signature request was rejected by the user.";
  }

  if (error.code === "INSUFFICIENT_FUNDS") {
    return "Insufficient ETH in your wallet to pay gas fees on this network.";
  }

  const rawData =
    error.data ||
    error?.info?.error?.data?.data ||
    error?.info?.error?.data ||
    error?.error?.data;

  if (typeof rawData === "string" && rawData.startsWith("0x") && state.contract) {
    try {
      const parsed = state.contract.interface.parseError(rawData);
      if (parsed) {
        if (parsed.name === "ERC20InsufficientBalance") {
          const [, balance, needed] = parsed.args;
          return `Insufficient CLT balance: wallet has ${formatToken(balance)} CLT, but ${formatToken(needed)} CLT is required.`;
        }
        if (parsed.name === "ERC20InsufficientAllowance") {
          const [, allowance, needed] = parsed.args;
          return `Insufficient CLT allowance: remaining allowance is ${formatToken(allowance)} CLT, but ${formatToken(needed)} CLT was requested.`;
        }
        if (parsed.name === "ERC20InvalidReceiver" || parsed.name === "ERC20InvalidSpender") {
          return "ERC-20 contract rejected the zero address (0x0).";
        }
        return `Contract reverted with ${parsed.name}.`;
      }
    } catch {
      // Fall through to text heuristics.
    }
  }

  const msg = error.shortMessage || error.reason || error.message || "Transaction failed.";
  if (/ERC20InsufficientBalance/i.test(msg)) {
    return "Insufficient CLT balance for this transaction.";
  }
  if (/ERC20InsufficientAllowance/i.test(msg)) {
    return "Insufficient CLT allowance for this transferFrom request.";
  }
  return msg;
}

async function switchNetwork(targetChainId) {
  if (!window.ethereum) {
    showGuardBanner(
      "MetaMask Not Detected",
      "Install MetaMask in your browser to connect and switch networks."
    );
    return;
  }

  const target = NETWORKS[Number(targetChainId)];
  if (!target) return;

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: target.chainIdHex }]
    });
  } catch (err) {
    const code = err?.code ?? err?.data?.originalError?.code;
    if (code === 4902 || /unrecognized chain/i.test(err?.message || "")) {
      try {
        const addParams = {
          chainId: target.chainIdHex,
          chainName: target.name,
          rpcUrls: target.rpcUrls,
          nativeCurrency: target.nativeCurrency
        };
        if (target.explorerBase) {
          addParams.blockExplorerUrls = [target.explorerBase];
        }
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [addParams]
        });
      } catch (addErr) {
        updateTxBanner({
          status: "error",
          title: "Network Switch Failed",
          message: formatContractError(addErr)
        });
      }
    } else if (code !== 4001) {
      updateTxBanner({
        status: "error",
        title: "Network Switch Failed",
        message: formatContractError(err)
      });
    }
  }
}

async function syncWalletAndContract(requestAccounts = false) {
  if (!window.ethereum) {
    state.provider = null;
    state.signer = null;
    state.account = null;
    state.chainId = null;
    state.contract = null;
    el.networkDot.className = "status-dot warn";
    el.networkLabel.textContent = "MetaMask Missing";
    el.connectBtn.textContent = "MetaMask Required";
    el.connectBtn.disabled = true;
    setInteractiveEnabled(false);
    showGuardBanner(
      "MetaMask Extension Required",
      "No injected Ethereum wallet was found. Install MetaMask to interact with CLT on Hardhat (31337) or Sepolia (11155111)."
    );
    renderHistory(31337);
    return;
  }

  const provider = new BrowserProvider(window.ethereum);
  state.provider = provider;

  const accounts = await provider.send(
    requestAccounts ? "eth_requestAccounts" : "eth_accounts",
    []
  );
  state.account = accounts[0] || null;

  const network = await provider.getNetwork();
  state.chainId = Number(network.chainId);

  const supportedNet = NETWORKS[state.chainId];
  el.connectBtn.disabled = false;
  el.connectBtn.textContent = state.account
    ? `Connected: ${shortAddress(state.account)}`
    : "Connect MetaMask";

  if (!state.account) {
    el.networkDot.className = "status-dot";
    el.networkLabel.textContent = supportedNet
      ? `${supportedNet.name} (${state.chainId})`
      : `Chain ${state.chainId}`;
    el.connectedAccountValue.textContent = "Not connected";
    el.balanceValue.textContent = "— CLT";
    state.contract = null;
    state.contractAddress = "";
    setInteractiveEnabled(false);
    showGuardBanner(
      "Connect MetaMask Wallet",
      "Click Connect MetaMask to view your CLT balance and run shared-ledger actions.",
      [
        {
          label: "Connect MetaMask",
          variant: "btn-coral",
          onClick: () => connectWallet()
        }
      ]
    );
    renderHistory(state.chainId);
    return;
  }

  el.connectedAccountValue.textContent = state.account;

  if (!supportedNet) {
    el.networkDot.className = "status-dot warn";
    el.networkLabel.textContent = `Unsupported Chain (${state.chainId})`;
    state.contract = null;
    state.contractAddress = "";
    setInteractiveEnabled(false);
    showGuardBanner(
      "Unsupported Network Detected",
      `MetaMask is connected to chainId ${state.chainId}. Switch to Hardhat Local (31337) or Ethereum Sepolia (11155111).`,
      [
        {
          label: "Switch to Hardhat (31337)",
          variant: "btn-plum",
          onClick: () => switchNetwork(31337)
        },
        {
          label: "Switch to Sepolia (11155111)",
          variant: "btn-coral",
          onClick: () => switchNetwork(11155111)
        }
      ]
    );
    renderHistory(state.chainId);
    return;
  }

  el.networkDot.className = "status-dot ok";
  el.networkLabel.textContent = `${supportedNet.name} (${state.chainId})`;

  const resolvedAddress = resolveContractAddress(state.chainId);
  const hasAbi = Array.isArray(CLT_CONFIG.abi) && CLT_CONFIG.abi.length > 0;
  if (!resolvedAddress || !hasAbi) {
    state.contract = null;
    state.contractAddress = "";
    el.contractAddressValue.textContent = "Not deployed for this chain";
    el.copyContractBtn.classList.add("hidden");
    el.contractExplorerLink.classList.add("hidden");
    setInteractiveEnabled(false);
    showGuardBanner(
      "Contract Config Missing for Active Network",
      `No CampusLoyaltyToken deployment is recorded in frontend/config.js for ${supportedNet.name} (${state.chainId}). Run scripts/deploy.js for this network or switch networks.`
    );
    renderHistory(state.chainId);
    return;
  }

  const code = await provider.getCode(resolvedAddress);
  if (!code || code === "0x") {
    state.contract = null;
    state.contractAddress = resolvedAddress;
    el.contractAddressValue.textContent = resolvedAddress;
    setInteractiveEnabled(false);
    showGuardBanner(
      "Contract Bytecode Not Found",
      `No contract bytecode found at ${resolvedAddress} on ${supportedNet.name}. Restarting a local Hardhat node clears state — re-run deploy:local.`
    );
    renderHistory(state.chainId);
    return;
  }

  hideGuardBanner();
  state.signer = await provider.getSigner();
  state.contractAddress = resolvedAddress;
  state.contract = new Contract(resolvedAddress, CLT_CONFIG.abi, state.signer);

  el.contractAddressValue.textContent = resolvedAddress;
  el.copyContractBtn.classList.remove("hidden");

  const addrExplorerUrl = getExplorerAddressUrl(state.chainId, resolvedAddress);
  if (addrExplorerUrl) {
    el.contractExplorerLink.href = addrExplorerUrl;
    el.contractExplorerLink.classList.remove("hidden");
  } else {
    el.contractExplorerLink.classList.add("hidden");
  }

  setInteractiveEnabled(true);
  await refreshLedgerReadouts();
  renderHistory(state.chainId);
}

async function connectWallet() {
  try {
    await syncWalletAndContract(true);
  } catch (err) {
    updateTxBanner({
      status: "error",
      title: "Wallet Connection Cancelled",
      message: formatContractError(err)
    });
  }
}

async function refreshLedgerReadouts() {
  if (!state.contract || !state.account) return;
  try {
    const [name, symbol, decimals, totalSupply, balance] = await Promise.all([
      state.contract.name(),
      state.contract.symbol(),
      state.contract.decimals(),
      state.contract.totalSupply(),
      state.contract.balanceOf(state.account)
    ]);

    state.decimals = Number(decimals);
    state.symbol = symbol;

    el.tokenIdentityValue.textContent = `${name} (${symbol})`;
    el.tokenDecimalsValue.textContent = `${state.decimals} decimals · Fixed supply`;
    el.totalSupplyValue.textContent = `${formatToken(totalSupply)} ${symbol}`;
    el.balanceValue.textContent = `${formatToken(balance)} ${symbol}`;
    el.lastSyncText.textContent = `Last synced at ${new Date().toLocaleTimeString()} on ${NETWORKS[state.chainId].name}.`;
  } catch (err) {
    updateTxBanner({
      status: "error",
      title: "Ledger Readout Failed",
      message: formatContractError(err)
    });
  }
}

async function executeContractTx({ actionLabel, summaryText, txPromiseFn }) {
  if (!state.contract || !state.account) {
    throw new Error("Connect MetaMask on a supported network with a deployed contract first.");
  }

  state.busy = true;
  setInteractiveEnabled(true);
  const entryId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  try {
    updateTxBanner({
      status: "pending",
      title: `${actionLabel} — Awaiting MetaMask Signature`,
      message: summaryText
    });

    const tx = await txPromiseFn(state.contract);
    upsertHistoryEntry({
      id: entryId,
      action: actionLabel,
      summary: summaryText,
      status: "pending",
      hash: tx.hash,
      chainId: state.chainId,
      timestamp: Date.now()
    });

    updateTxBanner({
      status: "pending",
      title: `${actionLabel} — Pending Confirmation`,
      message: "Transaction broadcast. Waiting for block confirmation...",
      hash: tx.hash,
      chainId: state.chainId
    });

    await tx.wait(1);

    upsertHistoryEntry({
      id: entryId,
      action: actionLabel,
      summary: summaryText,
      status: "confirmed",
      hash: tx.hash,
      chainId: state.chainId,
      timestamp: Date.now()
    });

    updateTxBanner({
      status: "confirmed",
      title: `${actionLabel} — Confirmed`,
      message: summaryText,
      hash: tx.hash,
      chainId: state.chainId
    });

    await refreshLedgerReadouts();
    return tx;
  } catch (err) {
    const readable = formatContractError(err);
    upsertHistoryEntry({
      id: entryId,
      action: actionLabel,
      summary: `${summaryText} — ${readable}`,
      status: "failed",
      hash: err?.transaction?.hash || "",
      chainId: state.chainId,
      timestamp: Date.now()
    });
    updateTxBanner({
      status: "error",
      title: `${actionLabel} — Failed`,
      message: readable,
      hash: err?.transaction?.hash || "",
      chainId: state.chainId
    });
    throw err;
  } finally {
    state.busy = false;
    setInteractiveEnabled(Boolean(state.contract && state.account));
  }
}

el.connectBtn.addEventListener("click", connectWallet);
el.switchLocalBtn.addEventListener("click", () => switchNetwork(31337));
el.switchSepoliaBtn.addEventListener("click", () => switchNetwork(11155111));
el.refreshBtn.addEventListener("click", refreshLedgerReadouts);

el.copyContractBtn.addEventListener("click", async () => {
  if (!state.contractAddress) return;
  try {
    await navigator.clipboard.writeText(state.contractAddress);
    el.copyContractBtn.textContent = "Copied!";
    setTimeout(() => {
      el.copyContractBtn.textContent = "Copy Address";
    }, 1500);
  } catch {
    el.copyContractBtn.textContent = "Copy failed";
  }
});

el.useMyAddressBtn.addEventListener("click", () => {
  if (state.account) {
    el.checkOwner.value = state.account;
  }
});

el.clearHistoryBtn.addEventListener("click", () => {
  saveHistory([], state.chainId);
  renderHistory(state.chainId);
});

el.transferForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const to = validateAddressInput(el.transferTo.value, "Recipient address");
    const amount = validatePositiveAmountInput(el.transferAmount.value, "Transfer amount");
    await executeContractTx({
      actionLabel: "Direct Transfer",
      summaryText: `Sent ${amount.raw} CLT to ${shortAddress(to)}`,
      txPromiseFn: (contract) => contract.transfer(to, amount.wei)
    });
    el.transferForm.reset();
  } catch (err) {
    if (!err.code && !err.info) {
      updateTxBanner({
        status: "error",
        title: "Validation Error",
        message: err.message
      });
    }
  }
});

el.approveForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const spender = validateAddressInput(el.approveSpender.value, "Spender address");
    const amount = validatePositiveAmountInput(el.approveAmount.value, "Allowance amount");
    await executeContractTx({
      actionLabel: "Approve Allowance",
      summaryText: `Approved ${amount.raw} CLT for spender ${shortAddress(spender)}`,
      txPromiseFn: (contract) => contract.approve(spender, amount.wei)
    });
  } catch (err) {
    if (!err.code && !err.info) {
      updateTxBanner({
        status: "error",
        title: "Validation Error",
        message: err.message
      });
    }
  }
});

el.revokeBtn.addEventListener("click", async () => {
  try {
    const spender = validateAddressInput(el.approveSpender.value, "Spender address");
    await executeContractTx({
      actionLabel: "Revoke Allowance",
      summaryText: `Revoked allowance to 0 CLT for ${shortAddress(spender)}`,
      txPromiseFn: (contract) => contract.approve(spender, 0n)
    });
    el.approveAmount.value = "0";
  } catch (err) {
    if (!err.code && !err.info) {
      updateTxBanner({
        status: "error",
        title: "Validation Error",
        message: err.message
      });
    }
  }
});

el.transferFromForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const owner = validateAddressInput(el.fromOwner.value, "Owner address");
    const destination = validateAddressInput(el.fromTo.value, "Destination address");
    const amount = validatePositiveAmountInput(el.fromAmount.value, "Delegated transfer amount");
    await executeContractTx({
      actionLabel: "Delegated transferFrom",
      summaryText: `Transferred ${amount.raw} CLT from ${shortAddress(owner)} to ${shortAddress(destination)}`,
      txPromiseFn: (contract) => contract.transferFrom(owner, destination, amount.wei)
    });
    el.transferFromForm.reset();
  } catch (err) {
    if (!err.code && !err.info) {
      updateTxBanner({
        status: "error",
        title: "Validation Error",
        message: err.message
      });
    }
  }
});

el.allowanceCheckForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    if (!state.contract) {
      throw new Error("Connect MetaMask on a deployed network first.");
    }
    const owner = validateAddressInput(el.checkOwner.value, "Owner address");
    const spender = validateAddressInput(el.checkSpender.value, "Spender address");
    const allowance = await state.contract.allowance(owner, spender);
    el.allowanceResultValue.textContent = `${formatToken(allowance)} ${state.symbol}`;
  } catch (err) {
    updateTxBanner({
      status: "error",
      title: "Allowance Lookup Error",
      message: formatContractError(err)
    });
  }
});

function openRedeemModal(tierName, tierAmount) {
  const net = NETWORKS[Number(state.chainId)] || NETWORKS[31337];
  state.pendingRedemption = { tierName, tierAmount };
  el.modalTierName.textContent = tierName;
  el.modalTierAmount.textContent = `${tierAmount} CLT`;
  el.modalSubtitle.textContent =
    "Review this simulated perk redemption preview before confirming the ledger transfer.";
  el.redeemSinkAddress.value = net.defaultDemoSink;
  el.redeemModal.showModal();
}

function closeRedeemModal() {
  state.pendingRedemption = null;
  if (el.redeemModal.open) {
    el.redeemModal.close();
  }
}

document.querySelectorAll(".redeem-trigger").forEach((btn) => {
  btn.addEventListener("click", () => {
    openRedeemModal(btn.dataset.tierName, btn.dataset.tierAmount);
  });
});

el.closeModalBtn.addEventListener("click", closeRedeemModal);
el.cancelModalBtn.addEventListener("click", closeRedeemModal);

el.redeemConfirmForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!state.pendingRedemption) return;

  const { tierName, tierAmount } = state.pendingRedemption;
  try {
    const sink = validateAddressInput(el.redeemSinkAddress.value, "Demo treasury address");
    const amountWei = parseUnits(String(tierAmount), state.decimals);
    closeRedeemModal();
    await executeContractTx({
      actionLabel: `Simulated Redemption (${tierAmount} CLT)`,
      summaryText: `${tierName}: simulated ledger transfer of ${tierAmount} CLT to ${shortAddress(sink)}`,
      txPromiseFn: (contract) => contract.transfer(sink, amountWei)
    });
  } catch (err) {
    if (!err.code && !err.info) {
      updateTxBanner({
        status: "error",
        title: "Simulated Redemption Error",
        message: err.message
      });
    }
  }
});

if (window.ethereum) {
  window.ethereum.on("accountsChanged", () => {
    syncWalletAndContract(false);
  });
  window.ethereum.on("chainChanged", () => {
    syncWalletAndContract(false);
  });
}

syncWalletAndContract(false);
