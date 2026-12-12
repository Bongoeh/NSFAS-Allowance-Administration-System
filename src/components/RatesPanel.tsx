import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Save } from 'lucide-react';
import { ALLOWANCE_GROUPS, ALLOWANCE_TYPES } from '../data/seedData';
import { formatDateShort, formatRand, VerificationService } from '../services/verificationService';
import { AllowanceRate, AllowanceTypeId, SystemUser } from '../types/nsfas';

interface RatesPanelProps {
  rates: AllowanceRate[];
  currentUser: SystemUser;
  onUpdateRates: (updatedRates: AllowanceRate[]) => void;
  onSwitchToAdmin?: () => void;
}

export const RatesPanel: React.FC<RatesPanelProps> = ({
  rates,
  currentUser,
  onUpdateRates,
  onSwitchToAdmin,
}) => {
  const [draftAmounts, setDraftAmounts] = useState<Record<AllowanceTypeId, string>>(() => {
    const init: Record<string, string> = {};
    for (const r of rates) {
      init[r.typeId] = String(r.monthlyAmount);
    }
    return init as Record<AllowanceTypeId, string>;
  });
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const r of rates) {
      next[r.typeId] = String(r.monthlyAmount);
    }
    setDraftAmounts(next as Record<AllowanceTypeId, string>);
  }, [rates]);

  const isAdmin = currentUser.role === 'SYSTEM_ADMIN';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const now = new Date().toISOString();
    const nextRates = rates.map((r) => {
      const monthly = Math.max(0, Number(draftAmounts[r.typeId]) || 0);
      return {
        ...r,
        monthlyAmount: monthly,
        annualAmount: monthly * 10,
        updatedAt: now,
        updatedBy: currentUser.name,
      };
    });
    onUpdateRates(nextRates);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const previewRates: AllowanceRate[] = rates.map((r) => ({
    ...r,
    monthlyAmount: Math.max(0, Number(draftAmounts[r.typeId]) || 0),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            NSFAS Allowance Rates & Group Policy
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Maintain annually published NSFAS university allowance amounts (FR2, BR6) and group entitlements (BR2)
          </p>
        </div>

        {!isAdmin && (
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              <span>Currently signed in as {currentUser.name} ({currentUser.roleLabel})</span>
            </span>
            {onSwitchToAdmin && (
              <button
                type="button"
                onClick={onSwitchToAdmin}
                className="rounded-lg bg-[#1B365D] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#142947] whitespace-nowrap shrink-0"
              >
                Switch to Admin (Siyabonga Zulu)
              </button>
            )}
          </div>
        )}
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-xs font-medium text-[#15803D]">
          <CheckCircle2 className="h-4 w-4" />
          <span>2026 allowance rates saved and logged to the audit trail.</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                2026 Published Allowance Types
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Living allowance baseline is R 1,716.00/mo; adjust other components per NSFAS schedule
              </p>
            </div>
            <button
              type="submit"
              disabled={!isAdmin}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-medium text-white hover:bg-[#142947] disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Rates</span>
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {ALLOWANCE_TYPES.map((t) => {
              const rate = rates.find((r) => r.typeId === t.typeId);
              const val = Number(draftAmounts[t.typeId]) || 0;
              return (
                <div
                  key={t.typeId}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 pr-4">
                    <div className="text-sm font-semibold text-slate-900">
                      {t.typeName}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{t.description}</p>
                    {rate && (
                      <div className="mt-1 text-[11px] text-slate-400">
                        Last updated {formatDateShort(rate.updatedAt)} by {rate.updatedBy}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div>
                      <label
                        htmlFor={`rate-${t.typeId}`}
                        className="block text-[11px] font-medium text-slate-500"
                      >
                        Monthly (ZAR)
                      </label>
                      <input
                        id={`rate-${t.typeId}`}
                        type="number"
                        min={0}
                        step={1}
                        disabled={!isAdmin}
                        value={draftAmounts[t.typeId]}
                        onChange={(e) =>
                          setDraftAmounts((prev) => ({
                            ...prev,
                            [t.typeId]: e.target.value,
                          }))
                        }
                        className="mt-1 w-32 rounded-lg border border-slate-200 px-3 py-1.5 text-right font-mono text-sm font-medium text-slate-900 focus:border-[#1B365D] focus:outline-none disabled:bg-slate-50"
                      />
                    </div>
                    <div className="w-28 text-right">
                      <div className="text-[11px] text-slate-500">10-Mo Annual</div>
                      <div className="mt-1 font-mono text-sm font-medium text-slate-700 tabular-nums">
                        {formatRand(val * 10)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </form>

        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Allowance Group Entitlements
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Calculated monthly disbursement per student group (FR6, BR2)
          </p>

          <div className="mt-4 divide-y divide-slate-100">
            {ALLOWANCE_GROUPS.map((grp) => {
              const calc = VerificationService.calculateAmount(grp.groupId, previewRates);
              return (
                <div key={grp.groupId} className="py-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-semibold text-slate-900">
                      {grp.groupName}
                    </span>
                    <span className="font-mono text-base font-bold text-[#1B365D] tabular-nums">
                      {formatRand(calc.total)}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span>Living Allowance</span>
                      <span className="font-mono tabular-nums">
                        {formatRand(calc.breakdown.living)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Learning Materials</span>
                      <span className="font-mono tabular-nums">
                        {formatRand(calc.breakdown.learningMaterials)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Accommodation</span>
                      <span className="font-mono tabular-nums">
                        {grp.includesAccommodation
                          ? formatRand(calc.breakdown.accommodation)
                          : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Transport</span>
                      <span className="font-mono tabular-nums">
                        {grp.includesTransport
                          ? formatRand(calc.breakdown.transport)
                          : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
