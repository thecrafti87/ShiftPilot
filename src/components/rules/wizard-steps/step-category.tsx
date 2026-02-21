"use client";

import { Shield, Calendar, Users, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { RULE_CATEGORIES } from "../rule-templates";

const iconMap: Record<string, React.ReactNode> = {
  Shield: <Shield className="h-5 w-5" />,
  Calendar: <Calendar className="h-5 w-5" />,
  Users: <Users className="h-5 w-5" />,
};

interface StepCategoryProps {
  selectedCategory: string | null;
  onSelectCategory: (categoryId: string) => void;
  onSelectCustom: () => void;
}

export function StepCategory({
  selectedCategory,
  onSelectCategory,
  onSelectCustom,
}: StepCategoryProps) {
  return (
    <div className="space-y-4">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold">Was möchten Sie regeln?</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Wählen Sie eine Kategorie für Ihre neue Regel
        </p>
      </div>

      <div className="space-y-3">
        {RULE_CATEGORIES.map((category) => (
          <button
            key={category.id}
            type="button"
            onClick={() => onSelectCategory(category.id)}
            className={cn(
              "w-full flex items-start gap-4 p-4 rounded-lg border-2 text-left transition-all",
              "hover:bg-accent hover:border-primary/50",
              selectedCategory === category.id
                ? "border-primary bg-primary/5"
                : "border-border"
            )}
          >
            <div
              className={cn(
                "rounded-lg p-2",
                selectedCategory === category.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted"
              )}
            >
              {iconMap[category.icon]}
            </div>
            <div className="flex-1">
              <div className="font-medium">{category.name}</div>
              <div className="text-sm text-muted-foreground">
                {category.description}
              </div>
            </div>
          </button>
        ))}

        <button
          type="button"
          onClick={onSelectCustom}
          className={cn(
            "w-full flex items-start gap-4 p-4 rounded-lg border-2 text-left transition-all",
            "hover:bg-accent hover:border-primary/50 border-dashed",
            "border-border"
          )}
        >
          <div className="rounded-lg p-2 bg-muted">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <div className="font-medium">Eigene Regel erstellen</div>
            <div className="text-sm text-muted-foreground">
              Für fortgeschrittene Anwendungsfälle
            </div>
          </div>
        </button>
      </div>
    </div>
  );
}
