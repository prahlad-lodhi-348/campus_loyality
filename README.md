# Campus Loyalty Token (CLT)

> **Educational Prototype Disclaimer**
> Campus Loyalty Token (`CLT`) is an educational shared-ledger ERC-20 prototype demonstrating token balances, direct transfers, allowance delegation (`approve` / `transferFrom`), allowance revocation, and simulated perk redemption previews.
> It is **NOT** a real payment system, point-of-sale checkout, merchant settlement rail, or offline-value system.

---

## 1. Project Identity & Scope

- **Token Name & Symbol:** `Campus Loyalty Token` (`CLT`)
- **Decimals:** `18`
- **Fixed Total Supply:** `1,000 CLT` (`1,000 * 10^18` base units), minted once to the deployer in the constructor.
- **Strictly Forbidden Features (Omitted by Design):** No external minting, no burning, no payable checkout, no transfer fees, and no custom ownership/admin privileges.

## 2. Pinned Tech Stack

| Layer | Technology / Version |
| :--- | :--- |
| Smart Contract | Solidity `0.8.20` + `@openzeppelin/contracts@5.2.0` (standard `ERC20`) |
| Dev & Test Framework | `hardhat@2.26.3`, Node.js `22.x` (`.nvmrc`), `ethers@6.13.5` |
| Frontend | Zero-build static HTML, CSS (custom properties + responsive Grid/Flex), ES-module JS |
| Networks | Hardhat Local (`chainId: 31337`) and Ethereum Sepolia (`chainId: 11155111`) |
| Hosting | GitHub + Vercel static deployment (`frontend/` output directory via `vercel.json`) |

## 3. Repository Structure

```text
campus_loyality/
├── contracts/
│   └── CampusLoyaltyToken.sol    # Minimal fixed-supply OpenZeppelin ERC-20
├── scripts/
│   └── deploy.js                 # Deploys CLT and writes frontend/config.js
├── test/
│   └── CampusLoyaltyToken.test.js# 5 Chai/Hardhat unit tests
├── frontend/
│   ├── index.html                # Responsive UI + simulated 3-tier redemption modal
│   ├── styles.css                # Coral (#ff6b57), Deep Plum (#2b193d), White (#ffffff)
│   ├── app.js                    # Zero-build ethers v6 ES-module wallet & ledger logic
│   └── config.js                 # Auto-generated { address, chainId, abi, deployments }
├── docs/
│   └── PRESENTATION_OUTLINE.md   # 15-slide PPTX deck outline & verification checklist
├── .env.example                  # Template for Sepolia RPC URL and testnet private key
├── .gitignore                    # Excludes .env, node_modules, cache, artifacts
├── .nvmrc                        # Node 22 target
├── hardhat.config.js             # Pinned 0.8.20 compiler + 31337 & 11155111 networks
├── package.json                  # Pinned dependencies and npm scripts
└── vercel.json                   # Static Vercel output configuration (frontend/)
```

---

## 4. New-PC Clone & Setup

```bash
# 1. Clone the repository
git clone <YOUR_GITHUB_REPO_URL>
cd campus_loyality

# 2. Use Node.js 22.x (recommended)
nvm use || node -v

# 3. Install pinned dependencies
npm install

# 4. Create local environment file (needed only for Sepolia deployment)
cp .env.example .env
```

---

## 5. Compile & Run Automated Tests

```bash
npx hardhat compile
npx hardhat test
```

The test suite in `test/CampusLoyaltyToken.test.js` verifies:
1. Token metadata (`Campus Loyalty Token`, `CLT`, `18` decimals) and `1,000 CLT` minted solely to the deployer.
2. Direct `transfer` (`A -> B`) and updated balances.
3. `approve` (`A -> B`), partial `transferFrom` (`B` moving tokens `A -> destination`), and remaining allowance check.
4. Revoking allowance back to `0` while keeping `totalSupply` fixed at `1,000 CLT`.
5. Reverts on insufficient balance (`ERC20InsufficientBalance`) and over-allowance `transferFrom` (`ERC20InsufficientAllowance`).

---

## 6. Local End-to-End Run (Hardhat Node + MetaMask)

1. **Start the local Hardhat JSON-RPC node** (Terminal 1):
   ```bash
   npx hardhat node
   ```
