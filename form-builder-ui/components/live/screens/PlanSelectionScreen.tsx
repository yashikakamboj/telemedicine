import { useEffect, useMemo, useState } from "react";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import NavigationButtons from "@/components/live/common/NavigationButtons";
import type { LiveCatalogPackage, LiveCatalogUpsellItem, LiveScreen } from "@/lib/live-types";

interface PlanSelectionScreenProps {
  screen: LiveScreen;
  packages: LiveCatalogPackage[];
  upsellItems: LiveCatalogUpsellItem[];
  answers: Record<string, unknown>;
  progress: number;
  sectionLabel: string;
  showBack: boolean;
  onBack: () => void;
  loading?: boolean;
  onSubmit: (payload: Record<string, unknown>) => void;
}

function formatPrice(cents?: number): string {
  const value = Number(cents || 0);
  return `$${(value / 100).toFixed(2)}`;
}

export default function PlanSelectionScreen({
  screen,
  packages,
  upsellItems,
  answers,
  progress,
  sectionLabel,
  showBack,
  onBack,
  loading,
  onSubmit
}: PlanSelectionScreenProps) {
  const [selectedPackageId, setSelectedPackageId] = useState<string>(
    String((answers.selected_package_id as string) || (answers.package_id as string) || (answers.selected_plan_id as string) || "")
  );

  const [selectedUpsellIds, setSelectedUpsellIds] = useState<string[]>(
    Array.isArray(answers.selected_upsell_item_ids) ? (answers.selected_upsell_item_ids as string[]) : []
  );

  useEffect(() => {
    setSelectedPackageId(
      String((answers.selected_package_id as string) || (answers.package_id as string) || (answers.selected_plan_id as string) || "")
    );

    setSelectedUpsellIds(Array.isArray(answers.selected_upsell_item_ids) ? (answers.selected_upsell_item_ids as string[]) : []);
  }, [answers]);

  const availablePackages = useMemo(
    () => packages.filter((pkg) => pkg.available_in_state !== false),
    [packages]
  );

  const visibleUpsells = useMemo(() => {
    if (!selectedPackageId) return [];

    return upsellItems.filter((item) => item.package_id === selectedPackageId);
  }, [upsellItems, selectedPackageId]);

  const isComplete = availablePackages.length === 0 || selectedPackageId.length > 0;

  return (
    <ScreenLayout
      title={screen.title || "Select Your Plan"}
      helpText={screen.help_text || "Choose a package to continue."}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      <div className="space-y-3">
        {availablePackages.length > 0 ? (
          availablePackages.map((pkg) => {
            const isSelected = pkg.id === selectedPackageId;
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => {
                  setSelectedPackageId(pkg.id);
                  setSelectedUpsellIds([]);
                }}
                className={`w-full rounded-2xl border-2 p-4 text-left transition-all ${
                  isSelected
                    ? "border-[var(--live-accent)]/40 bg-[var(--live-surface-muted)] shadow-[0_10px_26px_rgba(15,23,42,0.12)]"
                    : "border-[var(--live-border)] bg-[var(--live-surface)] hover:border-[var(--live-accent)]/35 hover:shadow-[0_8px_18px_rgba(15,23,42,0.08)]"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-lg text-[#0F172A]">{pkg.name}</p>
                    <p className="text-sm text-neutral-600 mt-1">{pkg.service_type || "Program"}</p>
                    {pkg.pharmacy ? <p className="text-xs text-neutral-500 mt-1">Pharmacy: {pkg.pharmacy.name}</p> : null}
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-neutral-600">Starting at</p>
                    <p className="text-lg text-[#0F172A]">{formatPrice(pkg.base_price_cents)}</p>
                  </div>
                </div>

                {pkg.items?.length ? (
                  <div className="mt-3 text-sm text-neutral-700">
                    {pkg.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 py-1">
                        <span>
                          {item.title}
                          {item.is_primary ? " (Primary)" : ""}
                        </span>
                        <span>{formatPrice(item.unit_price_cents)}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </button>
            );
          })
        ) : (
          <div className="live-surface p-4 text-sm live-muted">
            No packages are assigned to this form yet.
          </div>
        )}
      </div>

      {visibleUpsells.length > 0 ? (
        <div className="mt-6 live-surface p-4">
          <h3 className="text-base text-[#0F172A]">Recommended Add-ons</h3>
          <p className="text-sm live-muted mt-1">Select optional upsell products.</p>

          <div className="mt-3 space-y-2">
            {visibleUpsells.map((item) => {
              const checked = selectedUpsellIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${
                    checked
                      ? "border-[var(--live-accent)]/40 bg-[var(--live-surface-muted)]"
                      : "border-[var(--live-border)] bg-white hover:border-[var(--live-accent)]/25"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) => {
                      const isChecked = event.target.checked;
                      setSelectedUpsellIds((previous) => {
                        if (isChecked) return [ ...previous, item.id ];
                        return previous.filter((id) => id !== item.id);
                      });
                    }}
                  />
                  <span className="flex-1">
                    <span className="block text-sm text-[#0F172A]">{item.title}</span>
                    <span className="block text-xs text-neutral-600 mt-1">{formatPrice(item.unit_price_cents)}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ) : null}

      <NavigationButtons
        onNext={() => {
          onSubmit({
            selected_package_id: selectedPackageId || null,
            package_id: selectedPackageId || null,
            selected_plan_id: selectedPackageId || null,
            selected_upsell_item_ids: selectedUpsellIds
          });
        }}
        isNextDisabled={!isComplete}
        isNextLoading={loading}
        showBack={showBack}
        onBack={onBack}
      />
    </ScreenLayout>
  );
}
