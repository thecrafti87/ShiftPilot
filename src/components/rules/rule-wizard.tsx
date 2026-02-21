"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, Loader2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { RulePriority, RuleScope, RuleCondition, RuleAction } from "@/types";
import {
  WEEKDAYS,
  type RuleTemplate,
} from "./rule-templates";
import { StepCategory } from "./wizard-steps/step-category";
import { StepTemplate } from "./wizard-steps/step-template";
import { StepConfigure } from "./wizard-steps/step-configure";
import { StepSummary } from "./wizard-steps/step-summary";
import { RuleDialog } from "./rule-dialog";

interface Employee {
  id: string;
  name: string;
}

interface RuleWizardProps {
  children: React.ReactNode;
  employees: Employee[];
}

type WizardStep = "category" | "template" | "configure" | "summary";

const STEPS: WizardStep[] = ["category", "template", "configure", "summary"];

export function RuleWizard({ children, employees }: RuleWizardProps) {
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showCustomDialog, setShowCustomDialog] = useState(false);

  // Wizard state
  const [currentStep, setCurrentStep] = useState<WizardStep>("category");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<RuleTemplate | null>(null);
  const [value, setValue] = useState<number>(5);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [scope, setScope] = useState<RuleScope>("GLOBAL");
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [priority, setPriority] = useState<RulePriority>("HARD");

  const currentStepIndex = STEPS.indexOf(currentStep);
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === STEPS.length - 1;

  const resetWizard = () => {
    setCurrentStep("category");
    setSelectedCategoryId(null);
    setSelectedTemplate(null);
    setValue(5);
    setSelectedDay(null);
    setScope("GLOBAL");
    setEmployeeId(null);
    setPriority("HARD");
  };

  const handleCategorySelect = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
  };

  const handleCustomSelect = () => {
    setOpen(false);
    setShowCustomDialog(true);
    resetWizard();
  };

  const handleTemplateSelect = (template: RuleTemplate) => {
    setSelectedTemplate(template);
    setValue(template.defaultValue || 5);
    if (template.isPreset && template.id === "block_weekend") {
      setSelectedDay(null);
    }
  };

  const canProceed = (): boolean => {
    switch (currentStep) {
      case "category":
        return selectedCategoryId !== null;
      case "template":
        return selectedTemplate !== null;
      case "configure":
        if (selectedTemplate?.selectDay && selectedDay === null) {
          return false;
        }
        if (scope === "INDIVIDUAL" && !employeeId) {
          return false;
        }
        return true;
      case "summary":
        return true;
      default:
        return false;
    }
  };

  const handleNext = () => {
    if (!canProceed()) return;

    const nextIndex = currentStepIndex + 1;
    if (nextIndex < STEPS.length) {
      setCurrentStep(STEPS[nextIndex]);
    }
  };

  const handleBack = () => {
    const prevIndex = currentStepIndex - 1;
    if (prevIndex >= 0) {
      setCurrentStep(STEPS[prevIndex]);
    }
  };

  const buildRuleData = () => {
    if (!selectedTemplate) return null;

    const conditions: RuleCondition[] = [];
    const actions: RuleAction[] = [];

    // Build conditions based on template
    if (selectedTemplate.conditions) {
      // Preset conditions (e.g., block_weekend)
      selectedTemplate.conditions.forEach((cond) => {
        conditions.push({
          type: cond.type,
          operator: cond.operator,
          value: cond.value !== undefined ? cond.value : value,
        });
      });
    } else if (selectedTemplate.condition) {
      // Single condition template
      const condValue = selectedTemplate.selectDay ? selectedDay : value;
      conditions.push({
        type: selectedTemplate.condition.type,
        operator: selectedTemplate.condition.operator,
        value: condValue !== null ? condValue : value,
      });
    }

    // Build action
    actions.push({
      type: selectedTemplate.action.type,
      value: selectedTemplate.action.value,
      message: selectedTemplate.action.message,
    });

    // Generate rule name
    const dayLabel =
      selectedDay !== null
        ? WEEKDAYS.find((d) => d.value === selectedDay)?.label
        : undefined;

    let ruleName = selectedTemplate.sentence;
    if (selectedTemplate.defaultValue !== undefined) {
      ruleName = ruleName.replace("{value}", String(value));
    }
    if (dayLabel) {
      ruleName = ruleName.replace("{day}", dayLabel);
    }

    return {
      name: ruleName,
      scope,
      priority,
      employeeId: scope === "INDIVIDUAL" ? employeeId : null,
      conditions,
      actions,
      isActive: true,
    };
  };

  const handleSubmit = async () => {
    const ruleData = buildRuleData();
    if (!ruleData) {
      toast.error("Regel konnte nicht erstellt werden");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ruleData),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Fehler beim Erstellen der Regel");
      }

      toast.success("Regel erfolgreich erstellt");
      setOpen(false);
      resetWizard();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ein Fehler ist aufgetreten");
    } finally {
      setLoading(false);
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case "category":
        return (
          <StepCategory
            selectedCategory={selectedCategoryId}
            onSelectCategory={handleCategorySelect}
            onSelectCustom={handleCustomSelect}
          />
        );
      case "template":
        return selectedCategoryId ? (
          <StepTemplate
            categoryId={selectedCategoryId}
            selectedTemplateId={selectedTemplate?.id || null}
            onSelectTemplate={handleTemplateSelect}
          />
        ) : null;
      case "configure":
        return selectedTemplate ? (
          <StepConfigure
            template={selectedTemplate}
            value={value}
            onValueChange={setValue}
            selectedDay={selectedDay}
            onDayChange={setSelectedDay}
            scope={scope}
            onScopeChange={setScope}
            employeeId={employeeId}
            onEmployeeChange={setEmployeeId}
            priority={priority}
            onPriorityChange={setPriority}
            employees={employees}
          />
        ) : null;
      case "summary":
        return selectedTemplate ? (
          <StepSummary
            template={selectedTemplate}
            value={value}
            selectedDay={selectedDay}
            scope={scope}
            employeeId={employeeId}
            priority={priority}
            employees={employees}
          />
        ) : null;
      default:
        return null;
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(isOpen) => {
          setOpen(isOpen);
          if (!isOpen) resetWizard();
        }}
      >
        <DialogTrigger asChild>{children}</DialogTrigger>
        <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <Wand2 className="h-5 w-5 text-primary" />
              <DialogTitle>Regelassistent</DialogTitle>
            </div>
            <DialogDescription className="flex items-center justify-between">
              <span>Erstellen Sie eine neue Regel in wenigen Schritten</span>
              <span className="text-xs font-medium">
                Schritt {currentStepIndex + 1}/{STEPS.length}
              </span>
            </DialogDescription>
          </DialogHeader>

          {/* Progress indicator */}
          <div className="flex gap-1 mb-2">
            {STEPS.map((step, index) => (
              <div
                key={step}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  index <= currentStepIndex ? "bg-primary" : "bg-muted"
                }`}
              />
            ))}
          </div>

          <div className="py-4 min-h-[350px]">{renderStep()}</div>

          <DialogFooter className="flex gap-2 sm:justify-between">
            <div>
              {!isFirstStep && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBack}
                  disabled={loading}
                >
                  <ChevronLeft className="mr-1 h-4 w-4" />
                  Zurück
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={loading}
              >
                Abbrechen
              </Button>
              {isLastStep ? (
                <Button
                  type="button"
                  onClick={handleSubmit}
                  disabled={loading || !canProceed()}
                >
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Erstellen
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleNext}
                  disabled={!canProceed()}
                >
                  Weiter
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Custom Rule Dialog (for advanced users) */}
      {showCustomDialog && (
        <RuleDialog employees={employees}>
          <span
            ref={(el) => {
              if (el && showCustomDialog) {
                el.click();
                setShowCustomDialog(false);
              }
            }}
          />
        </RuleDialog>
      )}
    </>
  );
}
