import { useState } from "react";
import { Calculator, Play, Sparkles } from "lucide-react";
import DashboardLayout from "../components/layout/DashboardLayout";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import ErrorMessage from "../components/ui/ErrorMessage";
import AIText from "../components/ui/AIText";
import api from "../services/api";
import type { SimulationResult } from "../types";
import { formatCurrency } from "../utils/format";

interface Slider {
  key: "price" | "quantity" | "cost";
  label: string;
  hint: string;
  value: number;
  set: (v: number) => void;
}

const PRESETS = [
  { label: "Price -10%, volume +15%", price: -10, quantity: 15, cost: 0 },
  { label: "Price +5%, volume -3%", price: 5, quantity: -3, cost: 0 },
  { label: "Costs -15%", price: 0, quantity: 0, cost: -15 },
];

export default function SimulatorPage() {
  const [price, setPrice] = useState(0);
  const [quantity, setQuantity] = useState(0);
  const [cost, setCost] = useState(0);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post<SimulationResult>("/ai/simulate", {
        price_change_pct: price,
        quantity_change_pct: quantity,
        cost_change_pct: cost,
      });
      setResult(data);
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(detail || "The simulation could not run. Please try again.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const sliders: Slider[] = [
    { key: "price", label: "Price change", hint: "per unit selling price", value: price, set: setPrice },
    { key: "quantity", label: "Volume change", hint: "units sold", value: quantity, set: setQuantity },
    { key: "cost", label: "Cost change", hint: "per unit cost", value: cost, set: setCost },
  ];

  const better = (result?.delta.profit ?? 0) >= 0;

  return (
    <DashboardLayout>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Calculator className="w-5 h-5 text-brand-blue" />
          What-If Simulator
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Change price, volume or cost and see the effect on your real numbers
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card lg:col-span-1">
          <h2 className="text-sm font-semibold text-slate-200 mb-4">Scenario</h2>

          <div className="space-y-5">
            {sliders.map(({ key, label, hint, value, set }) => (
              <div key={key}>
                <div className="flex items-baseline justify-between mb-2">
                  <label className="text-xs font-medium text-slate-300">{label}</label>
                  <span
                    className={`font-mono text-sm ${value === 0 ? "text-slate-500" : value > 0 ? "text-[#6fae8c]" : "text-[#c96a5f]"}`}
                  >
                    {value > 0 ? "+" : ""}
                    {value}%
                  </span>
                </div>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  step={1}
                  value={value}
                  onChange={(e) => set(Number(e.target.value))}
                  className="w-full accent-[#c9a45c]"
                />
                <p className="text-[11px] text-slate-500 mt-1">{hint}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-navy-700">
            <p className="text-[11px] uppercase tracking-wider text-slate-500 mb-2">Presets</p>
            <div className="space-y-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => { setPrice(p.price); setQuantity(p.quantity); setCost(p.cost); }}
                  className="w-full text-left text-xs px-3 py-2 rounded-lg bg-navy-900 border border-navy-700 text-slate-300 hover:border-brand-blue/40 hover:text-white transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <button onClick={run} disabled={loading} className="btn-primary w-full mt-5 flex items-center justify-center gap-2">
            {loading ? <LoadingSpinner size="sm" /> : <Play className="w-4 h-4" />}
            {loading ? "Calculating..." : "Run simulation"}
          </button>
        </div>

        <div className="lg:col-span-2 space-y-5">
          {error && <ErrorMessage message={error} retry={run} />}

          {!result && !error && !loading && (
            <div className="card">
              <div className="text-center py-14 text-slate-500 text-sm">
                <Calculator className="w-12 h-12 mx-auto mb-3 text-slate-600" />
                <p>Set a scenario and run it to see the projected revenue and profit.</p>
                <p className="text-xs mt-2 text-slate-600">
                  All arithmetic runs in Python on your uploaded rows.
                </p>
              </div>
            </div>
          )}

          {result && (
            <>
              <div className="card">
                <h2 className="text-sm font-semibold text-slate-200 mb-4">Projected impact</h2>

                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-lg border border-navy-700 bg-navy-900 p-4">
                    <p className="text-[11px] uppercase tracking-wider text-slate-500 mb-2">Today</p>
                    <p className="text-xs text-slate-400">Revenue</p>
                    <p className="text-lg font-bold text-white">{formatCurrency(result.baseline.revenue)}</p>
                    <p className="text-xs text-slate-400 mt-2">Profit</p>
                    <p className="text-lg font-bold text-white">{formatCurrency(result.baseline.profit)}</p>
                    <p className="text-xs text-slate-500 mt-2">
                      Margin {result.baseline.profit_margin_pct?.toFixed(1) ?? "N/A"}%
                    </p>
                  </div>

                  <div className="rounded-lg border border-brand-blue/30 bg-brand-blue/5 p-4">
                    <p className="text-[11px] uppercase tracking-wider text-brand-blue mb-2">Projected</p>
                    <p className="text-xs text-slate-400">Revenue</p>
                    <p className="text-lg font-bold text-white">{formatCurrency(result.scenario.revenue)}</p>
                    <p className="text-xs text-slate-400 mt-2">Profit</p>
                    <p className="text-lg font-bold text-white">{formatCurrency(result.scenario.profit)}</p>
                    <p className="text-xs text-slate-500 mt-2">
                      Margin {result.scenario.profit_margin_pct?.toFixed(1) ?? "N/A"}%
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                  <span className={better ? "text-[#6fae8c]" : "text-[#c96a5f]"}>
                    Profit {better ? "up" : "down"} {formatCurrency(Math.abs(result.delta.profit ?? 0))} (
                    {result.delta.profit_pct !== null ? `${result.delta.profit_pct > 0 ? "+" : ""}${result.delta.profit_pct}%` : "N/A"})
                  </span>
                  <span className="text-slate-400">
                    Revenue {result.delta.revenue_pct !== null && result.delta.revenue_pct > 0 ? "+" : ""}
                    {result.delta.revenue_pct}%
                  </span>
                  {result.break_even_volume_pct !== null && (
                    <span className="text-slate-400">
                      Break-even needs{" "}
                      <span className="text-slate-200">
                        {result.break_even_volume_pct > 0 ? "+" : ""}
                        {result.break_even_volume_pct}%
                      </span>{" "}
                      volume
                    </span>
                  )}
                </div>
              </div>

              {result.categories.length > 0 && (
                <div className="card">
                  <h2 className="text-sm font-semibold text-slate-200 mb-4">By category</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs uppercase tracking-wider text-slate-500 border-b border-navy-700">
                          <th className="pb-2 font-medium">Category</th>
                          <th className="pb-2 font-medium text-right">Today</th>
                          <th className="pb-2 font-medium text-right">Projected</th>
                          <th className="pb-2 font-medium text-right">Change</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-navy-700/60">
                        {result.categories.map((c) => (
                          <tr key={c.category}>
                            <td className="py-2.5 text-slate-200">{c.category}</td>
                            <td className="py-2.5 text-right text-slate-400">{formatCurrency(c.baseline_revenue)}</td>
                            <td className="py-2.5 text-right text-slate-200">{formatCurrency(c.scenario_revenue)}</td>
                            <td className={`py-2.5 text-right ${c.delta >= 0 ? "text-[#6fae8c]" : "text-[#c96a5f]"}`}>
                              {c.delta >= 0 ? "+" : ""}
                              {formatCurrency(c.delta)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="card">
                <h2 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-brand-blue" />
                  Gemini on this scenario
                </h2>
                <AIText content={result.explanation} />
                <p className="text-xs text-slate-500 mt-4 pt-3 border-t border-navy-700">
                  {result.assumptions}
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
