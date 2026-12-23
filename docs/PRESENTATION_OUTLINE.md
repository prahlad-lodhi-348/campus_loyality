# Campus Loyalty Token (CLT) — 15-Slide Presentation Outline & Verification Checklist

## Architecture & Transaction Flow Summary

```mermaid
flowchart LR
  User["Student / Demo Wallet (MetaMask)"] -->|"1. Connect & Chain Guard (31337 / 11155111)"| UI["Static Frontend (frontend/index.html + app.js)"]
  UI -->|"2. Reads address, chainId, ABI"| Cfg["Auto-Synced Config (frontend/config.js)"]
  UI -->|"3. ethers v6 BrowserProvider + Signer"| Contract["CampusLoyaltyToken.sol (ERC-20, 1,000 CLT)"]
  Deploy["scripts/deploy.js (Hardhat 2.26.3)"] -->|"Deploys & waits"| Contract
  Deploy -->|"Writes { address, chainId, abi }"| Cfg
```

---

## 15-Slide PPTX Deck Outline

1. **Slide 1 — Title & Scope:** Campus Loyalty Token (`CLT`): Educational Shared-Ledger ERC-20 Prototype. Team details, pinned stack summary, and explicit non-payment disclaimer.
2. **Slide 2 — Problem Context:** Why campus engagement/reward prototypes benefit from transparent, auditable shared-ledger rules rather than opaque spreadsheet points.
3. **Slide 3 — Explicit Scope Boundaries:** What CLT demonstrates (balances, direct transfers, `approve`/`transferFrom`, revocation, simulated perk previews) vs. what is explicitly excluded (real payments, merchant checkout, settlement, offline value).
4. **Slide 4 — System Architecture (Zero-Build Web3):** Smart contract layer (Solidity `0.8.20` + OpenZeppelin `5.2.0`), Hardhat `2.26.3` dev/deploy pipeline, and static Vercel-hosted HTML/CSS/JS frontend (`ethers@6.13.5`).
5. **Slide 5 — Smart Contract Design (`CampusLoyaltyToken.sol`):** Minimal `ERC20("Campus Loyalty Token", "CLT")`, `18` decimals, fixed `1,000 CLT` constructor mint, zero mint/burn/fee/admin attack surface.
6. **Slide 6 — ERC-20 Delegation & Revocation Mechanics:** Walkthrough of `allowance[owner][spender]`, `approve`, `transferFrom`, and revoking back to `0` while keeping `totalSupply` invariant.
7. **Slide 7 — Automated Deployment & Config Sync (`scripts/deploy.js`):** Eliminating stale ABI/address bugs by programmatically generating `frontend/config.js` after confirmation.
8. **Slide 8 — Automated Test Coverage (`test/CampusLoyaltyToken.test.js`):** Summary of all 5 Hardhat + Chai tests (metadata/supply, direct transfer, partial `transferFrom`, revoke to `0`, revert cases).
9. **Slide 9 — Responsive Frontend & UX Guardrails:** Coral/plum/white design system, CSS Grid (`minmax(0, 1fr)`), mobile zero-overflow layout, MetaMask connection, and `31337`/`11155111` chain-switch helper.
10. **Slide 10 — Core Ledger Workflows & Error Handling:** Live UI demonstration of Transfer, Approve, Revoke, `transferFrom`, Allowance Inspector, and decoded OpenZeppelin custom errors.
11. **Slide 11 — Simulated Perk Redemption Catalog:** 3 prototype tiers (`5 CLT`, `10 CLT`, `20 CLT`), preview modal with explicit confirmation and demo treasury `transfer` feedback.
12. **Slide 12 — Local & Sepolia Verification Results:** Local Hardhat node deployment, Sepolia testnet deployment address, Etherscan transaction links, and bounded local history log.
13. **Slide 13 — Security & Secret Hygiene:** `.gitignore` enforcement (`.env`, `node_modules`, `cache`, `artifacts`), `.env.example` template, zero hardcoded keys, and static hosting isolation.
14. **Slide 14 — Limitations & Future Academic Extensions:** Gas fee UX on public testnets, single-signer browser wallet assumption, and potential future research (e.g., ERC-2612 permit or role-scoped campus experiments).
15. **Slide 15 — Conclusion & Viva Q&A Summary:** Key takeaways, live demo readiness, and verification evidence checklist.

---

## Authentic Verification Checklist (Fill Before Submission)

Replace the placeholders below with real outputs captured from your final Sepolia deployment and UI demo run.

| Verification Item | Status | Recorded Value / Evidence |
| :--- | :--- | :--- |
| `npx hardhat compile` (Solidity `0.8.20`) | [x] Verified locally | 6 Solidity files compiled cleanly |
| `npx hardhat test` (`5 passing`) | [x] Verified locally | All 5 Chai assertions passed |
| Local Hardhat (`31337`) deployment & `frontend/config.js` sync | [x] Verified locally | Verified in local E2E audit |
| Git hygiene audit (`git status` free of `.env`, `node_modules`, `artifacts`) | [x] Verified locally | Confirmed via `.gitignore` and `git status` |
| Sepolia (`11155111`) Contract Address | [ ] Pending manual deploy | `0x...` |
| Sepolia Deployment Tx Hash | [ ] Pending manual deploy | `https://sepolia.etherscan.io/tx/0x...` |
| Sepolia Direct Transfer Tx Hash | [ ] Pending manual demo | `https://sepolia.etherscan.io/tx/0x...` |
| Sepolia Approve + `transferFrom` + Revoke Tx Hashes | [ ] Pending manual demo | `https://sepolia.etherscan.io/tx/0x...` |
| Sepolia Simulated Redemption (`5`/`10`/`20 CLT`) Tx Hash | [ ] Pending manual demo | `https://sepolia.etherscan.io/tx/0x...` |
| Screenshots (Desktop + Mobile 375px + Modal + Sepolia Etherscan) | [ ] Pending capture | Saved in submission folder |
