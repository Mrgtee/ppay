"use client";
import { useEffect, useState } from "react";
import { formatEther, parseAbiItem, type Hex } from "viem";
import {
  amountUnits,
  client,
  logClient,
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
  const [withdrawAmount, setWithdrawAmount] = useState(""),
    [disclosure, setDisclosure] = useState(false),
    [unwrapHash, setUnwrapHash] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [tx, setTx] = useState<Hex>();
  useEffect(() => {
    setOrdinary(undefined);
    setConfidential(undefined);
    setGas(undefined);
    try {
      setUnwrapHash(
        wallet.address
          ? localStorage.getItem(
              "ppay:unwrap:" + wallet.address.toLowerCase(),
            ) || ""
          : "",
      );
    } catch {
      setUnwrapHash("");
    }
    setDisclosure(false);
    setWithdrawAmount("");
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
  async function withdraw(resume = false) {
    if (!wallet.address || !disclosure || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    const storageKey = "ppay:unwrap:" + wallet.address.toLowerCase();
    const savePending = (hash: string) => {
      try {
        if (hash) localStorage.setItem(storageKey, hash);
        else localStorage.removeItem(storageKey);
      } catch {
        /* The SDK and transaction hash still support recovery. */
      }
      if (wallet.isCurrent()) setUnwrapHash(hash);
    };
    try {
      const wc = await getWallet(wallet.address);
      const sdk = await getSdk(wc);
      try {
        const wrapped = sdk.createWrappedToken(TOKEN);
        let saved = "";
        try {
          saved = localStorage.getItem(storageKey) || "";
        } catch {}
        const pending =
          saved || unwrapHash.trim() || (await wrapped.getPendingUnshield());
        if (pending && !resume) {
          savePending(pending);
          setMessage(
            "A withdrawal is already pending. Resume it instead of starting another.",
          );
          return;
        }
        if (resume && !pending)
          throw Error(
            "No pending withdrawal was found. Enter the original unwrap transaction hash if available.",
          );
        const callbacks = {
          onUnwrapSubmitted: (hash: Hex) => {
            setTx(hash);
            savePending(hash);
            setMessage(
              "Withdrawal requested. Waiting for the public conversion proof…",
            );
          },
          onFinalizing: () =>
            setMessage("Confirm the final withdrawal in your wallet."),
          onFinalizeSubmitted: (hash: Hex) => setTx(hash),
        };
        if (resume && pending) {
          if (!/^0x[0-9a-fA-F]{64}$/.test(pending))
            throw Error("Enter the full unwrap transaction hash.");
          const tx = await client.getTransaction({ hash: pending as Hex });
          if (
            tx.from.toLowerCase() !== wallet.address.toLowerCase() ||
            tx.to?.toLowerCase() !== TOKEN.toLowerCase()
          )
            throw Error(
              "This withdrawal does not belong to your connected wallet and test token.",
            );
          const receipt = await client.getTransactionReceipt({
            hash: pending as Hex,
          });
          if (receipt.status === "reverted") {
            savePending("");
            throw Error(
              "The original withdrawal reverted; no funds were withdrawn.",
            );
          }
          setTx(
            (await wrapped.resumeUnshield(pending as Hex, callbacks)).txHash,
          );
        } else {
          setMessage(
            "Confirm the confidential token withdrawal in your wallet.",
          );
          setTx(
            (await wrapped.unshield(amountUnits(withdrawAmount), callbacks))
              .txHash,
          );
        }
      } catch (e) {
        const { UnshieldAlreadyFinalizedError } = await import("@zama-fhe/sdk");
        if (!(e instanceof UnshieldAlreadyFinalizedError)) throw e;
        // Another account can finalize the request without redirecting funds.
        // Show the public finalization transaction when the event RPC is available.
        try {
          const submitted =
            e.unwrapTxHash ||
            (/^0x[0-9a-fA-F]{64}$/.test(unwrapHash)
              ? (unwrapHash as Hex)
              : undefined);
          if (submitted) {
            const original = await client.getTransactionReceipt({
              hash: submitted,
            });
            const logs = await logClient.getLogs({
              address: TOKEN,
              event: parseAbiItem(
                "event UnwrapFinalized(address indexed receiver, bytes32 indexed unwrapRequestId, bytes32 encryptedAmount, uint64 cleartextAmount)",
              ),
              args: {
                receiver: wallet.address,
                unwrapRequestId: e.unwrapRequestId as Hex,
              },
              fromBlock: original.blockNumber,
              toBlock: await logClient.getBlockNumber(),
            });
            if (logs.length === 1) setTx(logs[0].transactionHash);
          }
        } catch {
          /* The SDK confirmed the request was already finalized. */
        }
      } finally {
        sdk.terminate();
      }
      savePending("");
      if (wallet.isCurrent()) {
        setWithdrawAmount("");
        setDisclosure(false);
        setConfidential(undefined);
        await refresh(false);
        setMessage(
          "Withdrawal finalization confirmed. Check your ordinary mock USDC balance.",
        );
      }
    } catch (e) {
      setError(errorText(e));
      setMessage(
        "If the withdrawal was already requested, resume using its original transaction hash rather than starting a new one.",
      );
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
          <div style={{ marginTop: 28 }}>
            <h2>Withdraw to ordinary mock USDC</h2>
            <p className="small muted">
              Return confidential tokens to ordinary mock USDC in the same
              wallet. This conversion reveals the withdrawn amount publicly and
              requires network fees. Your remaining confidential balance stays
              encrypted.
            </p>
            <div className="field">
              <label htmlFor="withdraw-amount">Amount to withdraw</label>
              <input
                id="withdraw-amount"
                inputMode="decimal"
                placeholder="0.00"
                value={withdrawAmount}
                disabled={busy}
                onChange={(e) => setWithdrawAmount(e.target.value)}
              />
            </div>
            <label className="check-control">
              <input
                type="checkbox"
                checked={disclosure}
                disabled={busy}
                onChange={(e) => setDisclosure(e.target.checked)}
              />
              <span>I understand the withdrawn amount will be public.</span>
            </label>
            <button
              className="button secondary full"
              disabled={
                !wallet.address ||
                busy ||
                !disclosure ||
                !withdrawAmount ||
                !!unwrapHash
              }
              onClick={() => withdraw()}
            >
              Withdraw mock USDC
            </button>
            <details
              className="small muted"
              open={unwrapHash ? true : undefined}
            >
              <summary>Resume an interrupted withdrawal</summary>
              <div className="field">
                <label htmlFor="unwrap-hash">
                  Original unwrap transaction hash (if known)
                </label>
                <input
                  id="unwrap-hash"
                  value={unwrapHash}
                  disabled={busy}
                  placeholder="0x…"
                  onChange={(e) => setUnwrapHash(e.target.value)}
                />
              </div>
              <button
                className="button secondary full"
                disabled={!wallet.address || busy || !disclosure}
                onClick={() => withdraw(true)}
              >
                Resume withdrawal
              </button>
            </details>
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
