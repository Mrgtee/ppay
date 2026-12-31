"use client";
import { useEffect, useState } from "react";
import { formatEther, type Hex } from "viem";
import {
  amountUnits,
  client,
  decryptAmount,
  errorText,
  getSdk,
  getWallet,
  mockAbi,
  money,
  requireEscrow,
  TOKEN,
  tokenAbi,
  UNDERLYING,
  waitForTx,
} from "../lib/network";
import { useWallet } from "./use-wallet";
import { DeploymentNotice, Notice, TxLink, WalletButton } from "./ui";
export default function WalletPanel() {
  const wallet = useWallet();
  const [ordinary, setOrdinary] = useState<bigint>(),
    [confidential, setConfidential] = useState<bigint>(),
    [gas, setGas] = useState<string>(),
    [amount, setAmount] = useState("10");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [tx, setTx] = useState<Hex>();
  useEffect(() => {
    setOrdinary(undefined);
    setConfidential(undefined);
    setGas(undefined);
  }, [wallet.address]);
  async function refresh(reveal = false) {
    if (!wallet.address) return;
    const [balance, gas] = await Promise.all([
      client.readContract({
        address: UNDERLYING,
        abi: mockAbi,
        functionName: "balanceOf",
        args: [wallet.address],
      }),
      client.getBalance({ address: wallet.address }),
    ]);
    if (!wallet.isCurrent()) return;
    setOrdinary(balance);
    setGas(formatEther(gas));
    if (reveal) {
      const wc = await getWallet(wallet.address);
      const handle = await client.readContract({
        address: TOKEN,
        abi: tokenAbi,
        functionName: "confidentialBalanceOf",
        args: [wallet.address],
      });
      const value = await decryptAmount(wc, handle, TOKEN);
      if (wallet.isCurrent()) setConfidential(value);
    }
  }
  async function perform(
    action: "refresh" | "reveal" | "mint" | "shield" | "revoke",
  ) {
    if (!wallet.address) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (action === "refresh" || action === "reveal") {
        await refresh(action === "reveal");
        return;
      }
      const wc = await getWallet(wallet.address);
      if (action === "mint") {
        const value = amountUnits(amount);
        if (value > 1000_000000n)
          throw Error("Mint up to 1,000 mock USDC at once.");
        setMessage("Confirm the mint of test tokens in your wallet.");
        const simulated = await client.simulateContract({
          account: wallet.address,
          address: UNDERLYING,
          abi: mockAbi,
          functionName: "mint",
          args: [wallet.address, value],
        });
        const hash = await wc.writeContract(simulated.request);
        setTx(hash);
        await waitForTx(hash);
      } else if (action === "shield") {
        const value = amountUnits(amount);
        setMessage(
          "Confirm token wrapping. The ordinary token amount is visible onchain.",
        );
        const sdk = await getSdk(wc);
        try {
          const result = await sdk.createWrappedToken(TOKEN).shield(value);
          setTx(result.txHash);
        } finally {
          sdk.terminate();
        }
      } else if (action === "revoke") {
        const hash = await wc.writeContract({
          account: wallet.address,
          chain: wc.chain,
          address: TOKEN,
          abi: tokenAbi,
          functionName: "setOperator",
          args: [requireEscrow(), 0],
        });
        setTx(hash);
        await waitForTx(hash);
      }
      await refresh(false);
      setConfidential(undefined);
      setMessage("Confirmed on BSC testnet.");
    } catch (e) {
      setError(errorText(e));
      setMessage("");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="workspace">
      <div className="page-head">
        <div>
          <span className="eyebrow">Testnet wallet</span>
          <h1>Wallet</h1>
          <p>
            Get test funds, shield them into cUSDC, and check your confidential
            balance.
          </p>
        </div>
        <WalletButton busy={wallet.connecting || busy} />
      </div>
      <DeploymentNotice />
      <div className="grid">
        <div className="panel">
          <div className="balance-card">
            <span className="small">Confidential balance</span>
            <div className="claim-number">
              {confidential === undefined ? "••••" : money(confidential)}{" "}
              <span className="small">cUSDC</span>
            </div>
            <button
              className="button"
              disabled={!wallet.address || busy}
              onClick={() =>
                confidential === undefined
                  ? perform("reveal")
                  : setConfidential(undefined)
              }
            >
              {confidential === undefined ? "Reveal balance" : "Hide balance"}
            </button>
          </div>
          <div className="details">
            <div className="detail">
              <span>Ordinary mock USDC</span>
              <strong>{ordinary === undefined ? "—" : money(ordinary)}</strong>
            </div>
            <div className="detail">
              <span>Testnet gas</span>
              <strong>{gas === undefined ? "—" : gas + " tBNB"}</strong>
            </div>
          </div>
          <button
            className="button secondary full"
            disabled={!wallet.address || busy}
            onClick={() => perform("refresh")}
          >
            Refresh balances
          </button>
          <div className="field" style={{ marginTop: 22 }}>
            <label htmlFor="wallet-amount">Amount of mock USDC</label>
            <input
              id="wallet-amount"
              value={amount}
              inputMode="decimal"
              disabled={busy}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="actions">
            <button
              className="button secondary"
              disabled={!wallet.address || busy}
              onClick={() => perform("mint")}
            >
              Mint test USDC
            </button>
            <button
              className="button primary"
              disabled={!wallet.address || busy}
              onClick={() => perform("shield")}
            >
              Shield into cUSDC
            </button>
          </div>
          <Notice message={wallet.error} kind="error" />
          <Notice message={error} kind="error" />
          <Notice message={message} />
          <TxLink hash={tx} />
        </div>
        <aside className="panel">
          <h2>Get started</h2>
          <ol className="small muted">
            <li>Connect a wallet to BSC testnet.</li>
            <li>
              Claim free tBNB from a{" "}
              <a
                className="text-link"
                target="_blank"
                rel="noreferrer"
                href="https://docs.bnbchain.org/bnb-smart-chain/developers/faucet/"
              >
                testnet faucet
              </a>
              .
            </li>
            <li>Mint mock USDC and shield the amount you want to use.</li>
          </ol>
          <p className="notice">
            Shielding converts ordinary mock USDC into confidential cUSDC. The
            initial amount can be visible onchain; subsequent confidential
            payment amounts remain encrypted.
          </p>
          <button
            className="button secondary full"
            disabled={!wallet.address || busy}
            onClick={() => perform("revoke")}
          >
            Revoke Ppay operator approval
          </button>
          <p className="small muted" style={{ marginTop: 10 }}>
            Operator access is limited to the time you approve. Revoking it
            prevents future funding until you approve again.
          </p>
        </aside>
      </div>
    </section>
  );
}
