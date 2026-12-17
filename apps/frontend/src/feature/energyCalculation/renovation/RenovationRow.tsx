import { Badge } from '@/components/ui/badge';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

// Pass the form's shared column widths through each table and row group.
export const renovationSubgrid =
  'sm:col-span-full sm:grid sm:grid-cols-subgrid';
export const renovationCellLayout =
  'px-4 sm:col-[2/-1] sm:grid sm:grid-cols-subgrid sm:items-center sm:gap-y-1';

const euro = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
});

export function formatRenovationCost(cost?: number) {
  return cost == null ? '—' : euro.format(cost);
}

export type RenovationRowProps = {
  selectionCell: ReactNode;
  label: string;
  cost?: number;
  energyDelta: number;
  savings: number;
  recommended?: boolean;
  info?: ReactNode;
};

function formatSavings(savings: number) {
  return savings.toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: 'always',
  });
}

function formatEnergy(energyDelta: number) {
  return energyDelta.toLocaleString('de-DE', {
    maximumFractionDigits: 0,
    signDisplay: 'always',
  });
}

function deltaColorClass(delta: number) {
  return delta < 0
    ? 'text-green-600'
    : delta > 0
      ? 'text-red-600'
      : 'text-muted-foreground';
}

export function RenovationRow({
  selectionCell,
  label,
  cost,
  energyDelta,
  savings,
  recommended,
  info,
}: RenovationRowProps) {
  const { t } = useTranslation('energyCalculation');
  const { t: tCommon } = useTranslation('common');

  return (
    <tr
      className={`${renovationSubgrid} items-center border-t border-neutral-200 text-base`}
    >
      <td className="w-8 px-4 py-4 align-middle sm:w-auto sm:pr-0">
        {selectionCell}
      </td>
      <td className={`${renovationCellLayout} py-4`}>
        <div className="flex flex-col gap-1 sm:contents">
          <span className="flex flex-col items-start gap-1 sm:col-span-full sm:flex-row sm:flex-wrap sm:items-center sm:gap-2 lg:col-span-1">
            <span className="leading-snug">
              {label}
              {info && (
                <>
                  {'\u00a0'}
                  <span className="inline-flex align-middle">{info}</span>
                </>
              )}
            </span>
            {recommended && (
              <Badge className="border-green-600 bg-green-600/10 text-green-600">
                {t('renovation.recommended')}
              </Badge>
            )}
          </span>
          <span className="whitespace-nowrap text-black sm:col-start-2 sm:text-right">
            {formatRenovationCost(cost)}
          </span>
          <span
            className={`whitespace-nowrap sm:pl-1 sm:text-right ${deltaColorClass(energyDelta)}`}
          >
            {formatEnergy(energyDelta)} {tCommon('units.kilowattHoursPerYear')}
          </span>
          <span
            className={`whitespace-nowrap sm:pl-1 sm:text-right ${deltaColorClass(savings)}`}
          >
            {formatSavings(savings)} {tCommon('units.eurosPerYear')}
          </span>
        </div>
      </td>
    </tr>
  );
}