2. **Deploy CLT locally and sync `frontend/config.js`** (Terminal 2):
   ```bash
   npx hardhat run scripts/deploy.js --network localhost
   ```
   This writes `{ address, chainId, abi, deployments }` to `frontend/config.js` automatically.
3. **Serve the static frontend** (Terminal 2):
   ```bash
   python3 -m http.server 4173 --directory frontend
   ```
   Open `http://127.0.0.1:4173` in a browser with MetaMask installed.
4. **Configure MetaMask for Hardhat Local:**
   - Use the **Hardhat (31337)** switch button in the UI (automatically calls `wallet_switchEthereumChain` / `wallet_addEthereumChain` for `http://127.0.0.1:8545`, `chainId 31337`), or add it manually in MetaMask.
   - Import a test account private key printed by `npx hardhat node` (never use these public Hardhat keys on real networks!).

---

## 7. Ethereum Sepolia Deployment

1. Fill in `.env` (never commit `.env`):
   ```env
   SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY
   SEPOLIA_PRIVATE_KEY=0xYOUR_DEDICATED_TESTNET_PRIVATE_KEY
   ```
2. Fund your dedicated testnet deployer wallet with Sepolia ETH from a public faucet.
3. Deploy and auto-update `frontend/config.js`:
   ```bash
   npx hardhat run scripts/deploy.js --network sepolia
   ```
4. Verify `frontend/config.js` shows `"chainId": 11155111` and the deployed Sepolia contract address, then commit `frontend/config.js` (never `.env`) before pushing to GitHub/Vercel.

---

## 8. Vercel Static Deployment

`vercel.json` is preconfigured for zero-build static hosting:
- **Framework Preset:** Other (`framework: null`)
- **Build Command:** None (`""`)
- **Output Directory:** `frontend`

Connect the GitHub repository in Vercel and deploy directly. No bundler or backend server is required.

---

## 9. Troubleshooting

- **Sepolia Faucet / RPC Issues:**
  - Public Sepolia RPC endpoints occasionally rate-limit `eth_getCode` or `eth_call`. Prefer a free dedicated RPC key (Alchemy/Infura) in `.env` for deployment and switch MetaMask's Sepolia RPC if transactions stall.
  - Ensure your deployer wallet holds enough Sepolia ETH (e.g., `0.02+` Sepolia ETH) before running `deploy:sepolia`.
- **MetaMask Nonce Mismatch After Restarting Hardhat Node:**
  - Restarting `npx hardhat node` resets chain state to block `0`. In MetaMask, open **Settings -> Advanced -> Clear activity tab data** for the Hardhat Local network and re-run `npm run deploy:local`.
- **"Contract Bytecode Not Found" in UI:**
  - `frontend/config.js` points to an address with no deployed bytecode on the currently selected network. Re-run `deploy:local` or `deploy:sepolia`, or switch MetaMask to the matching network.
- **User Rejected Signature (`4001`):**
  - The UI catches rejected MetaMask prompts cleanly and marks no state mutation. Re-submit when ready.

---

## 10. Viva Walkthrough Notes

- **Why OpenZeppelin `ERC20` v5.2.0?** Battle-tested standard implementation with built-in custom errors (`ERC20InsufficientBalance`, `ERC20InsufficientAllowance`, `ERC20InvalidReceiver`) and zero custom surface area for bugs.
- **Why fixed supply & no admin roles?** Prevents arbitrary inflation, rug-pull minting, or privileged freezes—making the shared-ledger rules transparent and immutable upon deployment.
- **How does delegation work?** `approve(spender, amount)` writes to `_allowances[owner][spender]`. The spender then calls `transferFrom(owner, destination, amount)`, which atomically decrements the allowance and moves tokens. Revoking sets allowance back to `0`.
- **How is the UI kept in sync?** `scripts/deploy.js` reads the compiled Hardhat artifact ABI and deployed address and writes `frontend/config.js` programmatically, preventing manual copy-paste mismatches.
- **What is the Redemption Catalog?** A client-side preview modal for 3 educational perk tiers (`5`, `10`, `20 CLT`) that asks for explicit user confirmation and triggers a standard ERC-20 `transfer` to a demo treasury address—explicitly not a real merchant checkout.
# campus_loyality
# campus_loyality
