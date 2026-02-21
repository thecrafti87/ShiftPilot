import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Circle, Users, Clock, FileText, Calendar, ArrowRight, Rocket } from "lucide-react";

interface GettingStartedGuideProps {
  hasEmployees: boolean;
  hasShiftTypes: boolean;
  hasRules: boolean;
}

interface Step {
  title: string;
  description: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  completed: boolean;
  buttonText: string;
}

export function GettingStartedGuide({
  hasEmployees,
  hasShiftTypes,
  hasRules,
}: GettingStartedGuideProps) {
  const steps: Step[] = [
    {
      title: "1. Schichttypen anlegen",
      description: "Definieren Sie die verschiedenen Schichtarten (z.B. Frühschicht, Spätschicht, Nachtschicht) mit Start- und Endzeiten.",
      href: "/shifts",
      icon: Clock,
      completed: hasShiftTypes,
      buttonText: hasShiftTypes ? "Schichttypen verwalten" : "Schichttypen anlegen",
    },
    {
      title: "2. Mitarbeiter hinzufügen",
      description: "Fügen Sie Ihre Mitarbeiter mit Kontaktdaten, Beschäftigungsart und wöchentlichen Arbeitsstunden hinzu.",
      href: "/employees/new",
      icon: Users,
      completed: hasEmployees,
      buttonText: hasEmployees ? "Mitarbeiter verwalten" : "Mitarbeiter hinzufügen",
    },
    {
      title: "3. Regeln definieren (optional)",
      description: "Legen Sie Planungsregeln fest, z.B. maximale Arbeitstage am Stück oder Mindestruhezeiten zwischen Schichten.",
      href: "/rules",
      icon: FileText,
      completed: hasRules,
      buttonText: hasRules ? "Regeln verwalten" : "Regeln erstellen",
    },
    {
      title: "4. Dienstplan generieren",
      description: "Gehen Sie zum Kalender und generieren Sie Ihren ersten automatischen Dienstplan.",
      href: "/calendar",
      icon: Calendar,
      completed: false,
      buttonText: "Zum Kalender",
    },
  ];

  const completedSteps = [hasShiftTypes, hasEmployees].filter(Boolean).length;
  const totalRequiredSteps = 2; // Shift types and employees are required

  return (
    <Card className="border-primary/20 bg-primary/5">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Rocket className="h-5 w-5 text-primary" />
          <CardTitle>Erste Schritte</CardTitle>
        </div>
        <CardDescription>
          Folgen Sie diesen Schritten, um Ihren ersten Dienstplan zu erstellen.
          {completedSteps > 0 && (
            <span className="ml-2 text-primary font-medium">
              ({completedSteps}/{totalRequiredSteps} erforderliche Schritte abgeschlossen)
            </span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {steps.map((step, index) => {
            const Icon = step.icon;
            const isDisabled = index === 3 && (!hasEmployees || !hasShiftTypes);

            return (
              <div
                key={step.title}
                className={`flex items-start gap-4 p-4 rounded-lg border ${
                  step.completed
                    ? "bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-900"
                    : isDisabled
                    ? "bg-muted/50 border-muted"
                    : "bg-background border-border"
                }`}
              >
                <div className="flex-shrink-0 mt-0.5">
                  {step.completed ? (
                    <CheckCircle2 className="h-6 w-6 text-green-600" />
                  ) : (
                    <Circle className={`h-6 w-6 ${isDisabled ? "text-muted-foreground" : "text-muted-foreground"}`} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Icon className={`h-4 w-4 ${step.completed ? "text-green-600" : "text-muted-foreground"}`} />
                    <h3 className={`font-medium ${step.completed ? "text-green-700 dark:text-green-400" : ""}`}>
                      {step.title}
                    </h3>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    {step.description}
                  </p>
                  <Button
                    asChild
                    variant={step.completed ? "outline" : "default"}
                    size="sm"
                    disabled={isDisabled}
                  >
                    <Link href={isDisabled ? "#" : step.href}>
                      {step.buttonText}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        {hasEmployees && hasShiftTypes && (
          <div className="mt-6 p-4 bg-green-100 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-900">
            <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-medium">
                Bereit zur Dienstplanerstellung!
              </span>
            </div>
            <p className="text-sm text-green-600 dark:text-green-500 mt-1 ml-7">
              Sie haben alle erforderlichen Einstellungen vorgenommen. Gehen Sie zum Kalender, um Ihren ersten Dienstplan zu generieren.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
