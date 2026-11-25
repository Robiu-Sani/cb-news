import { saveMarketDataAction, saveMarketOverviewAction } from "@/app/admin/market-actions";
import type { MarketDataFields } from "@/models/market-data";
import type { MarketOverviewFields } from "@/models/market-overview";

type MarketKind = MarketDataFields["kind"];

const kindLabels: Record<MarketKind, string> = {
  gold: "Gold price",
  "exchange-rate": "Exchange rate",
  stock: "Stock quote",
  index: "Market index",
};

function localDateTimeValue() {
  return new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export function MarketDataManager({
  kind,
  items,
  overviews = [],
}: {
  kind: MarketKind;
  items: MarketDataFields[];
  overviews?: MarketOverviewFields[];
}) {
  const isStockData = kind === "stock" || kind === "index";
  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold">Add a source-attributed record</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Records are appended as history. Only manual or delayed values can be
          entered here; source, quote time and data status are shown publicly.
        </p>
        <form action={saveMarketDataAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          {kind === "index" ? (
            <label className="grid gap-1 text-sm">
              Record type
              <select className="rounded-md border bg-background px-3 py-2" name="kind">
                <option value="index">Market index</option>
                <option value="stock">Stock quote</option>
              </select>
            </label>
          ) : (
            <input type="hidden" name="kind" value={kind} />
          )}
          {isStockData ? (
            <label className="grid gap-1 text-sm">
              Exchange
              <select className="rounded-md border bg-background px-3 py-2" name="exchange" required>
                <option value="DSE">Dhaka Stock Exchange</option>
                <option value="CSE">Chittagong Stock Exchange</option>
              </select>
            </label>
          ) : null}
          <Field label="Symbol" name="symbol" required />
          <Field label="Display name" name="name" required />
          <Field label="Price / rate" name="price" type="number" step="any" required />
          {kind === "gold" ? (
            <>
              <Field label="Unit (for example: per bhori)" name="unit" required />
              <p className="self-end text-xs text-muted-foreground">
                Use symbols GOLD_22K, GOLD_21K, GOLD_18K and GOLD_TRADITIONAL
                for the standard gold grades.
              </p>
            </>
          ) : null}
          <Field
            label={kind === "exchange-rate" ? "Rate currency" : "Currency"}
            name="currency"
            defaultValue={kind === "exchange-rate" ? "BDT" : "BDT"}
            required
          />
          {isStockData ? (
            <>
              <Field label="Change" name="change" type="number" step="any" />
              <Field
                label="Change percent"
                name="changePercent"
                type="number"
                step="any"
              />
            </>
          ) : null}
          <Field label="Source name" name="sourceName" required />
          <Field label="Source URL" name="sourceUrl" type="url" />
          <label className="grid gap-1 text-sm">
            Data status
            <select className="rounded-md border bg-background px-3 py-2" name="dataStatus">
              <option value="manual">Manual</option>
              <option value="delayed">Delayed</option>
            </select>
          </label>
          <Field
            label="Quote time (Bangladesh time)"
            name="quotedAt"
            type="datetime-local"
            defaultValue={localDateTimeValue()}
            required
          />
          <button className="w-fit rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
            Save historical record
          </button>
        </form>
      </section>

      {kind === "stock" ? (
        <MarketOverviewForm overviews={overviews} />
      ) : null}

      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold">Latest records · {kindLabels[kind]}</h2>
        {items.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="p-2">Name / symbol</th>
                  <th className="p-2">Value</th>
                  <th className="p-2">Exchange</th>
                  <th className="p-2">Source / status</th>
                  <th className="p-2">Quoted</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={`${item.exchange ?? ""}-${item.symbol}`} className="border-b">
                    <td className="p-2">
                      {item.name}
                      <span className="block text-xs text-muted-foreground">
                        {item.symbol}
                      </span>
                    </td>
                    <td className="p-2">
                      {item.price} {item.currency} {item.unit ? `· ${item.unit}` : ""}
                    </td>
                    <td className="p-2">{item.exchange ?? "—"}</td>
                    <td className="p-2">
                      {item.sourceName} · {item.dataStatus ?? "manual"}
                    </td>
                    <td className="p-2">
                      {new Date(item.quotedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            No records yet. Public pages will show an unavailable state until a
            verified value is added.
          </p>
        )}
      </section>
    </div>
  );
}

function MarketOverviewForm({
  overviews,
}: {
  overviews: MarketOverviewFields[];
}) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="text-lg font-semibold">Exchange summaries and status</h2>
      <form action={saveMarketOverviewAction} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">
          Exchange
          <select className="rounded-md border bg-background px-3 py-2" name="exchange">
            <option value="DSE">DSE</option>
            <option value="CSE">CSE</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Market status
          <select className="rounded-md border bg-background px-3 py-2" name="marketStatus">
            <option value="unknown">Unknown</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm sm:col-span-2">
          Summary
          <textarea
            className="rounded-md border bg-background px-3 py-2"
            name="summary"
            rows={3}
            maxLength={1200}
            required
          />
        </label>
        <Field label="Source name" name="sourceName" required />
        <Field label="Source URL" name="sourceUrl" type="url" />
        <label className="grid gap-1 text-sm">
          Data status
          <select className="rounded-md border bg-background px-3 py-2" name="dataStatus">
            <option value="manual">Manual</option>
            <option value="delayed">Delayed</option>
          </select>
        </label>
        <Field
          label="Observed at (Bangladesh time)"
          name="observedAt"
          type="datetime-local"
          defaultValue={localDateTimeValue()}
          required
        />
        <button className="w-fit rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
          Save exchange summary
        </button>
      </form>
      <div className="mt-5 border-t pt-4">
        <h3 className="font-semibold">Recent DSE/CSE summaries</h3>
        {overviews.length ? (
          <ul className="mt-2 space-y-2 text-sm">
            {overviews.slice(0, 10).map((overview) => (
              <li key={`${overview.exchange}-${overview.observedAt.toString()}`}>
                {overview.exchange} · {overview.marketStatus} · {overview.sourceName} ·{" "}
                {new Date(overview.observedAt).toLocaleString()}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            No market summaries have been recorded.
          </p>
        )}
      </div>
    </section>
  );
}

function Field({
  label,
  name,
  type = "text",
  required = false,
  step,
  defaultValue,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  step?: string;
  defaultValue?: string;
}) {
  return (
    <label className="grid gap-1 text-sm">
      {label}
      <input
        className="rounded-md border bg-background px-3 py-2"
        name={name}
        type={type}
        required={required}
        step={step}
        defaultValue={defaultValue}
      />
    </label>
  );
}
