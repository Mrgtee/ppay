// Browser-only test provider discovery. The matching EIP-6963 wallet is selected
// through the actual picker; a separate injected provider is deliberately wrong.
export async function installTestWallet(context, binding) {
  await context.addInitScript((binding) => {
    const icon =
      "data:image/svg+xml," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#603beb"/><path d="M10 9h8a5 5 0 0 1 0 10h-3v6h-5z" fill="white"/></svg>',
      );
    const provider = {
      request: (args) => window[binding](args),
      on: () => {},
      removeListener: () => {},
    };
    const decoy = {
      request: async ({ method }) => {
        if (method === "eth_chainId") return "0x61";
        if (method === "eth_accounts") return [];
        throw Error("The unselected wallet must never be used for signing.");
      },
      on: () => {},
      removeListener: () => {},
    };
    Object.defineProperty(window, "ethereum", {
      value: decoy,
      configurable: false,
    });
    const announce = () => {
      for (const detail of [
        {
          info: {
            uuid: "c9b4e67a-efe9-4fac-bcd5-2a4f058cae81",
            name: "Ppay Test Wallet",
            rdns: "app.ppay.testwallet",
            icon,
          },
          provider,
        },
        {
          info: {
            uuid: "c9b4e67a-efe9-4fac-bcd5-2a4f058cae82",
            name: "Other Test Wallet",
            rdns: "app.ppay.otherwallet",
            icon,
          },
          provider: decoy,
        },
      ])
        window.dispatchEvent(
          new CustomEvent("eip6963:announceProvider", {
            detail: Object.freeze(detail),
          }),
        );
    };
    window.addEventListener("eip6963:requestProvider", announce);
    announce();
  }, binding);
}

export async function connectTestWallet(page, address) {
  const current = page.getByRole("button", {
    name: new RegExp(address.slice(0, 6), "i"),
  });
  try {
    await current.waitFor({ timeout: 5000 });
    return;
  } catch {}
  await page
    .getByRole("button", { name: "Connect wallet", exact: true })
    .click();
  await page.getByRole("button", { name: /Ppay Test Wallet/i }).click();
  await current.waitFor({ timeout: 30000 });
}
