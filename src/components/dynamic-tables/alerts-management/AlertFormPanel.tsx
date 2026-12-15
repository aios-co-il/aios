import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  type AlertFormData,
  COMPARISON_TYPES,
  METRICS,
  OPERATORS,
} from "./alertOptions";
import { OptionSelect } from "./OptionSelect";

interface AlertFormPanelProps {
  formData: AlertFormData;
  onChange: (formData: AlertFormData) => void;
  isEditing: boolean;
  isSaving: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}

/** The add / edit form of one alert. */
export function AlertFormPanel({
  formData,
  onChange,
  isEditing,
  isSaving,
  onSubmit,
  onCancel,
}: AlertFormPanelProps) {
  /** Sets one field of the form. */
  function set<K extends keyof AlertFormData>(key: K, value: AlertFormData[K]) {
    onChange({ ...formData, [key]: value });
  }

  return (
    <div className="border rounded-lg p-4 space-y-4 bg-muted/50">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">
          {isEditing ? "עריכת התראה" : "הוספת התראה חדשה"}
        </h3>
        <Button variant="ghost" size="icon" onClick={onCancel}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid gap-4">
        <div>
          <Label>שם ההתראה</Label>
          <Input
            value={formData.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="לדוגמה: עליה בעלות לליד"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <OptionSelect
            label="מדד"
            value={formData.metric}
            options={METRICS}
            onChange={(v) => set("metric", v)}
          />
          <OptionSelect
            label="סוג השוואה"
            value={formData.comparison_type}
            options={COMPARISON_TYPES}
            onChange={(v) => set("comparison_type", v)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <OptionSelect
            label="תנאי"
            value={formData.operator}
            options={OPERATORS}
            onChange={(v) => set("operator", v)}
          />
          <div>
            <Label>
              סף {formData.is_percentage ? "(אחוזים)" : "(ערך מוחלט)"}
            </Label>
            <div className="flex gap-2">
              <Input
                type="number"
                value={formData.threshold}
                onChange={(e) =>
                  set("threshold", parseFloat(e.target.value) || 0)
                }
                className="flex-1"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => set("is_percentage", !formData.is_percentage)}
              >
                {formData.is_percentage ? "%" : "₪"}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel}>
          ביטול
        </Button>
        <Button onClick={onSubmit} disabled={isSaving}>
          {isEditing ? "עדכון" : "הוספה"}
        </Button>
      </div>
    </div>
  );
}
