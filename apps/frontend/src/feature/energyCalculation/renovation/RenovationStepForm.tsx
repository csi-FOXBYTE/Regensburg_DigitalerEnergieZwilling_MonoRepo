import { Typography } from '@/components/ui/typography';
import { $config } from '@/lib/state/calculation-config';
import {
  $baseInputForCost,
  $heatingPatchedInputForCost,
  $heatingRenovations,
  $heatingSurfaceRenovations,
  $insulationPatchedInputForCost,
  $insulationRenovations,
} from '@/lib/state/computed/renovation-options';
import {
  $selectedHeatingRenovations,
  $selectedHeatingSurfaceRenovations,
  $selectedInsulationRenovations,
} from '@/lib/state/inputs/renovation';
import { calculateRenovationCosts } from '@csi-foxbyte/regensburg_digitalerenergiezwilling_energycalculationcore';
import { useStore } from '@nanostores/react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { RenovationMultiSelectTable } from './RenovationMultiSelectTable';
import { RenovationRecommendedToggle } from './RenovationRecommendedToggle';
import { formatRenovationCost, renovationSubgrid } from './RenovationRow';
import { RenovationSingleSelectTable } from './RenovationSingleSelectTable';

const costSummaryRow = `${renovationSubgrid} flex justify-between px-4 sm:max-md:pl-0 md:col-[2/-1]`;

export default function RenovationStepForm() {
  const { t } = useTranslation('energyCalculation');
  const config = useStore($config);

  const baseInput = useStore($baseInputForCost);
  const insulationPatchedInput = useStore($insulationPatchedInputForCost);
  const heatingPatchedInput = useStore($heatingPatchedInputForCost);

  const insulationRenovations = useStore($insulationRenovations);
  const heatingSurfaceRenovations = useStore($heatingSurfaceRenovations);
  const heatingRenovations = useStore($heatingRenovations);

  const selectedInsulation = useStore($selectedInsulationRenovations);
  const selectedHeatingSurface = useStore($selectedHeatingSurfaceRenovations);
  const selectedHeating = useStore($selectedHeatingRenovations);
  const costs = useMemo(
    () => calculateRenovationCosts(config, baseInput, selectedInsulation),
    [config, baseInput, selectedInsulation],
  );

  return (
    <div className="flex flex-col gap-y-4 sm:grid sm:grid-cols-[max-content_minmax(0,1fr)_repeat(3,max-content)] sm:gap-x-3">
      <Typography as="h2" variant="h3" className="mb-2 sm:col-span-full">
        {t('renovation.subtitle')}
      </Typography>
      <div className={renovationSubgrid}>
        {/* Der Schalter gilt global fuer alle drei Tabellen, sitzt aber in der
            Ueberschriftenzeile der ersten. */}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:col-span-full">
          <Typography as="h3" variant="h4">
            {t('renovation.insulation.title')}
          </Typography>
          <RenovationRecommendedToggle />
        </div>
        <RenovationMultiSelectTable
          renovations={insulationRenovations}
          costsById={costs.byId}
          selectedCost={costs.totalRenovationCost - costs.constructionSetupCost}
          value={selectedInsulation}
          onSelectionChange={(v) => $selectedInsulationRenovations.set(v)}
          baseInput={baseInput}
          config={config}
        />
      </div>
      {heatingRenovations.length > 0 && (
        <div className={renovationSubgrid}>
          <Typography as="h3" variant="h4" className="mb-2 sm:col-span-full">
            {t('renovation.heating.title')}
          </Typography>
          <RenovationSingleSelectTable
            renovations={heatingRenovations}
            value={selectedHeating}
            onSelectionChange={(v) => $selectedHeatingRenovations.set(v)}
            baseInput={insulationPatchedInput}
            config={config}
            noMeasureTooltip={t('renovation.tooltips.noMeasureHeating')}
          />
        </div>
      )}
      {heatingSurfaceRenovations.length > 0 && (
        <div className={renovationSubgrid}>
          <Typography as="h3" variant="h4" className="mb-2 sm:col-span-full">
            {t('renovation.heatingSurface.title')}
          </Typography>
          <RenovationSingleSelectTable
            renovations={heatingSurfaceRenovations}
            value={selectedHeatingSurface}
            onSelectionChange={(v) => $selectedHeatingSurfaceRenovations.set(v)}
            baseInput={heatingPatchedInput}
            config={config}
            noMeasureTooltip={t('renovation.tooltips.noMeasureHeating')}
          />
        </div>
      )}
      <div aria-live="polite" className={renovationSubgrid}>
        <dl className={`${renovationSubgrid} space-y-2 text-black`}>
          <div className={costSummaryRow}>
            <dt className="sm:max-md:col-span-2">
              + {t('renovation.table.setupCost')}
            </dt>
            <dd className="text-right">
              {formatRenovationCost(costs.constructionSetupCost)}
            </dd>
          </div>
          <div className={`${costSummaryRow} font-bold`}>
            <dt className="sm:max-md:col-span-2">
              {t('renovation.table.totalCost')}
            </dt>
            <dd className="text-right">
              {formatRenovationCost(costs.totalRenovationCost)}
            </dd>
          </div>
        </dl>
        {(selectedHeating.length > 0 || selectedHeatingSurface.length > 0) && (
          <p className="mt-2 text-sm sm:col-span-full">
            {t('renovation.table.heatingCostsComingSoon')}
          </p>
        )}
      </div>
    </div>
  );
}
