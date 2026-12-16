import {
  DETCostsConfigSchema,
  type DETCostsConfig,
} from "@csi-foxbyte/regensburg_digitalerenergiezwilling_energycalculationcore";
import { Alert, Box, Button, TextField, Typography } from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { config, updateConfig } from "../../../hooks/store";
import {
  parseRenovationCosts,
  RENOVATION_COST_FIELDS,
} from "../../../lib/renovationCosts";
import { CollapsibleSection } from "../CollapsibleSection";

const fieldGrid = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
  gap: 2,
};

const factorFormat = new Intl.NumberFormat("de-DE", {
  maximumSignificantDigits: 6,
});

type NumericKey = Exclude<keyof DETCostsConfig, "source" | "date">;

export default function CostsSection({
  configStore,
  expandedSections,
  toggleSection,
}: {
  configStore: ReturnType<typeof config.get>;
  expandedSections: Record<string, boolean>;
  toggleSection: (section: string) => void;
}) {
  const [numberDraft, setNumberDraft] = useState<{
    key: NumericKey;
    text: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    severity: "success" | "error";
    message: string;
  } | null>(null);
  const readSequence = useRef(0);
  useEffect(() => {
    return () => {
      readSequence.current += 1;
    };
  }, []);

  async function importFile(file: File) {
    const sequence = ++readSequence.current;
    let text: string;
    try {
      text = await file.text();
    } catch {
      if (sequence === readSequence.current) {
        setFeedback({
          severity: "error",
          message:
            "Die Datei konnte nicht gelesen werden. Bitte versuchen Sie es erneut.",
        });
      }
      return;
    }
    // A version switch unmounts this section; older reads must not edit the new draft.
    if (sequence !== readSequence.current) return;
    try {
      const costs = parseRenovationCosts(text);
      updateConfig((draft) => {
        draft.costs = costs;
      });
      setNumberDraft(null);
      setFeedback({
        severity: "success",
        message:
          "Die Kosten wurden in den Entwurf importiert. Bitte prüfen und anschließend speichern.",
      });
    } catch (error) {
      setFeedback({
        severity: "error",
        message:
          error instanceof Error
            ? error.message
            : "Die Kosten konnten nicht importiert werden.",
      });
    }
  }

  const costs = configStore.costs;
  const sourceValid = DETCostsConfigSchema.shape.source.safeParse(
    costs.source,
  ).success;
  const dateValid = DETCostsConfigSchema.shape.date.safeParse(
    costs.date,
  ).success;
  const { baseConstructionPriceIndex, currentConstructionPriceIndex } = costs;
  const factor = currentConstructionPriceIndex / baseConstructionPriceIndex;
  const factorValid =
    baseConstructionPriceIndex > 0 && Number.isFinite(factor) && factor > 0;

  function renderNumberField(key: NumericKey, label: string) {
    const value = costs[key];
    const valid = Number.isFinite(value) && value > 0;
    let displayValue: string | number = Number.isFinite(value) ? value : "";
    if (numberDraft?.key === key) displayValue = numberDraft.text;
    return (
      <TextField
        key={key}
        type="number"
        size="medium"
        label={label}
        value={displayValue}
        slotProps={{ htmlInput: { step: "any" } }}
        error={!valid}
        helperText={
          !valid
            ? "Bitte eine endliche Zahl größer als null eingeben."
            : undefined
        }
        onChange={(event) => {
          const text = event.target.value;
          setNumberDraft({ key, text });
          updateConfig((draft) => {
            draft.costs[key] = text.trim() === "" ? NaN : Number(text);
          });
        }}
        onBlur={() => setNumberDraft(null)}
        fullWidth
      />
    );
  }

  return (
    <CollapsibleSection
      sectionKey="costs"
      title="Sanierungskosten"
      expandedSections={expandedSections}
      toggleSection={toggleSection}
    >
      <Box sx={{ p: 3 }}>
        <Typography variant="body2" color="text.secondary" mb={2}>
          Ein Import ersetzt die Nettopreise, die Quelle und den Datenstand und
          setzt beide Baupreisindizes auf den Index der Datei.
        </Typography>
        <Button component="label" variant="outlined" sx={{ mb: 2 }}>
          Kosten aus JSON importieren
          <input
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void importFile(file);
            }}
          />
        </Button>
        {feedback && (
          <Alert severity={feedback.severity} sx={{ mb: 2 }}>
            {feedback.message}
          </Alert>
        )}
        <Typography component="h4" variant="body1" fontWeight="bold" mb={2}>
          Quelle und Datenstand
        </Typography>
        <Box sx={fieldGrid}>
          <TextField
            size="medium"
            label="Quelle"
            value={costs.source}
            error={!sourceValid}
            helperText={
              !sourceValid ? "Bitte eine Quelle eingeben." : undefined
            }
            onChange={(event) =>
              updateConfig((draft) => {
                draft.costs.source = event.target.value;
              })
            }
            fullWidth
          />
          <TextField
            size="medium"
            type="date"
            label="Datenstand"
            value={costs.date}
            slotProps={{ inputLabel: { shrink: true } }}
            error={!dateValid}
            helperText={
              !dateValid ? "Bitte ein gültiges Datum eingeben." : undefined
            }
            onChange={(event) =>
              updateConfig((draft) => {
                draft.costs.date = event.target.value;
              })
            }
            fullWidth
          />
        </Box>
        <Typography
          component="h4"
          variant="body1"
          fontWeight="bold"
          mt={3}
          mb={2}
        >
          Nettopreise je Einheit
        </Typography>
        <Box sx={fieldGrid}>
          {RENOVATION_COST_FIELDS.map(({ key, label, unit }) =>
            renderNumberField(key, `${label} (${unit})`),
          )}
        </Box>
        <Typography
          component="h4"
          variant="body1"
          fontWeight="bold"
          mt={3}
          mb={2}
        >
          Baupreisindizes
        </Typography>
        <Box sx={fieldGrid}>
          {renderNumberField(
            "baseConstructionPriceIndex",
            "Baupreisindex des Datensatzes",
          )}
          {renderNumberField(
            "currentConstructionPriceIndex",
            "Aktueller Baupreisindex",
          )}
        </Box>
        <Box sx={{ mt: 2, p: 2, bgcolor: "action.hover", borderRadius: 1 }}>
          <Typography variant="body1" fontWeight="bold">
            Anpassungsfaktor{" "}
            <output>{factorValid ? factorFormat.format(factor) : "—"}</output>
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Aktueller Baupreisindex ÷ Baupreisindex des Datensatzes
          </Typography>
        </Box>
      </Box>
    </CollapsibleSection>
  );
}
