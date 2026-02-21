"use client";

import { cn } from "@/lib/utils";
import { getCategoryById, formatSentence, type RuleTemplate } from "../rule-templates";

interface StepTemplateProps {
  categoryId: string;
  selectedTemplateId: string | null;
  onSelectTemplate: (template: RuleTemplate) => void;
}

export function StepTemplate({
  categoryId,
  selectedTemplateId,
  onSelectTemplate,
}: StepTemplateProps) {
  const category = getCategoryById(categoryId);

  if (!category) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Kategorie nicht gefunden
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold">{category.name}</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Wählen Sie eine Vorlage
        </p>
      </div>

      <div className="space-y-3">
        {category.templates.map((template) => {
          const displaySentence = formatSentence(
            template.sentence,
            template.defaultValue,
            template.selectDay ? "[Tag]" : undefined
          );

          return (
            <button
              key={template.id}
              type="button"
              onClick={() => onSelectTemplate(template)}
              className={cn(
                "w-full flex flex-col gap-1 p-4 rounded-lg border-2 text-left transition-all",
                "hover:bg-accent hover:border-primary/50",
                selectedTemplateId === template.id
                  ? "border-primary bg-primary/5"
                  : "border-border"
              )}
            >
              <div className="font-medium">
                &quot;{displaySentence}&quot;
              </div>
              <div className="text-sm text-muted-foreground">
                {template.description}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
