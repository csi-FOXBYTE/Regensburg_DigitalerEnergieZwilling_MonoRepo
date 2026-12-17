import { Checkbox } from '@/components/ui/checkbox';
import {
  applyRenovation,
  calculate,
  type DETConfig,
  type DETInput,
  type Renovation,
} from '@csi-foxbyte/regensburg_digitalerenergiezwilling_energycalculationcore';
import {
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InfoTooltipButton } from '../InfoButton';
import { RenovationRow, renovationSubgrid } from './RenovationRow';
import { RenovationTableHead } from './RenovationTableHead';
import { useRenovationColumns } from './renovationColumns';

export type RenovationMultiSelectTableProps = {
  renovations: Renovation[];
  costsById: Record<string, number>;
  selectedCost: number;
  value: Renovation[];
  onSelectionChange: (selected: Renovation[]) => void;
  baseInput: DETInput;
  config: DETConfig;
};

export function RenovationMultiSelectTable({
  renovations,
  costsById,
  selectedCost,
  value,
  onSelectionChange,
  baseInput,
  config,
}: RenovationMultiSelectTableProps) {
  const { t } = useTranslation('energyCalculation');
  const rowSelection = useMemo<RowSelectionState>(
    () => Object.fromEntries(value.map((r) => [r.id, true])),
    [value],
  );

  const baseResult = useMemo(
    () => calculate(config, baseInput),
    [config, baseInput],
  );
  const baseCost = baseResult.yearlyCost;
  const baseEnergy = baseResult.annualTotalEnergyDemand;

  const savingsMap = useMemo(
    () =>
      Object.fromEntries(
        renovations.map((r) => [
          r.id,
          calculate(config, applyRenovation(baseInput, r)).yearlyCost -
            baseCost,
        ]),
      ),
    [config, baseInput, renovations, baseCost],
  );

  const energyMap = useMemo(
    () =>
      Object.fromEntries(
        renovations.map((r) => [
          r.id,
          calculate(config, applyRenovation(baseInput, r))
            .annualTotalEnergyDemand - baseEnergy,
        ]),
      ),
    [config, baseInput, renovations, baseEnergy],
  );

  const columns = useRenovationColumns(energyMap, savingsMap, costsById);
  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useReactTable({
    data: renovations,
    columns,
    state: { rowSelection, sorting },
    onRowSelectionChange: (updater) => {
      const next =
        typeof updater === 'function' ? updater(rowSelection) : updater;
      onSelectionChange(renovations.filter((r) => next[r.id]));
    },
    onSortingChange: setSorting,
    // Erster Klick sortiert immer aufsteigend - TanStack wuerde bei
    // numerischen Spalten sonst mit absteigend anfangen.
    sortDescFirst: false,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (row) => row.id,
  });

  const selectedSavings = useMemo(() => {
    if (value.length === 0) return 0;
    return (
      calculate(config, applyRenovation(baseInput, value)).yearlyCost - baseCost
    );
  }, [config, baseInput, value, baseCost]);

  const selectedEnergy = useMemo(() => {
    if (value.length === 0) return 0;
    return (
      calculate(config, applyRenovation(baseInput, value))
        .annualTotalEnergyDemand - baseEnergy
    );
  }, [config, baseInput, value, baseEnergy]);

  return (
    <div className="w-full overflow-x-auto sm:contents">
      <table
        className={`${renovationSubgrid} w-full border-collapse border border-neutral-200 text-sm`}
      >
        <RenovationTableHead table={table} />
        <tbody className={renovationSubgrid}>
          {table.getRowModel().rows.map((row) => {
            const tooltipText = (t as (key: string, opts: object) => string)(
              `renovation.tooltips.${row.id}`,
              { defaultValue: '' },
            );
            return (
              <RenovationRow
                key={row.id}
                selectionCell={
                  <Checkbox
                    checked={row.getIsSelected()}
                    onCheckedChange={() => row.toggleSelected()}
                    aria-label={row.original.label}
                    className="border-neutral-550 size-5 border-2"
                  />
                }
                label={row.original.label}
                cost={costsById[row.id]}
                energyDelta={energyMap[row.id] ?? 0}
                savings={savingsMap[row.id] ?? 0}
                recommended={row.original.recommended}
                info={
                  tooltipText ? (
                    <InfoTooltipButton content={tooltipText} />
                  ) : undefined
                }
              />
            );
          })}
        </tbody>
        {renovations.length > 1 && (
          <tfoot className={`${renovationSubgrid} bg-neutral-150 font-medium`}>
            <RenovationRow
              selectionCell={null}
              label={t('renovation.table.total')}
              cost={selectedCost}
              energyDelta={selectedEnergy}
              savings={selectedSavings}
            />
          </tfoot>
        )}
      </table>
    </div>
  );
}
